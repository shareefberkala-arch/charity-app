import { LoginForm } from "@/components/auth/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ disabled?: string; timeout?: string }>;
}) {
  const params = await searchParams;
  const notice =
    params.disabled === "1"
      ? "disabled"
      : params.timeout === "1"
        ? "timeout"
        : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <LoginForm notice={notice} />
    </main>
  );
}
