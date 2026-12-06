import { redirect } from "next/navigation";
import { LandingView } from "@/components/public/LandingView";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (!error && data?.claims?.sub) {
      redirect("/dashboard");
    }
  } catch (err) {
    // Re-throw Next.js internal redirect errors; ignore auth lookup failure on landing page.
    if (
      err &&
      typeof err === "object" &&
      "digest" in err &&
      String((err as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")
    ) {
      throw err;
    }
  }

  return <LandingView />;
}
