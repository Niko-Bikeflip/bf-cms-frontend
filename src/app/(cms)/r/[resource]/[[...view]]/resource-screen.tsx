"use client";

import { useParams } from "next/navigation";

import { CheckoutOperationsDetailScreen } from "@/features/checkouts/components/checkout-operations-detail";
import { CheckoutScreen } from "@/features/checkouts/components/checkout-screen";
import { ShipmentScreen } from "@/features/checkouts/components/shipment-screen";
import { ModerationScreen } from "@/features/moderation/components/moderation-screen";
import { RouteGuard } from "@/features/navigation/components/route-guard";
import type { ScreenRegistry } from "@/features/resources/components/record-drawer";
import { ResourceView } from "@/features/resources/components/resource-view";

/**
 * Custom-built screens, by the key of the screen the API answers with (`meta.screen`), or
 * by resource key where every screen of the resource shares one component. A record whose
 * screen has an entry here gets it as the first tab of its drawer; every other record, and
 * the Details tab of these, use the generic layout.
 * Kept at module scope so the drawer sees one stable object.
 */
const screens: ScreenRegistry = {
  // Checkouts: the same parts in another order per view.
  checkout_overview: CheckoutScreen,
  checkout_operations: CheckoutScreen,
  checkout_money: CheckoutScreen,
  // The Operations view has its own page, laid out like the Airtable interface.
  checkout_operations_detail: CheckoutOperationsDetailScreen,
  // Shipments open a page per type; any other shipment keeps the generic detail.
  bike_box_shipment: ShipmentScreen,
  order_shipment: ShipmentScreen,
  moderation_ads: ModerationScreen,
  moderation_users: ModerationScreen,
  moderation_business_accounts: ModerationScreen,
  moderation_reports: ModerationScreen,
};

export function ResourceScreen() {
  const params = useParams<{ resource: string; view?: string[] }>();

  return (
    <RouteGuard resource={params.resource}>
      <ResourceView resource={params.resource} view={params.view?.[0] ?? null} screens={screens} />
    </RouteGuard>
  );
}
