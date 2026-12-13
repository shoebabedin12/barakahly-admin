import { useEffect, useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ApiError } from "../../lib/api";
import { BLOCK_ACTION_LABELS, type BlockAction, couriersApi, type PhoneBlock } from "../../lib/couriers";

const message = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

/**
 * Phone blocklist: numbers that may not order at all, or may not pay cash on
 * delivery (checkout then asks them to pay in advance). Choose per number.
 */
export function Blocklist() {
  const [rows, setRows] = useState<PhoneBlock[] | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState("");
  const [action, setAction] = useState<BlockAction>("no_cod");
  const [reason, setReason] = useState("");
  const [removing, setRemoving] = useState<PhoneBlock | null>(null);

  function load() {
    couriersApi
      .blocklist(page, search)
      .then((res) => {
        setRows(res.data);
        setLastPage(res.meta.lastPage);
      })
      .catch((err) => setError(message(err, "Could not load the blocklist.")));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await couriersApi.addBlock({ phone, action, reason });
      setPhone("");
      setReason("");
      load();
    } catch (err) {
      setError(message(err, "Could not add the number."));
    } finally {
      setBusy(false);
    }
  }

  async function changeAction(row: PhoneBlock, next: BlockAction) {
    setError(null);
    try {
      await couriersApi.updateBlock(row.id, { action: next, reason: row.reason ?? "" });
      load();
    } catch (err) {
      setError(message(err, "Could not update the number."));
    }
  }

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      await couriersApi.removeBlock(removing.id);
      setRemoving(null);
      load();
    } catch (err) {
      setError(message(err, "Could not remove the number."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Phone Blocklist</h1>
      </div>
      <p style={{ color: "var(--color-muted)", fontSize: 14, marginTop: 0 }}>
        Choose for each number: <strong>No cash on delivery</strong> lets them order only with advance payment (bKash,
        bank transfer); <strong>Block all orders</strong> stops checkout for that number. Orders you create in the
        admin are not blocked.
      </p>

      {error && <div className="form-error">{error}</div>}

      <form className="card" style={{ padding: 16, marginBottom: 20, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }} onSubmit={add}>
        <div className="field" style={{ margin: 0, flex: "1 1 160px" }}>
          <label htmlFor="blockPhone">Phone</label>
          <input id="blockPhone" required placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="field" style={{ margin: 0, flex: "1 1 180px" }}>
          <label htmlFor="blockActionNew">Action</label>
          <select id="blockActionNew" value={action} onChange={(e) => setAction(e.target.value as BlockAction)}>
            <option value="no_cod">{BLOCK_ACTION_LABELS.no_cod}</option>
            <option value="block_order">{BLOCK_ACTION_LABELS.block_order}</option>
          </select>
        </div>
        <div className="field" style={{ margin: 0, flex: "2 1 220px" }}>
          <label htmlFor="blockReasonNew">Reason (optional)</label>
          <input id="blockReasonNew" maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary btn-auto" disabled={busy}>
          Add
        </button>
      </form>

      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          load();
        }}
      >
        <input type="text" placeholder="Search phone..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="submit" className="btn-secondary">
          Search
        </button>
      </form>

      <div className="card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Phone</th>
              <th>Action</th>
              <th>Reason</th>
              <th>Added</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((row) => (
              <tr key={row.id}>
                <td style={{ fontFamily: "monospace" }}>{row.phone}</td>
                <td>
                  <select value={row.action} onChange={(e) => changeAction(row, e.target.value as BlockAction)}>
                    <option value="no_cod">{BLOCK_ACTION_LABELS.no_cod}</option>
                    <option value="block_order">{BLOCK_ACTION_LABELS.block_order}</option>
                  </select>
                </td>
                <td>{row.reason ?? <span style={{ color: "var(--color-muted)" }}>—</span>}</td>
                <td>{row.createdAt ? new Date(row.createdAt).toLocaleDateString() : "—"}</td>
                <td>
                  <div className="row-actions">
                    <button type="button" className="btn-danger" onClick={() => setRemoving(row)}>
                      Remove
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows?.length === 0 && <div className="empty-state">No blocked numbers.</div>}
        <div className="pagination">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span style={{ alignSelf: "center", fontSize: 13, color: "var(--color-muted)" }}>
            Page {page} of {lastPage}
          </span>
          <button disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>
            Next
          </button>
        </div>
      </div>

      {removing && (
        <ConfirmDialog
          title="Remove from blocklist"
          message={`${removing.phone} will be able to order (and pay cash on delivery) again.`}
          confirmLabel="Remove"
          busy={busy}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
