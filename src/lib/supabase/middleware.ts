import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isMfaMandatoryForRole } from "@/lib/config/security";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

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
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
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
    const { data, error } = await supabase.auth.getClaims();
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
      return supabaseResponse;
    }
    return redirectWithCookies("/login");
  }

  // Always check active status and role from profiles so deactivated users are blocked immediately.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (profile?.is_active === false) {
    await supabase.auth.signOut();
    if (isLoginRoute) {
      return supabaseResponse;
    }
    return redirectWithCookies("/login", "?disabled=1");
  }

  let currentLevel = claimAal;
  if (claimAal !== "aal2") {
    const { data: aalData } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    currentLevel = aalData?.currentLevel ?? claimAal;
    const needsMfaChallenge =
      aalData?.nextLevel === "aal2" && currentLevel !== "aal2";

    if (needsMfaChallenge) {
      if (isMfaVerifyRoute) {
        return supabaseResponse;
      }
      return redirectWithCookies("/mfa/verify");
    }
  }

  if (mustChangePassword) {
    if (isChangePasswordRoute) {
      return supabaseResponse;
    }
    return redirectWithCookies("/change-password");
  }

  if (currentLevel !== "aal2" && isMfaMandatoryForRole(profile?.role)) {
    if (isSecurityRoute) {
      return supabaseResponse;
    }
    return redirectWithCookies("/security");
  }

  if (isLoginRoute || isMfaVerifyRoute || pathname === "/") {
    return redirectWithCookies("/dashboard");
  }

  return supabaseResponse;
}
