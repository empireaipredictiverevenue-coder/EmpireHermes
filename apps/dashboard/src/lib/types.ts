// Shared types between Dashboard and its sub-components.

export interface Snapshot {
  snapshot_date: string;
  settlement_count: number;
  settled_count: number;
  pending_count: number;
  gross_cents: number;
  settled_cents: number;
  outstanding_cents: number;
  net_cents: number;
  by_niche: Record<string, number>;
  by_channel: Record<string, number>;
  is_today?: boolean;
}

export interface SettlementRow {
  id: string;
  occurred_at: string;
  niche: string;
  seller_id: string;
  amount_cents: number;
  status: string;
  processor_name: string;
}
