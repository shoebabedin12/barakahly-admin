import { apiGet, apiPut } from "./api";

/** GET/PUT /api/v1/admin/settings - see barakahly-api AdminSettingsService. */
export interface AdminSettings {
  site_name: string;
  site_logo: string | null;
  site_logo_url: string | null;
  site_favicon: string | null;
  site_favicon_url: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  shipping_charge: number;
  currency: string;
  facebook: string | null;
  facebook_pixel_id: string | null;
  clarity_project_id: string | null;
  gtm_id: string | null;
  /** Naive "YYYY-MM-DD HH:mm:ss" (no timezone), exactly what was typed. */
  flash_deal_ends_at: string | null;
  instagram: string | null;
  youtube: string | null;
  whatsapp: string | null;
  meta_title: string | null;
  meta_description: string | null;
  mail_host: string | null;
  mail_port: string | null;
  mail_encryption: "tls" | "ssl" | null;
  mail_username: string | null;
  /** The password itself is never sent back - only whether one is stored. */
  mail_password_set: boolean;
  mail_from_address: string | null;
  mail_from_name: string | null;
  maintenance_mode: boolean;
  updated_at: string | null;
}

/** Every text field the form edits, as strings ("" = empty). */
export type SettingsFormValues = {
  site_name: string;
  contact_email: string;
  contact_phone: string;
  address: string;
  shipping_charge: string;
  currency: string;
  facebook: string;
  facebook_pixel_id: string;
  clarity_project_id: string;
  gtm_id: string;
  flash_deal_ends_at: string;
  instagram: string;
  youtube: string;
  whatsapp: string;
  meta_title: string;
  meta_description: string;
  mail_host: string;
  mail_port: string;
  mail_encryption: string;
  mail_username: string;
  mail_password: string;
  mail_from_address: string;
  mail_from_name: string;
};

export function getAdminSettings() {
  return apiGet<AdminSettings>("/api/v1/admin/settings");
}

export function updateAdminSettings(
  values: SettingsFormValues,
  maintenanceMode: boolean,
  files: { logo: File | null; favicon: File | null }
) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    form.set(key, value);
  }
  form.set("maintenance_mode", maintenanceMode ? "1" : "0");
  if (files.logo) form.set("logo", files.logo);
  if (files.favicon) form.set("favicon", files.favicon);

  return apiPut<{ message: string; data: AdminSettings }>("/api/v1/admin/settings", form);
}
