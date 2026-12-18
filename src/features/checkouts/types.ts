import type { FieldOption, FieldType, Note } from "@/features/resources/types";
import type { Masked, Money, RecordId, Reference } from "@/lib/api/types";

/**
 * The checkout overview, `data` of `GET /resources/checkouts/records/{id}/screen`
 * (`cms/docs/checkout-workflow.md`, built by `CheckoutOverviewScreen` on the backend).
 *
 * A part the admin may not view is left out of `data` and named in `hidden_parts`.
 */

/** A record of a part: its `resource`, its `id` and field values in that resource's record formats. */
export type PartRecord = { resource: string; id?: RecordId } & Record<string, unknown>;

export interface ProgressStep {
  /** `authorized`, `paid`, `shipped`, `delivered`, `payout_approved`, `paid_out`, `canceled`, `refunded`, `failed`. */
  step: string;
  /** In the admin's language. */
  label: string;
  done: boolean;
  at: string | null;
}

/** `open`, `approved`, `processing`, `paid_out`, `failed`, `closed`. */
export type PayoutState = string;

export interface MoneySummary {
  collected: Money;
  price: Money;
  buyer_fee: Money;
  shipping: Money;
  box: Money;
  buyer_protection: Money;
  discount: Money;
  seller_fee: Money;
  refunded: Money;
  refund_pending: Money;
  refundable: Money;
  payout_original: Money;
  payout_planned: Money;
  paid_out: Money;
  payable: Money;
  platform_keeps: Money;
  estimated_costs: Money;
  seller_fee_waived: boolean;
  payout_state: PayoutState;
  transfer_id: string | null;
}

export interface RiskFlag {
  code: string;
  level: "info" | "warning" | "blocking";
  message: string;
}

/** Whether one operation alone is allowed now, and what applies to it. */
export interface MoneyOperationReview {
  allowed: boolean;
  flags: RiskFlag[];
}

export interface MoneyRun {
  id: number | string;
  run_id: string;
  /** `refund`, `payout_amount`, `approve_payout`, `pay_out`. */
  operation: string;
  status: string;
  amount: Money | null;
  reference: string | null;
  result_code: string | null;
  error: string | null;
  reason: string | null;
  admin_id: number | null;
  created_at: string | null;
}

export interface CheckoutMoney {
  summary: MoneySummary;
  /** By operation: `refund`, `approve_payout`, `pay_out`. `null` without the `settle_money` permission. */
  operations: Record<string, MoneyOperationReview> | null;
  /** The last 20 operations run by the flow. `null` without the `settle_money` permission. */
  runs: MoneyRun[] | null;
}

export interface PackagingProofImage {
  id: RecordId;
  name: string;
  mime: string | null;
  /** Not sent by the shipment pages. */
  size?: number;
  url: string;
  created_at: string | null;
}

export interface PayoutBlock {
  id: string;
  reason: string;
  reason_label: string;
  status: string;
  open: boolean;
  created_at: string | null;
  resolved_at: string | null;
  resolved_by: { id: number; name: string } | null;
}

export interface CheckoutPerson {
  /** The user in the users list columns; `null` when the account no longer exists. */
  user: PartRecord | null;
  /** Name, company, email and phone as stored on the checkout (checkout field names). */
  contact: Record<string, string | Masked | null>;
}

export type AddressKey = "shipping" | "billing" | "seller_shipping" | "seller_billing" | "seller_packaging";

export interface CountLink {
  count: number | null;
  /** API path of the feed, e.g. `resources/checkouts/records/{id}/notes`. */
  link: string | null;
}

export interface CheckoutOverview {
  /** Checkout fields in the checkouts field formats. */
  checkout: Record<string, unknown>;
  progress: ProgressStep[];
  /** Checkout money fields (`price`, `provision`, `shipping`, ...). */
  pricing: Record<string, unknown>;
  money: CheckoutMoney;
  packaging_proof: PackagingProof;
  payout_blocks: PayoutBlock[];
  buyer?: CheckoutPerson;
  seller?: CheckoutPerson;
  ad?: PartRecord | null;
  offer?: PartRecord | null;
  addresses?: Record<AddressKey, PartRecord | null>;
  shipments?: PartRecord[];
  complaints?: PartRecord[];
  cancellation?: PartRecord | null;
  insurance?: PartRecord | null;
  invoices?: PartRecord[];
  counts: Record<"notes" | "open_tasks" | "events" | "notification_logs", CountLink>;
  hidden_parts: string[];
}

/** Inputs of the `settle_money` action. Money is an integer of minor units. */
export interface SettleMoneyInput {
  refund_amount?: number | null;
  payout_amount?: number | null;
  payout?: "none" | "approve" | "now";
}

/* ---------- Shipment pages ---------- */

/** The "Go to Nova" button of a record: not a field, the link and its text. */
export interface NovaButton {
  url: string | null;
  label: string;
}

/** The label of a shipment as the page shows it. */
export interface ShipmentLabel {
  /** Signed link to the file we store, or the carrier's own link; `null` without a label. */
  url: string | null;
  /** Our reworked version exists; it is what `url` serves then. */
  processed: boolean;
  /** `url` is a file of ours (it can be embedded); `false` for a carrier's link. */
  stored: boolean;
  label_locked: boolean;
  /** The admin may run `upload_label`. */
  can_upload: boolean;
}

export interface PackagingProof {
  provided: boolean;
  images: PackagingProofImage[];
}

