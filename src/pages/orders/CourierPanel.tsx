import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RiskBadge } from "../../components/RiskBadge";
import { ApiError } from "../../lib/api";
import {
  BLOCK_ACTION_LABELS,
  type BlockAction,
  COURIER_NAMES,
  type CourierHistory,
  type CourierPanelData,
  type CourierProvider,
  couriersApi,
} from "../../lib/couriers";

const message = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

/**
 * Order page: COD risk (own history, blocklist, courier lookups) and the
 * courier booking - book with Steadfast or Pathao, then follow the parcel.
 * `onOrderChanged` reloads the order, since booking marks it shipped.
 */
export function CourierPanel({ orderId, onOrderChanged }: { orderId: number; onOrderChanged: () => void }) {
  const [data, setData] = useState<CourierPanelData | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load() {
    couriersApi
      .panel(orderId)
      .then(setData)
      .catch((err) => setError(message(err, "Could not load courier details.")));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  if (error && !data) return <div className="form-error">{error}</div>;
  if (!data) return null;

  return (
    <>
      <RiskCard data={data} onChanged={load} />
      <BookingCard
        orderId={orderId}
        data={data}
        onChanged={(next) => {
          setData(next);
          onOrderChanged();
        }}
      />
    </>
  );
}

// ------------------------------------------------------------------ risk

function RiskCard({ data, onChanged }: { data: CourierPanelData; onChanged: () => void }) {
  const risk = data.risk;
  // Fresh lookups made here; otherwise what the server had cached.
  const [checked, setChecked] = useState<Partial<Record<CourierProvider, CourierHistory>>>({});
  const [checking, setChecking] = useState<CourierProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blockAction, setBlockAction] = useState<BlockAction>(risk?.block?.action ?? "no_cod");
  const [blockReason, setBlockReason] = useState(risk?.block?.reason ?? "");
  const [showBlock, setShowBlock] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!risk) return null;
  const phone = risk.phone;

  async function check(provider: CourierProvider, force: boolean) {
    if (!phone) return;
    setChecking(provider);
    setError(null);
    try {
      const result = await couriersApi.fraudCheck(phone, provider, force);
      setChecked((prev) => ({ ...prev, [provider]: result }));
      onChanged(); // the risk level takes the new result into account
    } catch (err) {
      setError(message(err, "The courier check failed."));
    } finally {
      setChecking(null);
    }
  }

  async function saveBlock() {
    if (!phone) return;
    setBusy(true);
    setError(null);
    try {
      if (risk?.block) await couriersApi.updateBlock(risk.block.id, { action: blockAction, reason: blockReason });
      else await couriersApi.addBlock({ phone, action: blockAction, reason: blockReason });
      setShowBlock(false);
      onChanged();
    } catch (err) {
      setError(message(err, "Could not update the blocklist."));
    } finally {
      setBusy(false);
    }
  }

  async function unblock() {
    if (!risk?.block) return;
    setBusy(true);
    setError(null);
    try {
      await couriersApi.removeBlock(risk.block.id);
      onChanged();
    } catch (err) {
      setError(message(err, "Could not remove the number from the blocklist."));
    } finally {
      setBusy(false);
    }
  }

  const h = risk.history;
  return (
    <div className="card" style={{ padding: 20, marginBottom: 20 }}>
      <h2 className="section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        COD risk <RiskBadge risk={risk} />
      </h2>
      {error && <div className="form-error">{error}</div>}

      <p style={{ fontSize: 13, margin: "0 0 6px", color: "var(--color-muted)" }}>
        This phone's earlier orders here: <strong style={{ color: "var(--color-dark)" }}>{h.orders}</strong>
        {h.orders > 0 && (
          <>
            {" "}
            ({h.delivered} delivered, {h.cancelled} cancelled, {h.returned} returned, {h.open} open)
          </>
        )}
      </p>

      <ul className="risk-reasons">
        {risk.reasons.map((reason) => (
          <li key={reason.text}>
            <span className={`risk-dot risk-dot-${reason.level}`} />
            <span>{reason.text}</span>
          </li>
        ))}
      </ul>

      {phone && (
        <div style={{ borderTop: "1px solid var(--color-border)", marginTop: 12, paddingTop: 12 }}>
          <p style={{ fontSize: 13, fontWeight: 600, margin: "0 0 8px" }}>Courier delivery history</p>
          {(["steadfast", "pathao"] as const).map((provider) => {
            const result = checked[provider] ?? risk.courier[provider];
            return (
              <div key={provider} style={{ fontSize: 13, marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong>{COURIER_NAMES[provider]}</strong>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: 12, padding: "3px 10px" }}
                    disabled={checking !== null}
                    onClick={() => check(provider, !!result)}
                  >
                    {checking === provider ? "Checking..." : result ? "Check again" : "Check"}
                  </button>
                </div>
                {result && (
                  <div style={{ color: "var(--color-muted)", marginTop: 2 }}>
                    {result.total !== null ? (
                      <>
                        {result.delivered ?? "?"} of {result.total} delivered
                        {result.successRate !== null && <> ({result.successRate}%)</>}
                      </>
                    ) : (
                      "No delivery counts returned"
                    )}
                    {result.note && <div>{result.note}</div>}
                    {result.checkedAt && (
                      <div style={{ fontSize: 11 }}>Checked {new Date(result.checkedAt).toLocaleString()}</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <p style={{ fontSize: 11, color: "var(--color-muted)", margin: 0 }}>
            Couriers limit these lookups, so a result is reused for 3 days.
          </p>
        </div>
      )}

      {phone && (
        <div style={{ borderTop: "1px solid var(--color-border)", marginTop: 12, paddingTop: 12 }}>
          {risk.block && !showBlock ? (
            <div style={{ fontSize: 13 }}>
              <p style={{ margin: "0 0 8px" }}>
                On the blocklist: <strong>{BLOCK_ACTION_LABELS[risk.block.action]}</strong>
                {risk.block.reason && <span style={{ color: "var(--color-muted)" }}> - {risk.block.reason}</span>}
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => setShowBlock(true)}>
                  Change
                </button>
                <button type="button" className="btn-danger" disabled={busy} onClick={unblock}>
                  Unblock
                </button>
              </div>
            </div>
          ) : showBlock ? (
            <div>
              <div className="field">
                <label htmlFor="blockAction">Blocklist {phone}</label>
                <select id="blockAction" value={blockAction} onChange={(e) => setBlockAction(e.target.value as BlockAction)}>
                  <option value="no_cod">{BLOCK_ACTION_LABELS.no_cod} (advance payment only)</option>
                  <option value="block_order">{BLOCK_ACTION_LABELS.block_order}</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="blockReason">Reason (only admins see it)</label>
                <input id="blockReason" value={blockReason} maxLength={255} onChange={(e) => setBlockReason(e.target.value)} />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-primary btn-auto" disabled={busy} onClick={saveBlock}>
                  {busy ? "Saving..." : "Save"}
                </button>
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => setShowBlock(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn-secondary" onClick={() => setShowBlock(true)}>
              Add phone to blocklist
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------------------- booking

function BookingCard({
  orderId,
  data,
  onChanged,
}: {
  orderId: number;
  data: CourierPanelData;
  onChanged: (next: CourierPanelData) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const booking = data.booking;

  async function run(action: () => Promise<CourierPanelData>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      onChanged(await action());
    } catch (err) {
      setError(message(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  if (booking) {
    return (
      <div className="card" style={{ padding: 20, marginBottom: 20 }}>
        <h2 className="section-title">Courier</h2>
        {error && <div className="form-error">{error}</div>}
        <dl className="kv-grid">
          <dt>Courier</dt>
          <dd>
            <strong>{COURIER_NAMES[booking.courier] ?? booking.courier}</strong>
          </dd>
          <dt>Consignment</dt>
          <dd style={{ fontFamily: "monospace" }}>{booking.consignmentId}</dd>
          {booking.trackingCode && (
            <>
              <dt>Tracking code</dt>
              <dd style={{ fontFamily: "monospace" }}>{booking.trackingCode}</dd>
            </>
          )}
          <dt>Parcel status</dt>
          <dd>
            <span className="badge badge-shipped">{booking.status ?? "unknown"}</span>
          </dd>
          <dt>Collect (COD)</dt>
          <dd>{booking.codAmount ?? 0} ৳</dd>
          {booking.bookedAt && (
            <>
              <dt>Booked</dt>
              <dd>{new Date(booking.bookedAt).toLocaleString()}</dd>
            </>
          )}
          {booking.checkedAt && (
            <>
              <dt>Last checked</dt>
              <dd>{new Date(booking.checkedAt).toLocaleString()}</dd>
            </>
          )}
        </dl>
        <p style={{ fontSize: 12, color: "var(--color-muted)", margin: "10px 0" }}>
          The status updates by itself every 30 minutes. Delivered parcels mark the order delivered; returned ones
          cancel it and put the stock back.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={() => run(() => couriersApi.refresh(orderId), "Could not check the parcel status.")}
          >
            {busy ? "Checking..." : "Check status now"}
          </button>
          {booking.trackingUrl && (
            <a href={booking.trackingUrl} target="_blank" rel="noreferrer" className="btn-secondary">
              Tracking page
            </a>
          )}
        </div>
        <div style={{ marginTop: 12 }}>
          {confirmUnlink ? (
            <div style={{ fontSize: 13 }}>
              <p style={{ margin: "0 0 8px" }}>
                This only removes the booking here. Cancel the parcel in the {COURIER_NAMES[booking.courier]} panel
                first, then you can book it again.
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn-danger"
                  disabled={busy}
                  onClick={() => run(() => couriersApi.unlink(orderId), "Could not remove the booking.")}
                >
                  Remove booking
                </button>
                <button type="button" className="btn-secondary" onClick={() => setConfirmUnlink(false)}>
                  Keep
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmUnlink(true)}
              style={{ background: "none", border: 0, padding: 0, color: "var(--color-muted)", fontSize: 12, cursor: "pointer", textDecoration: "underline" }}
            >
              Cancelled at the courier? Remove this booking
            </button>
          )}
        </div>
      </div>
    );
  }

  return <BookForm orderId={orderId} data={data} onBooked={onChanged} />;
}

function BookForm({
  orderId,
  data,
  onBooked,
}: {
  orderId: number;
  data: CourierPanelData;
  onBooked: (next: CourierPanelData) => void;
}) {
  const d = data.defaults;
  const [provider, setProvider] = useState<CourierProvider | "">(data.providers[0] ?? "");
  const [name, setName] = useState(d.name);
  const [phone, setPhone] = useState(d.phone);
  const [address, setAddress] = useState(d.address);
  const [note, setNote] = useState(d.note ?? "");
  const [codAmount, setCodAmount] = useState(String(d.codAmount));
  const [cities, setCities] = useState<{ id: number; name: string }[]>([]);
  const [zones, setZones] = useState<{ id: number; name: string }[]>([]);
  const [areas, setAreas] = useState<{ id: number; name: string }[]>([]);
  const [cityId, setCityId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [areaId, setAreaId] = useState("");
  const [weight, setWeight] = useState("0.5");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (provider !== "pathao" || !open || cities.length) return;
    couriersApi.pathaoCities().then(setCities).catch((err) => setError(message(err, "Could not load Pathao cities.")));
  }, [provider, open, cities.length]);

  function pickCity(id: string) {
    setCityId(id);
    setZoneId("");
    setAreaId("");
    setZones([]);
    setAreas([]);
    if (id) couriersApi.pathaoZones(Number(id)).then(setZones).catch((err) => setError(message(err, "Could not load zones.")));
  }

  function pickZone(id: string) {
    setZoneId(id);
    setAreaId("");
    setAreas([]);
    if (id) couriersApi.pathaoAreas(Number(id)).then(setAreas).catch((err) => setError(message(err, "Could not load areas.")));
  }

  async function book(e: React.FormEvent) {
    e.preventDefault();
    if (!provider) return;
    setBusy(true);
    setError(null);
    try {
      onBooked(
        await couriersApi.book(orderId, {
          provider,
          name,
          phone,
          address,
          note,
          codAmount: Number(codAmount),
          ...(provider === "pathao"
            ? { pathao: { cityId: Number(cityId), zoneId: Number(zoneId), areaId: areaId ? Number(areaId) : null, weight: Number(weight) } }
            : {}),
        }),
      );
    } catch (err) {
      setError(message(err, "The courier did not accept the parcel."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ padding: 20, marginBottom: 20 }}>
      <h2 className="section-title">Courier</h2>
      {data.providers.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--color-muted)", margin: 0 }}>
          No courier is set up yet. Add your Steadfast or Pathao API keys in{" "}
          <Link to="/settings/courier">Settings &gt; Courier</Link>.
        </p>
      ) : !open ? (
        <button type="button" className="btn-primary btn-auto" onClick={() => setOpen(true)}>
          Send to courier
        </button>
      ) : (
        <form onSubmit={book}>
          {error && <div className="form-error">{error}</div>}
          <div className="field">
            <label htmlFor="courierProvider">Courier</label>
            <select id="courierProvider" value={provider} onChange={(e) => setProvider(e.target.value as CourierProvider)}>
              {data.providers.map((p) => (
                <option key={p} value={p}>
                  {COURIER_NAMES[p]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="courierName">Recipient name</label>
            <input id="courierName" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="courierPhone">Phone</label>
            <input id="courierPhone" required value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="courierAddress">Address</label>
            <textarea id="courierAddress" rows={3} required value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          {provider === "pathao" && (
            <>
              <div className="field">
                <label htmlFor="pathaoCity">City</label>
                <select id="pathaoCity" required value={cityId} onChange={(e) => pickCity(e.target.value)}>
                  <option value="">{cities.length ? "Choose city..." : "Loading..."}</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="pathaoZone">Zone</label>
                <select id="pathaoZone" required value={zoneId} disabled={!cityId} onChange={(e) => pickZone(e.target.value)}>
                  <option value="">Choose zone...</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="pathaoArea">Area (optional)</label>
                <select id="pathaoArea" value={areaId} disabled={!zoneId} onChange={(e) => setAreaId(e.target.value)}>
                  <option value="">—</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="pathaoWeight">Weight (kg)</label>
                <input id="pathaoWeight" type="number" min="0.5" max="10" step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} />
              </div>
            </>
          )}

          <div className="field">
            <label htmlFor="courierCod">Cash to collect (৳)</label>
            <input id="courierCod" type="number" min="0" step="1" required value={codAmount} onChange={(e) => setCodAmount(e.target.value)} />
            <p style={{ margin: "6px 0 0", fontSize: 12, color: "var(--color-muted)" }}>
              {d.codAmount === 0 ? "Paid already, so nothing to collect." : "The order total. Use 0 if the customer paid in advance."}
            </p>
          </div>
          <div className="field">
            <label htmlFor="courierNote">Note for the rider</label>
            <input id="courierNote" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="btn-primary btn-auto" disabled={busy || !provider}>
              {busy ? "Booking..." : `Book with ${provider ? COURIER_NAMES[provider] : "courier"}`}
            </button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
