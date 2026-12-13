import { type OrderRisk, RISK_LABELS } from "../lib/couriers";

/** COD risk at a glance; hover lists the reasons. */
export function RiskBadge({ risk }: { risk: OrderRisk | null | undefined }) {
  if (!risk) return <span style={{ color: "var(--color-muted)" }}>—</span>;
  return (
    <span className={`badge badge-risk-${risk.level}`} title={risk.reasons.map((r) => r.text).join("\n") || undefined}>
      {RISK_LABELS[risk.level]}
    </span>
  );
}
