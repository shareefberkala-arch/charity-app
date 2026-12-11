# Charity Care

Beneficiary registration, approval, ID card issuance, QR verification, and aid tracking portal for **Maljae Ujire**.

## Environment Variables

Copy `.env.example` to `.env.local` and configure the following server and public variables:

- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase anonymous/publishable key.
- `SUPABASE_SERVICE_ROLE_KEY` — Server-only Supabase service-role key (never expose to client code).
- `NEXT_PUBLIC_SITE_URL` — Public origin URL used in printed ID card verification QR codes.
- `LICENSE_APPROVER_EMAILS` — Server-only comma-separated list of email addresses allowed to access `/license-admin` and approve manual activation claims (must also be MFA-verified `aal2`). Leave empty or unset on environments where license approval is disabled.

## Scripts

- `npm run dev` — Start local development server
- `npm run lint` — Run ESLint
- `npm run build` — Build production bundle
- `npm run start` — Start production server