/** The checkout a shipment belongs to: checkout fields in their formats, plus facts of the listing. */
export type ShipmentCheckout = PartRecord & {
  nova: NovaButton;
  /** Private or professional seller, with its text in the admin's language. */
  customer: { value: string; label: string } | null;
  size: string | null;
  category: string | null;
  subcategory: string | null;
  /** Link to the listing's main image. */
  image: string | null;
  /** Order shipments only: tracking links of the checkout's bike box shipments. */
  tracking_link_box?: string[];
  /** Order shipments only. */
  packaging_proof?: PackagingProof;
};

/**
 * `data` of the shipment screens `bike_box_shipment` and `order_shipment`
 * (`GET /resources/checkout_shipments/records/{id}/screen`, changelog 11 Dec 2026, built by
 * `ShipmentScreenParts` on the backend). The bike box page has `destination`, the order
 * page `route`. A part of a resource the admin may not view is left out and named in
 * `hidden_parts`.
 */
export interface ShipmentScreenData {
  /** `title` plus the shipment's `type`, `status` and `source`. */
  header: { title: string; nova: NovaButton } & Record<string, unknown>;
  checkout?: ShipmentCheckout;
  /** Shipment fields in their formats, plus the box, the label and what may be done with them. */
  shipment: Record<string, unknown> & {
    box: Reference | null;
    /** The `change_box` action applies and the admin may run it. */
    change_box: boolean;
    label: ShipmentLabel;
  };
  destination?: {
    warehouse: string | null;
    packaging_address: PartRecord | null;
    /** The packaging address as copyable text. */
    full_details: string | null;
  } & Record<string, unknown>;
  route?: {
    warehouse: string | null;
    /** Checkout fields of the seller's address (`seller_street`, ...). */
    pickup_address: Record<string, unknown>;
    pudo_point: { key: string; value: string | number | boolean | null }[] | null;
    shipping_address: PartRecord | null;
    seller_full_details: string | null;
    buyer_full_details: string | null;
  } & Record<string, unknown>;
  hidden_parts: string[];
}

/* ---------- Checkout page of the Operations view ---------- */

/** One labelled value of the page. The label is the backend's, already translated. */
export interface DetailItem {
  key: string;
  label: string;
  /** A field type, or `action` for a button. */
  type: FieldType | "action";
  /** In the format of `type`: money as `{ amount, currency }`, sensitive values masked. */
  value: unknown;
  /** The field and resource the value comes from; `null` for a computed value. */
  field: string | null;
  resource: string | null;
  /** The admin may change it on the page, the way that field is changed everywhere else. */
  editable: boolean;
  /** With enum items, so badges need no other contract. */
  options?: FieldOption[];
  /** The record a value was read from, when it is not the checkout (the seller's user). */
  record?: { id: RecordId; resource: string } | null;
  /** With `type: "action"`. */
  action?: {
    key: string;
    label: string;
    input: Record<string, unknown>;
    /** The admin has the action's permission. */
    allowed: boolean;
    /** The action applies to the checkout as it is now. */
    available: boolean;
    needs_confirmation: boolean;
  };
  /** `pickup_date` only: the pickup window. */
  start_time?: string | null;
  end_time?: string | null;
}

export interface DetailSection {
  label: string;
  /** Only the notes are `white`. */
  background: "grey" | "white";
  items: DetailItem[];
}

/** One side of a section in two columns: the buyer's or the seller's. */
export interface DetailSide {
  label: string;
  items: DetailItem[];
}

/** Something urgent about the checkout, with the values that show it. */
export interface DetailWarning {
  /** `pickup_date_moved`: the original pickup date, then the pickup date. */
  key: string;
  label: string;
  items: DetailItem[];
}

/** An order address as the value of an address item: its fields plus what opens it. */
export type DetailAddress = PartRecord & { title: string | null; type?: string | null };

export interface DetailTable extends DetailSection {
  count: number;
  columns: { key: string; label: string; type: FieldType; options?: FieldOption[] }[];
  /** One value per column, plus `id` and `resource` to open the row on its own page. */
  rows: (Record<string, unknown> & { id: RecordId; resource: string })[];
}

/**
 * `data` of the screen `checkout_operations_detail`, the checkout page of the Operations
 * view (`cms/docs/checkout-workflow.md`, Operations detail screen). A part the admin may
 * not view is missing and named in `hidden_parts`; a hidden item is missing from its section.
 */
export interface CheckoutOperationsDetail {
  header: {
    id: string;
    title: string | null;
    nova: NovaButton;
    /** Read only; its `options` carry the tone and the colour of the badge. */
    status: DetailItem;
    /** `null` when empty: the line is not drawn then. */
    payout_date: DetailItem | null;
    delivered_at: DetailItem | null;
  };
  /** Only present with at least one warning (and not named in `hidden_parts` when absent). */
  warning?: { label: string; background: "warning"; items: DetailWarning[] };
  overview: DetailSection;
  /** The 5 newest notes, pinned first; `count` of all of them. */
  notes?: DetailSection & { count: number | null; link: string; notes: Note[] };
  item: DetailSection & { ad: Reference | null };
  transaction_breakdown: DetailSection & { buyer: DetailSide; seller: DetailSide };
  seller: DetailSection;
  buyer: DetailSection;
  shipments?: DetailTable;
  complaints?: DetailTable;
  /** Its own `items` is empty: status and invite button are in the two sides. */
  trustpilot: DetailSection & { seller: DetailSide; buyer: DetailSide };
  hidden_parts: string[];
}
