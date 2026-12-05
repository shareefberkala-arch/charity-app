import { redirect } from "next/navigation";

export default async function LegacyIdCardRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/cards/${String(id)}`);
}
