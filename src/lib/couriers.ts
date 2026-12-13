import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "./api";

export type CourierProvider = "steadfast" | "pathao";
export type RiskLevel = "safe" | "new" | "warning" | "risky";
export type BlockAction = "block_order" | "no_cod";

export const COURIER_NAMES: Record<CourierProvider, string> = { steadfast: "Steadfast", pathao: "Pathao" };

export const BLOCK_ACTION_LABELS: Record<BlockAction, string> = {
  block_order: "Block all orders",
  no_cod: "No cash on delivery",
};

export interface CourierHistory {
  total: number | null;
  delivered: number | null;
  cancelled: number | null;
  successRate: number | null;
  note: string | null;
  checkedAt: string | null;
  cached?: boolean;
}

export interface OrderRisk {
  level: RiskLevel;
  phone: string | null;
  reasons: { level: RiskLevel; text: string }[];
  history: { orders: number; delivered: number; cancelled: number; returned: number; open: number; recent: number };
  block: { id: number; action: BlockAction; reason: string | null } | null;
  courier: Partial<Record<CourierProvider, CourierHistory>>;
}

export interface CourierBooking {
  courier: CourierProvider;
  consignmentId: string | null;
  trackingCode: string | null;
  status: string | null;
  codAmount: number | null;
  bookedAt: string | null;
  checkedAt: string | null;
  trackingUrl: string | null;
}

export interface CourierPanelData {
  booking: CourierBooking | null;
  defaults: { name: string; phone: string; address: string; note: string | null; codAmount: number; itemQuantity: number };
  providers: CourierProvider[];
  risk: OrderRisk | null;
}

export interface BookInput {
  provider: CourierProvider;
  name: string;
  phone: string;
  address: string;
  note: string;
  codAmount: number;
  pathao?: { cityId: number; zoneId: number; areaId: number | null; weight: number };
}

export interface CourierAccountField {
  key: string;
  label: string;
  secret: boolean;
  isSet: boolean;
  value: string;
}

export interface CourierAccount {
  provider: CourierProvider;
  enabled: boolean;
  configured: boolean;
  fields: CourierAccountField[];
}

export interface PhoneBlock {
  id: number;
  phone: string;
  action: BlockAction;
  reason: string | null;
  createdAt: string | null;
}

export interface Paged<T> {
  data: T[];
  meta: { page: number; perPage: number; total: number; lastPage: number };
}

const base = "/api/v1/admin/couriers";

export const couriersApi = {
  accounts: () => apiGet<CourierAccount[]>(`${base}/accounts`),
  saveAccount: (provider: CourierProvider, body: Record<string, string | boolean>) =>
    apiPut<CourierAccount>(`${base}/accounts/${provider}`, body),
  testAccount: (provider: CourierProvider) =>
    apiPost<{ ok: boolean; message: string }>(`${base}/accounts/${provider}/test`),

  pathaoStores: () => apiGet<{ id: number; name: string; address: string | null }[]>(`${base}/pathao/stores`),
  pathaoCities: () => apiGet<{ id: number; name: string }[]>(`${base}/pathao/cities`),
  pathaoZones: (cityId: number) => apiGet<{ id: number; name: string }[]>(`${base}/pathao/cities/${cityId}/zones`),
  pathaoAreas: (zoneId: number) =>
    apiGet<{ id: number; name: string; homeDelivery: boolean }[]>(`${base}/pathao/zones/${zoneId}/areas`),

  panel: (orderId: number) => apiGet<CourierPanelData>(`${base}/orders/${orderId}`),
  book: (orderId: number, input: BookInput) => apiPost<CourierPanelData>(`${base}/orders/${orderId}/book`, input),
  refresh: (orderId: number) => apiPost<CourierPanelData>(`${base}/orders/${orderId}/refresh`),
  unlink: (orderId: number) => apiPost<CourierPanelData>(`${base}/orders/${orderId}/unlink`),
  bulkBook: (ids: number[]) =>
    apiPost<{
      booked: number;
      failed: number;
      results: { id: number; orderNumber: string; ok: boolean; message: string }[];
    }>(`${base}/bulk-book`, { ids, provider: "steadfast" }),

  risk: (ids: number[]) => apiGet<Record<number, OrderRisk>>(`${base}/risk?ids=${ids.join(",")}`),
  fraudCheck: (phone: string, provider: CourierProvider, force = false) =>
    apiPost<CourierHistory>(`${base}/fraud-check`, { phone, provider, force }),

  blocklist: (page = 1, search = "") =>
    apiGet<Paged<PhoneBlock>>(`${base}/blocklist?page=${page}${search ? `&search=${encodeURIComponent(search)}` : ""}`),
  addBlock: (body: { phone: string; action: BlockAction; reason: string }) => apiPost<PhoneBlock>(`${base}/blocklist`, body),
  updateBlock: (id: number, body: { action: BlockAction; reason: string }) =>
    apiPatch<PhoneBlock>(`${base}/blocklist/${id}`, body),
  removeBlock: (id: number) => apiDelete<void>(`${base}/blocklist/${id}`),
};

export const RISK_LABELS: Record<RiskLevel, string> = {
  safe: "Safe",
  new: "New customer",
  warning: "Check first",
  risky: "Risky",
};
