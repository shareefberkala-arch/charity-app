import QRCode from "qrcode";

export function buildVerifyUrl(verifyToken: string): string {
  const cleanToken = String(verifyToken ?? "").trim();
  const baseUrl = String(process.env.NEXT_PUBLIC_SITE_URL ?? "")
    .trim()
    .replace(/\/+$/, "");
  const path = `/verify/${encodeURIComponent(cleanToken)}`;
  return baseUrl ? `${baseUrl}${path}` : path;
}

export async function generateQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    margin: 1,
    width: 140,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}
