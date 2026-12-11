export type UserRole = "super_admin" | "team_leader" | "team_member";

export type BeneficiaryStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected"
  | "returned";

export type BeneficiaryClientStatus = "draft" | "submitted";

export type CardStatus = "active" | "cancelled";

export type CardEventType = "renewed" | "reissued" | "cancelled" | "reactivated";

export interface District {
  id: number;
  name: string;
  code: string;
  created_at?: string;
}

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  district_id: number | null;
  team_code: string | null;
  leader_id: string | null;
  is_active?: boolean | null;
  created_at?: string;
  district?: District | null;
  leader?: Pick<Profile, "id" | "full_name" | "team_code"> | null;
}

export interface Division {
  id: number;
  district_id: number;
  name: string;
  created_at?: string;
}

export interface Unit {
  id: number;
  division_id: number;
  name: string;
  created_at?: string;
}

export interface AidType {
  id: number;
  name: string;
  name_ml: string | null;
  name_kn: string | null;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
}

export type ApplicationRemarkKind =
  | "entry_reason"
  | "approval_reason"
  | "note";

export interface ApplicationRemark {
  id: string;
  beneficiary_id: string;
  kind: ApplicationRemarkKind;
  remark: string;
  created_by: string | null;
  created_at: string;
  created_by_name?: string | null;
}

export interface TeamLeaderOption {
  id: string;
  full_name: string;
  team_code: string | null;
  district_id: number | null;
  district_name: string | null;
  district_code: string | null;
}

export interface Beneficiary {
  id: string;
  full_name: string;
  guardian_name: string | null;
  gender: string | null;
  date_of_birth: string | null;
  phone: string | null;
  address: string | null;
  place: string | null;
  aid_type: string | null;
  notes: string | null;
  photo_path: string | null;
  status: BeneficiaryStatus;
  review_note: string | null;
  id_number?: string | null;
  verify_token?: string | null;
  card_valid_until?: string | null;
  card_status?: CardStatus | null;
  card_reissue_count?: number | null;
  district_id: number | null;
  division_id: number | null;
  unit_id: number | null;
  team_leader_id: string | null;
  created_by: string;
  approved_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface VerifyIdCardResult {
  id_number: string | null;
  full_name: string | null;
  district_name: string | null;
  status: string | null;
  approved_on: string | null;
  card_status?: CardStatus | string | null;
  valid_until?: string | null;
}

export interface CardEvent {
  id: string;
  beneficiary_id: string;
  event: CardEventType;
  reason: string | null;
  valid_until: string | null;
  created_by: string | null;
  created_at: string;
  created_by_name?: string | null;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  beneficiary_id?: string | null;
  title?: string | null;
  message?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AidRecordItem {
  id: string;
  beneficiary_id: string;
  aid_type: string;
  description: string | null;
  amount: number;
  date: string;
  given_by: string | null;
  given_by_name: string | null;
  created_at?: string;
}

export interface AuditLogRow {
  id: string;
  at: string;
  actor: string | null;
  action: string;
  table_name: string;
  record_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
}

export type DuplicateMatchReason = "phone" | "name_dob" | "name_place";

export interface DuplicateMatchItem {
  id: string;
  full_name: string;
  place: string;
  status: BeneficiaryStatus;
  id_number: string | null;
  reasons: DuplicateMatchReason[];
}

export type AppLicenseStatus = "pending" | "active" | "suspended";

export type AppLicenseActivatedBy = "payment" | "manual";

export interface AppLicenseRecord {
  id: boolean;
  status: AppLicenseStatus;
  amount_paise: number | null;
  currency: string;
  activated_by: AppLicenseActivatedBy | null;
  activated_by_email: string | null;
  activated_at: string | null;
  note: string | null;
  updated_at: string | null;
}

export type LicensePaymentStatus = "submitted" | "approved" | "rejected";

export interface LicensePaymentRecord {
  id: string;
  provider: string;
  order_id: string;
  payment_id: string;
  amount_paise: number;
  status: LicensePaymentStatus;
  payer_name: string | null;
  payment_date: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
  paid_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_by_name?: string | null;
}
