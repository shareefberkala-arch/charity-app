export interface ActivationBankDetails {
  account_name?: string;
  account_number?: string;
  ifsc?: string;
  bank_name?: string;
  branch?: string;
}

export interface ActivationConfig {
  upi_id?: string;
  upi_qr_path?: string;
  bank?: ActivationBankDetails;
  whatsapp_number?: string;
  phone?: string;
  instructions_text?: string;
}

export const ACTIVATION: ActivationConfig = {
  upi_id: "",
  upi_qr_path: "",
  bank: {
    account_name: "",
    account_number: "",
    ifsc: "",
    bank_name: "",
    branch: "",
  },
  whatsapp_number: "",
  phone: "",
  instructions_text: "",
};
