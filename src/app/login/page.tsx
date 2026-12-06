import { LoginForm } from "@/components/auth/LoginForm";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";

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
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="mb-4 flex w-full max-w-md justify-end">
        <LanguageSwitcher />
      </div>
      <LoginForm notice={notice} />
    </main>
  );
}
