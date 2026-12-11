import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isMfaMandatoryForRole } from "@/lib/config/security";
import {
  formatServerTimingHeader,
  isDebugTimingEnabled,
  timeAsync,
  type TimingEntry,
} from "@/lib/perf/timing";

export async function updateSession(request: NextRequest) {
  const debugTiming = isDebugTimingEnabled();
  const timingEntries: TimingEntry[] = [];
  const totalStart = debugTiming ? performance.now() : 0;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);

  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const applyTimingHeader = (res: NextResponse) => {
    if (!debugTiming) return res;
    const totalDur = Number((performance.now() - totalStart).toFixed(1));
    const headerVal = formatServerTimingHeader([
      ...timingEntries,
      { name: "mw_total", dur: totalDur },
    ]);
    if (headerVal) {
      res.headers.set("Server-Timing", headerVal);
    }
    console.log(`[mw ${request.nextUrl.pathname}] total: ${totalDur.toFixed(1)} ms`);
    return res;
  };

  const pathname = request.nextUrl.pathname;
  if (
    pathname === "/verify" ||
    pathname.startsWith("/verify/") ||
    pathname === "/offline" ||
    pathname === "/sw.js"
  ) {
    return supabaseResponse;
  }

  const isLoginRoute = pathname === "/login";
  const isMfaVerifyRoute = pathname === "/mfa/verify";
  const isSecurityRoute = pathname === "/security";
  const isChangePasswordRoute = pathname === "/change-password";

  const redirectWithCookies = (target: string, search = "") => {
    const url = request.nextUrl.clone();
    url.pathname = target;
    url.search = search;
    const res = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      res.cookies.set(cookie.name, cookie.value, cookie);
    });
    return res;
  };

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl.includes("your-project-ref")
  ) {
    if (isLoginRoute) {
      return supabaseResponse;
    }
    return redirectWithCookies("/login");
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: {
          name: string;
          value: string;
          options: CookieOptions;
        }[]
      ) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
          requestHeaders.set(
            "cookie",
            request.cookies
              .getAll()
              .map((c) => `${c.name}=${c.value}`)
              .join("; ")
          );
        });
        supabaseResponse = NextResponse.next({
          request: { headers: requestHeaders },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  let userId: string | null = null;
  let claimAal: string | null = null;
  let mustChangePassword = false;

  try {
    const { data, error } = await timeAsync(
      `mw.getClaims(${pathname})`,
      () => supabase.auth.getClaims(),
      timingEntries,
      "mw_claims"
    );
    if (!error && data?.claims?.sub) {
      userId = String(data.claims.sub);
      claimAal = data.claims.aal ? String(data.claims.aal) : null;
      const appMeta = (data.claims.app_metadata ?? {}) as Record<
        string,
        unknown
      >;
      mustChangePassword = appMeta.must_change_password === true;
    }
  } catch {
    userId = null;
  }

  if (!userId) {
    if (isLoginRoute || pathname === "/") {
      return applyTimingHeader(supabaseResponse);
    }
    return applyTimingHeader(redirectWithCookies("/login"));
  }

  const isPrefetch =
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch";
  if (isPrefetch) {
    return applyTimingHeader(supabaseResponse);
  }

  const isRscRequest = request.headers.get("rsc") === "1";
  const isServerAction = Boolean(request.headers.get("next-action"));
  const isApiRoute = pathname.startsWith("/api/");
  const isAuthOrGateRoute =
    isLoginRoute ||
    isMfaVerifyRoute ||
    isSecurityRoute ||
    isChangePasswordRoute ||
    pathname === "/";

  // Skip the extra profiles/MFA DB queries on in-app RSC navigations, server actions,
  // and API routes targeting protected pages: AppLayout (getCurrentUserProfile),
  // every Server Action, and API routes enforce is_active, role, and AAL directly.
  // Keep full middleware checks on browser document navigations and auth/gate routes.
  if (!isAuthOrGateRoute && (isRscRequest || isServerAction || isApiRoute)) {
    return applyTimingHeader(supabaseResponse);
  }

  // Check active status and role from profiles so deactivated users are blocked at the edge on navigation.
  const { data: profile } = await timeAsync(
    `mw.profiles(${pathname})`,
    async () =>
      await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", userId)
        .maybeSingle(),
    timingEntries,
    "mw_profile"
  );

  if (profile?.is_active === false) {
    await supabase.auth.signOut();
    if (isLoginRoute) {
      return applyTimingHeader(supabaseResponse);
    }
    return applyTimingHeader(redirectWithCookies("/login", "?disabled=1"));
  }

  let currentLevel = claimAal;
  if (claimAal !== "aal2") {
    const { data: aalData } = await timeAsync(
      `mw.mfaAal(${pathname})`,
      () => supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      timingEntries,
      "mw_mfa"
    );

    currentLevel = aalData?.currentLevel ?? claimAal;
    const needsMfaChallenge =
      aalData?.nextLevel === "aal2" && currentLevel !== "aal2";

    if (needsMfaChallenge) {
      if (isMfaVerifyRoute) {
        return applyTimingHeader(supabaseResponse);
      }
      return applyTimingHeader(redirectWithCookies("/mfa/verify"));
    }
  }

  if (mustChangePassword) {
    if (isChangePasswordRoute) {
      return applyTimingHeader(supabaseResponse);
    }
    return applyTimingHeader(redirectWithCookies("/change-password"));
  }

  if (currentLevel !== "aal2" && isMfaMandatoryForRole(profile?.role)) {
    if (isSecurityRoute) {
      return applyTimingHeader(supabaseResponse);
    }
    return applyTimingHeader(redirectWithCookies("/security"));
  }

  if (isLoginRoute || isMfaVerifyRoute || pathname === "/") {
    return applyTimingHeader(redirectWithCookies("/dashboard"));
  }

  return applyTimingHeader(supabaseResponse);
}
