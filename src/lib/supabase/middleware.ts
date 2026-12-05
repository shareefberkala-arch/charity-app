import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const pathname = request.nextUrl.pathname;
  if (pathname === "/verify" || pathname.startsWith("/verify/")) {
    return supabaseResponse;
  }
  const isLoginRoute = pathname === "/login";
  const isMfaVerifyRoute = pathname === "/mfa/verify";
  const isSecurityRoute = pathname === "/security";

  const redirectWithCookies = (target: string) => {
    const url = request.nextUrl.clone();
    url.pathname = target;
    url.search = "";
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
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (!error && data?.claims?.sub) {
      userId = String(data.claims.sub);
      claimAal = data.claims.aal ? String(data.claims.aal) : null;
    }
  } catch {
    userId = null;
  }

  if (!userId) {
    if (isLoginRoute) {
      return supabaseResponse;
    }
    return redirectWithCookies("/login");
  }

  if (claimAal !== "aal2") {
    const { data: aalData } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    const needsMfaChallenge =
      aalData?.nextLevel === "aal2" && aalData?.currentLevel !== "aal2";

    if (needsMfaChallenge) {
      if (isMfaVerifyRoute) {
        return supabaseResponse;
      }
      return redirectWithCookies("/mfa/verify");
    }

    // Enforce mandatory TOTP enrollment for super_admin on first login.
    if (aalData?.currentLevel !== "aal2") {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();

      if (profile?.role === "super_admin") {
        if (isSecurityRoute) {
          return supabaseResponse;
        }
        return redirectWithCookies("/security");
      }
    }
  }

  if (isLoginRoute || isMfaVerifyRoute || pathname === "/") {
    return redirectWithCookies("/dashboard");
  }

  return supabaseResponse;
}
