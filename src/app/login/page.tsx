import { LoginForm } from "@/components/auth/LoginForm";
import { OrgBannerBand } from "@/components/common/OrgBanner";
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
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-3 py-6 sm:px-4 sm:py-8">
      <div className="mb-4 flex w-full max-w-md justify-end">
        <LanguageSwitcher />
      </div>
      <LoginForm notice={notice} />
      <footer className="mt-4 w-full max-w-md">
        <OrgBannerBand
          className="overflow-hidden rounded-2xl bg-[#072f21] px-3 py-2.5 shadow-sm sm:px-4"
          imgClassName="mx-auto max-h-14 w-full object-contain"
        />
      </footer>
    </main>
  );
}
