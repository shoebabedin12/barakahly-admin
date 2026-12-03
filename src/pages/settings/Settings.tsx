import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "../../lib/api";
import {
  getAdminSettings,
  updateAdminSettings,
  type AdminSettings,
  type SettingsFormValues,
} from "../../lib/settings";

/**
 * Site settings - port of the Blade admin's settings/edit.blade.php
 * (branding, store info, flash-deal countdown, social links, tracking IDs,
 * SEO, SMTP, maintenance mode), saved in one request like the Blade form.
 */

function toFormValues(s: AdminSettings): SettingsFormValues {
  return {
    site_name: s.site_name ?? "",
    contact_email: s.contact_email ?? "",
    contact_phone: s.contact_phone ?? "",
    address: s.address ?? "",
    shipping_charge: String(s.shipping_charge ?? 0),
    currency: s.currency ?? "",
    facebook: s.facebook ?? "",
    facebook_pixel_id: s.facebook_pixel_id ?? "",
    clarity_project_id: s.clarity_project_id ?? "",
    gtm_id: s.gtm_id ?? "",
    // "YYYY-MM-DD HH:mm:ss" -> datetime-local's "YYYY-MM-DDTHH:mm"
    flash_deal_ends_at: s.flash_deal_ends_at ? s.flash_deal_ends_at.slice(0, 16).replace(" ", "T") : "",
    instagram: s.instagram ?? "",
    youtube: s.youtube ?? "",
    whatsapp: s.whatsapp ?? "",
    meta_title: s.meta_title ?? "",
    meta_description: s.meta_description ?? "",
    mail_host: s.mail_host ?? "",
    mail_port: s.mail_port ?? "",
    mail_encryption: s.mail_encryption ?? "",
    mail_username: s.mail_username ?? "",
    mail_password: "",
    mail_from_address: s.mail_from_address ?? "",
    mail_from_name: s.mail_from_name ?? "",
  };
}

const hintStyle: React.CSSProperties = { fontSize: 12, color: "var(--color-muted)", marginTop: 6 };

