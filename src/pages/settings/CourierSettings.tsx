import { useEffect, useState } from "react";
import { ApiError } from "../../lib/api";
import { COURIER_NAMES, type CourierAccount, type CourierProvider, couriersApi } from "../../lib/couriers";

const HELP: Record<CourierProvider, string> = {
  steadfast: "Steadfast merchant panel > API. Copy the API key and secret key here.",
  pathao:
    "Pathao merchant panel > Developers API: the client ID and client secret, plus the email and password you sign in with. Save, then choose your pickup store.",
};

/** Settings > Courier: Steadfast and Pathao API keys. Secrets are never shown again once saved. */
export function CourierSettings() {
  const [accounts, setAccounts] = useState<CourierAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    couriersApi
      .accounts()
      .then(setAccounts)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load courier settings."));
  }, []);

  if (error && !accounts) return <div className="form-error">{error}</div>;
  if (!accounts) return <p>Loading...</p>;

  return (
    <div style={{ maxWidth: 760 }}>
      <div className="page-header">
        <h1>Courier</h1>
      </div>
      <p style={{ color: "var(--color-muted)", fontSize: 14, marginTop: 0 }}>
        Connect your courier accounts to book parcels from an order page, follow their status, and check a
        customer's delivery record before you ship a cash-on-delivery order.
      </p>
      {accounts.map((account) => (
        <AccountCard
          key={account.provider}
          account={account}
          onSaved={(next) => setAccounts((all) => all?.map((a) => (a.provider === next.provider ? next : a)) ?? null)}
        />
      ))}
    </div>
  );
}

function AccountCard({ account, onSaved }: { account: CourierAccount; onSaved: (next: CourierAccount) => void }) {
  const initial = () => Object.fromEntries(account.fields.map((f) => [f.key, f.secret ? "" : f.value]));
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [enabled, setEnabled] = useState(account.enabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [stores, setStores] = useState<{ id: number; name: string; address: string | null }[] | null>(null);

  const provider = account.provider;
  const credentialsSaved = account.fields.filter((f) => f.key !== "storeId").every((f) => f.isSet);

  useEffect(() => {
    if (provider !== "pathao" || !credentialsSaved) return;
    couriersApi
      .pathaoStores()
      .then(setStores)
      .catch(() => setStores(null));
  }, [provider, credentialsSaved]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const next = await couriersApi.saveAccount(provider, { ...values, enabled });
      onSaved(next);
      setValues(Object.fromEntries(next.fields.map((f) => [f.key, f.secret ? "" : f.value])));
      setNotice({ ok: true, text: "Saved." });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await couriersApi.testAccount(provider);
      setNotice({ ok: result.ok, text: result.message });
      if (result.ok && provider === "pathao") couriersApi.pathaoStores().then(setStores).catch(() => {});
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "The test failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" style={{ padding: 20, marginBottom: 20 }} onSubmit={save}>
      <h2 className="section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        {COURIER_NAMES[provider]}
        <span className={`badge ${account.enabled && account.configured ? "badge-active" : "badge-inactive"}`}>
          {account.enabled && account.configured ? "On" : "Off"}
        </span>
      </h2>
      <p style={{ fontSize: 13, color: "var(--color-muted)", marginTop: 0 }}>{HELP[provider]}</p>
      {error && <div className="form-error">{error}</div>}
      {notice && (
        <div className={notice.ok ? "notice-success" : "form-error"} style={{ marginBottom: 12 }}>
          {notice.text}
        </div>
      )}

      {account.fields
        .filter((f) => f.key !== "storeId")
        .map((field) => (
          <div className="field" key={field.key}>
            <label htmlFor={`${provider}-${field.key}`}>{field.label}</label>
            <input
              id={`${provider}-${field.key}`}
              type={field.secret ? "password" : field.key === "username" ? "email" : "text"}
              autoComplete="off"
              value={values[field.key] ?? ""}
              placeholder={field.secret && field.isSet ? `Saved (${field.value}). Leave blank to keep it.` : ""}
              onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
            />
          </div>
        ))}

      {provider === "pathao" && (
        <div className="field">
          <label htmlFor="pathao-storeId">Pickup store</label>
          {stores && stores.length ? (
            <select
              id="pathao-storeId"
              value={values.storeId ?? ""}
              onChange={(e) => setValues((v) => ({ ...v, storeId: e.target.value }))}
            >
              <option value="">Choose a store...</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.address ? ` - ${s.address}` : ""}
                </option>
              ))}
            </select>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: "var(--color-muted)" }}>
              {credentialsSaved
                ? "Could not load your Pathao stores. Use Test connection to see why."
                : "Save the login details first; your Pathao stores will appear here."}
            </p>
          )}
        </div>
      )}

      <div className="field checkbox-field">
        <input id={`${provider}-enabled`} type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        <label htmlFor={`${provider}-enabled`} style={{ margin: 0 }}>
          Use {COURIER_NAMES[provider]} for booking
        </label>
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" className="btn-primary btn-auto" disabled={busy}>
          {busy ? "Working..." : "Save"}
        </button>
        <button type="button" className="btn-secondary" disabled={busy || !credentialsSaved} onClick={test}>
          Test connection
        </button>
      </div>
    </form>
  );
}