export function Settings() {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [values, setValues] = useState<SettingsFormValues | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [favicon, setFavicon] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const logoInput = useRef<HTMLInputElement>(null);
  const faviconInput = useRef<HTMLInputElement>(null);

  function load(data: AdminSettings) {
    setSettings(data);
    setValues(toFormValues(data));
    setMaintenanceMode(data.maintenance_mode);
    setLogo(null);
    setFavicon(null);
  }

  useEffect(() => {
    getAdminSettings()
      .then(load)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load settings."))
      .finally(() => setLoading(false));
  }, []);

  // Object URLs for freshly picked files, revoked when replaced/unmounted.
  const logoPreview = useMemo(() => (logo ? URL.createObjectURL(logo) : null), [logo]);
  const faviconPreview = useMemo(() => (favicon ? URL.createObjectURL(favicon) : null), [favicon]);
  useEffect(() => () => { if (logoPreview) URL.revokeObjectURL(logoPreview); }, [logoPreview]);
  useEffect(() => () => { if (faviconPreview) URL.revokeObjectURL(faviconPreview); }, [faviconPreview]);

  function set<K extends keyof SettingsFormValues>(key: K) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = e.target.value;
      setValues((prev) => (prev ? { ...prev, [key]: value } : prev));
      setSuccess(null);
    };
  }

  function pickFile(setter: (file: File | null) => void) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      setter(e.target.files?.[0] ?? null);
      setSuccess(null);
      e.target.value = "";
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!values) return;

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await updateAdminSettings(values, maintenanceMode, { logo, favicon });
      load(result.data);
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save settings.");
    } finally {
      setSubmitting(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (loading) return <p>Loading...</p>;

  if (!values || !settings) {
    return <div className="form-error">{error ?? "Could not load settings."}</div>;
  }

  const logoSrc = logoPreview ?? settings.site_logo_url;
  const faviconSrc = faviconPreview ?? settings.site_favicon_url;

  return (
    <div>
      <div className="page-header">
        <h1>Settings</h1>
      </div>

      {success && <div className="form-success">{success}</div>}
      {error && <div className="form-error">{error}</div>}

      <form onSubmit={handleSubmit} style={{ maxWidth: 820 }}>
        {/* Branding */}
        <div className="card settings-card">
          <h2 className="section-title">Branding</h2>
          <div className="two-col">
            <div className="field">
              <label>Site Logo</label>
              <div className="image-grid">
                {logoSrc && (
                  <div className="settings-logo-preview">
                    <img src={logoSrc} alt="Site logo" />
                  </div>
                )}
                <div className="upload-tile" onClick={() => logoInput.current?.click()}>
                  {logoSrc ? "Change" : "+ Upload"}
                </div>
                {logo && (
                  <button type="button" className="btn-secondary settings-undo" onClick={() => setLogo(null)}>
                    Undo
                  </button>
                )}
              </div>
              <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={pickFile(setLogo)} />
              <p style={hintStyle}>PNG, JPG, WEBP or GIF, max 2 MB.</p>
            </div>

            <div className="field">
              <label>Favicon</label>
              <div className="image-grid">
                {faviconSrc && (
                  <div className="settings-favicon-preview">
                    <img src={faviconSrc} alt="Favicon" />
                  </div>
                )}
                <div className="upload-tile" onClick={() => faviconInput.current?.click()}>
                  {faviconSrc ? "Change" : "+ Upload"}
                </div>
                {favicon && (
                  <button type="button" className="btn-secondary settings-undo" onClick={() => setFavicon(null)}>
                    Undo
                  </button>
                )}
              </div>
              <input
                ref={faviconInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,.ico"
                hidden
                onChange={pickFile(setFavicon)}
              />
              <p style={hintStyle}>Square image or .ico, max 512 KB.</p>
            </div>
          </div>
        </div>

        {/* Store */}
        <div className="card settings-card">
          <h2 className="section-title">Store</h2>

          <div className="field">
            <label htmlFor="site_name">Site Name</label>
            <input id="site_name" required maxLength={255} value={values.site_name} onChange={set("site_name")} />
          </div>

          <div className="two-col">
            <div className="field">
              <label htmlFor="contact_email">Email</label>
              <input id="contact_email" type="email" value={values.contact_email} onChange={set("contact_email")} />
            </div>
            <div className="field">
              <label htmlFor="contact_phone">Phone</label>
              <input id="contact_phone" maxLength={20} value={values.contact_phone} onChange={set("contact_phone")} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="address">Address</label>
            <textarea id="address" rows={3} value={values.address} onChange={set("address")} />
          </div>

          <div className="two-col">
            <div className="field">
              <label htmlFor="shipping_charge">Shipping Charge</label>
              <input
                id="shipping_charge"
                type="number"
                step="0.01"
                required
                value={values.shipping_charge}
                onChange={set("shipping_charge")}
              />
            </div>
            <div className="field">
              <label htmlFor="currency">Currency</label>
              <input id="currency" required maxLength={10} value={values.currency} onChange={set("currency")} />
            </div>
          </div>
        </div>

        {/* Homepage promotion */}
        <div className="card settings-card">
          <h2 className="section-title">Homepage Promotion</h2>
          <div className="field">
            <label htmlFor="flash_deal_ends_at">Flash Deals Countdown Ends At</label>
            <input
              id="flash_deal_ends_at"
              type="datetime-local"
              value={values.flash_deal_ends_at}
              onChange={set("flash_deal_ends_at")}
            />
            <p style={hintStyle}>Optional — shows a live countdown timer on the homepage Flash Deals section. Leave blank to hide it.</p>
          </div>
        </div>

        {/* Social */}
        <div className="card settings-card">
          <h2 className="section-title">Social &amp; Chat</h2>
          <div className="two-col">
            <div className="field">
              <label htmlFor="facebook">Facebook</label>
              <input id="facebook" type="url" placeholder="https://facebook.com/..." value={values.facebook} onChange={set("facebook")} />
            </div>
            <div className="field">
              <label htmlFor="instagram">Instagram</label>
              <input id="instagram" type="url" placeholder="https://instagram.com/..." value={values.instagram} onChange={set("instagram")} />
            </div>
            <div className="field">
              <label htmlFor="youtube">YouTube</label>
              <input id="youtube" type="url" placeholder="https://youtube.com/..." value={values.youtube} onChange={set("youtube")} />
            </div>
            <div className="field">
              <label htmlFor="whatsapp">WhatsApp</label>
              <input id="whatsapp" maxLength={20} placeholder="8801XXXXXXXXX" value={values.whatsapp} onChange={set("whatsapp")} />
              <p style={hintStyle}>Shows the floating WhatsApp chat button on the site.</p>
            </div>
          </div>
        </div>

        {/* Tracking */}
        <div className="card settings-card">
          <h2 className="section-title">Tracking &amp; Analytics</h2>

          <div className="field">
            <label htmlFor="facebook_pixel_id">Facebook Pixel ID</label>
            <input
              id="facebook_pixel_id"
              inputMode="numeric"
              pattern="\d{5,20}"
              title="Digits only"
              placeholder="e.g. 123456789012345"
              value={values.facebook_pixel_id}
              onChange={set("facebook_pixel_id")}
            />
            <p style={hintStyle}>
              Facebook Ads tracking (PageView, ViewContent, AddToCart, InitiateCheckout, Purchase), sent from the browser and
              server-side. Leave blank to disable.
            </p>
          </div>

          <div className="field">
            <label htmlFor="gtm_id">Google Tag Manager ID</label>
            <input
              id="gtm_id"
              pattern="[Gg][Tt][Mm]-[A-Za-z0-9]{4,12}"
              title="Looks like GTM-XXXXXXX"
              placeholder="e.g. GTM-XXXXXXX"
              value={values.gtm_id}
              onChange={set("gtm_id")}
            />
            <p style={hintStyle}>
              Loads Google Tag Manager. The site pushes GA4 e-commerce events (view_item, add_to_cart, begin_checkout,
              purchase) — add a GA4 tag in GTM to record them. Leave blank to disable.
            </p>
          </div>

          <div className="field">
            <label htmlFor="clarity_project_id">Microsoft Clarity Project ID</label>
            <input
              id="clarity_project_id"
              pattern="[A-Za-z0-9]{5,20}"
              title="Letters and numbers only"
              placeholder="e.g. xpd9a958dc"
              value={values.clarity_project_id}
              onChange={set("clarity_project_id")}
            />
            <p style={hintStyle}>Heatmaps and session recordings. Leave blank to disable.</p>
          </div>
        </div>

        {/* SEO */}
        <div className="card settings-card">
          <h2 className="section-title">SEO</h2>
          <div className="field">
            <label htmlFor="meta_title">Meta Title</label>
            <input id="meta_title" maxLength={255} value={values.meta_title} onChange={set("meta_title")} />
          </div>
          <div className="field">
            <label htmlFor="meta_description">Meta Description</label>
            <textarea
              id="meta_description"
              rows={3}
              maxLength={500}
              value={values.meta_description}
              onChange={set("meta_description")}
            />
            <p style={hintStyle}>{values.meta_description.length}/500</p>
          </div>
        </div>

        {/* Mail */}
        <div className="card settings-card">
          <h2 className="section-title">Mail (SMTP)</h2>
          <p style={{ ...hintStyle, marginTop: -4, marginBottom: 16 }}>
            Leave blank to keep using the server&apos;s default mail configuration (.env).
          </p>

          <div className="two-col">
            <div className="field">
              <label htmlFor="mail_host">Mail Host</label>
              <input id="mail_host" placeholder="smtp.gmail.com" value={values.mail_host} onChange={set("mail_host")} />
            </div>
            <div className="field">
              <label htmlFor="mail_port">Mail Port</label>
              <input id="mail_port" maxLength={10} placeholder="587" value={values.mail_port} onChange={set("mail_port")} />
            </div>
            <div className="field">
              <label htmlFor="mail_encryption">Encryption</label>
              <select id="mail_encryption" value={values.mail_encryption} onChange={set("mail_encryption")}>
                <option value="">None</option>
                <option value="tls">TLS</option>
                <option value="ssl">SSL</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="mail_username">Mail Username</label>
              <input id="mail_username" autoComplete="off" value={values.mail_username} onChange={set("mail_username")} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="mail_password">Mail Password</label>
            <input
              id="mail_password"
              type="password"
              autoComplete="new-password"
              placeholder={settings.mail_password_set ? "•••••••• (saved — leave blank to keep)" : "Not set"}
              value={values.mail_password}
              onChange={set("mail_password")}
            />
          </div>

          <div className="two-col">
            <div className="field">
              <label htmlFor="mail_from_address">From Address</label>
              <input id="mail_from_address" type="email" value={values.mail_from_address} onChange={set("mail_from_address")} />
            </div>
            <div className="field">
              <label htmlFor="mail_from_name">From Name</label>
              <input id="mail_from_name" value={values.mail_from_name} onChange={set("mail_from_name")} />
            </div>
          </div>
        </div>

        {/* Maintenance */}
        <div className="card settings-card">
          <h2 className="section-title">Maintenance</h2>
          <div className="field checkbox-field" style={{ marginBottom: 0 }}>
            <input
              id="maintenance_mode"
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => {
                setMaintenanceMode(e.target.checked);
                setSuccess(null);
              }}
            />
            <label htmlFor="maintenance_mode" style={{ margin: 0 }}>
              Maintenance Mode — show a &quot;coming back soon&quot; page to visitors (admin panel stays accessible)
            </label>
          </div>
        </div>

        <div className="form-actions settings-actions">
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "Saving..." : "Save Settings"}
          </button>
          {settings.updated_at && (
            <span style={{ ...hintStyle, marginTop: 0, alignSelf: "center" }}>
              Last saved {new Date(settings.updated_at).toLocaleString()}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
