"use client";

import { Fragment, type ReactNode } from "react";
import { ArrowUpRightIcon, PackageIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ErrorState } from "@/components/error-state";
import { CopyableText } from "@/components/resource/copyable-text";
import { FieldCell, FieldGrid } from "@/components/resource/field-grid";
import { FieldValue } from "@/components/resource/field-value";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRecordScreen, useResourceContract } from "@/features/resources/queries";
import type { Contract, RecordScreenProps } from "@/features/resources/types";

import type { NovaButton, PartRecord, ShipmentCheckout, ShipmentScreenData } from "../types";
import { PackagingProofCarousel } from "./packaging-proof";
import { PartGrid, sectionHeadingClass } from "./part-fields";
import { ShipmentLabelViewer } from "./shipment-label";

/** Shipment fields of the page, in its order. The header shows type, status and source. */
const SHIPMENT_FIELDS = [
  "due_to",
  "marked_for_export",
  "force_today",
  "is_tracked",
  "carrier",
  "courier_name",
  "tracking_number",
  "tracking_link",
  "seller_tracking_link",
] as const;

/**
 * Changed on the page itself, with no edit form in between (`logistics-workflow.md`): the
 * two switches save on click, the carrier and tracking fields when the admin leaves them.
 */
const EDITABLE: ReadonlySet<string> = new Set(["force_today", "is_tracked", "carrier", "tracking_number", "tracking_link"]);

const HEADER_FIELDS = ["type", "status", "source"] as const;
const CHECKOUT_FIELDS = ["ad_type", "created_at", "price", "pickup_date"] as const;
const CHANGE_BOX = "change_box";
const UPLOAD_LABEL = "upload_label";

type OpenRecord = RecordScreenProps["onOpenRecord"];

/**
 * The page of a shipment: `bike_box_shipment` for a bike box, `order_shipment` for an order
 * (`GET /resources/checkout_shipments/records/{id}/screen`, changelog 11 Dec 2026). Both
 * show the checkout the shipment belongs to and the shipment itself; the bike box page
 * adds where the box goes, the order page the route from seller to buyer.
 *
 * The parts follow `meta.layout`. Parts of resources the admin may not view are missing
 * from the answer and simply not shown.
 */
export function ShipmentScreen({ contract, record, view, renderField, onOpenRecord, onRunAction }: RecordScreenProps) {
  const t = useTranslations("checkouts.shipment");
  const screen = useRecordScreen<ShipmentScreenData>(contract.key, record.data.id, view);

  if (screen.isError) {
    return <ErrorState title={t("loadFailed")} error={screen.error} onRetry={() => screen.refetch()} />;
  }
  if (screen.isPending) {
    return (
      <div className="flex flex-col gap-4 px-5 py-6 sm:px-7" aria-busy>
        <Skeleton className="h-10" />
        <Skeleton className="h-36" />
        <Skeleton className="h-44" />
      </div>
    );
  }

  const data = screen.data.data;
  const label = (name: string) => contract.fields.find((field) => field.name === name);

  const part = (key: string): ReactNode => {
    switch (key) {
      case "header":
        return (
          <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 className="mr-auto text-base font-semibold tracking-tight">{data.header.title}</h3>
            {HEADER_FIELDS.map((name) => {
              const field = label(name);
              return field && data.header[name] != null ? (
                <FieldValue key={name} field={field} value={data.header[name]} variant="detail" />
              ) : null;
            })}
            <NovaLink nova={data.header.nova} />
          </header>
        );
      case "checkout":
        return data.checkout ? (
          <Section title={t("sections.checkout")}>
            <CheckoutPart checkout={data.checkout} onOpenRecord={onOpenRecord} />
          </Section>
        ) : null;
      case "shipment":
        return (
          <Section title={t("sections.shipment")}>
            <FieldGrid>
              {SHIPMENT_FIELDS.map((name) => {
                const field = label(name);
                return field ? (
                  <FieldCell key={name} label={field.label} help={field.help}>
                    {renderField(name, { editable: EDITABLE.has(name), value: data.shipment[name] })}
                  </FieldCell>
                ) : null;
              })}
              <FieldCell label={t("fields.box")}>
                {data.shipment.box ? (
                  <FieldValue
                    field={{ name: "box", type: "relation_one", config: {} }}
                    value={data.shipment.box}
                    variant="detail"
                    onOpenRecord={onOpenRecord}
                  />
                ) : (
                  <span className="text-muted-foreground">{t("noBox")}</span>
                )}
                {data.shipment.change_box ? (
                  <Button variant="outline" size="xs" onClick={() => onRunAction(CHANGE_BOX)}>
                    <PackageIcon />
                    {contract.actions.find((action) => action.key === CHANGE_BOX)?.label ?? t("changeBox")}
                  </Button>
                ) : null}
              </FieldCell>
            </FieldGrid>
          </Section>
        );
      case "label": {
        const locked = label("label_locked");
        // The record that came with the screen is the freshest: its actions match the label shown.
        const canUpload = data.shipment.label.can_upload && screen.data.meta.record.meta.actions.includes(UPLOAD_LABEL);
        return (
          <Section title={t("sections.label")}>
            <ShipmentLabelViewer
              label={data.shipment.label}
              version={screen.data.meta.record.meta.version}
              locked={
                locked
                  ? {
                      label: locked.label,
                      control: renderField("label_locked", { editable: true, value: data.shipment.label.label_locked }),
                    }
                  : null
              }
              uploadLabel={
                canUpload ? (contract.actions.find((action) => action.key === UPLOAD_LABEL)?.label ?? t("label.upload")) : null
              }
              onUpload={() => onRunAction(UPLOAD_LABEL)}
            />
          </Section>
        );
      }
      case "packaging_proof": {
        // Order shipments only, and only once the seller has uploaded photos.
        const images = data.checkout?.packaging_proof?.images ?? [];
        return images.length > 0 ? (
          <Section title={t("sections.packagingProof")} count={images.length}>
            <PackagingProofCarousel images={images} />
          </Section>
        ) : null;
      }
      case "destination":
        return data.destination ? (
          <Section title={t("sections.destination")}>
            <div className="flex flex-col gap-4">
              <FieldGrid>
                <FieldCell label={label("warehouse")?.label ?? t("fields.warehouse")} help={label("warehouse")?.help}>
                  {renderField("warehouse", { editable: true, value: data.destination.warehouse })}
                </FieldCell>
                <CheckoutCells values={data.destination} names={["seller_email", "seller_country"]} onOpenRecord={onOpenRecord} />
              </FieldGrid>
              <Address title={t("fields.packagingAddress")} address={data.destination.packaging_address} onOpenRecord={onOpenRecord} />
              <Details label={t("fields.fullDetails")} text={data.destination.full_details} />
            </div>
          </Section>
        ) : null;
      case "route":
        return data.route ? (
          <Section title={t("sections.route")}>
            <div className="flex flex-col gap-4">
              <FieldGrid>
                <FieldCell label={label("warehouse")?.label ?? t("fields.warehouse")} help={label("warehouse")?.help}>
                  {renderField("warehouse", { editable: true, value: data.route.warehouse })}
                </FieldCell>
                <CheckoutCells
                  values={data.route}
                  names={["seller_email", "seller_country", "buyer_email", "shipping_country"]}
                  onOpenRecord={onOpenRecord}
                />
              </FieldGrid>
              <Card title={t("fields.pickupAddress")}>
                <CheckoutGrid values={data.route.pickup_address} onOpenRecord={onOpenRecord} />
              </Card>
              {data.route.pudo_point ? (
                <Card title={t("fields.pudoPoint")}>
                  <FieldGrid>
                    {data.route.pudo_point.map((entry) => (
                      <FieldCell key={entry.key} label={<span className="font-mono">{entry.key}</span>}>
                        <span className="break-words">{entry.value === null ? "—" : String(entry.value)}</span>
                      </FieldCell>
                    ))}
                  </FieldGrid>
                </Card>
              ) : null}
              <Address title={t("fields.shippingAddress")} address={data.route.shipping_address} onOpenRecord={onOpenRecord} />
              <div className="grid gap-4 lg:grid-cols-2">
                <Details label={t("fields.sellerFullDetails")} text={data.route.seller_full_details} />
                <Details label={t("fields.buyerFullDetails")} text={data.route.buyer_full_details} />
              </div>
            </div>
          </Section>
        ) : null;
      default:
        // A part this version does not know is skipped.
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-7 px-5 py-6 sm:px-7">
      {/* The label and the packaging photos come inside other parts; on the page each is a section of its own. */}
      {screen.data.meta.layout
        .flatMap((key) => (key === "shipment" ? [key, "label", "packaging_proof"] : [key]))
        .map((key) => (
          <Fragment key={key}>{part(key)}</Fragment>
        ))}
    </div>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className={sectionHeadingClass}>
        {title}
        {count !== undefined ? <span className="text-foreground tabular-nums">{count}</span> : null}
      </h3>
      <div className="pt-3">{children}</div>
    </section>
  );
}

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <article className="rounded-lg border bg-card px-4 py-3">
      <header className="mb-3 flex items-center justify-between gap-3">
        <h4 className="min-w-0 truncate text-sm font-medium">{title}</h4>
        {action}
      </header>
      {children}
    </article>
  );
}

/** The grey button to the same record in the old admin. */
function NovaLink({ nova }: { nova: NovaButton }) {
  if (!nova.url) return null;
  return <FieldValue field={{ name: "nova", type: "url", config: { link_label: nova.label } }} value={nova.url} variant="detail" />;
}

function OpenButton({ record, onOpenRecord }: { record: PartRecord; onOpenRecord: OpenRecord }) {
  const t = useTranslations("checkouts");
  const id = record.id;
  if (id === undefined) return null;
  return (
    <Button variant="outline" size="xs" onClick={() => onOpenRecord(record.resource, id)}>
      {t("openRecord")}
      <ArrowUpRightIcon data-icon="inline-end" />
    </Button>
  );
}

/** Text put together for copying (an address in the carrier's order of lines). */
function Details({ label, text }: { label: string; text: string | null }) {
  if (!text) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs leading-none text-muted-foreground">{label}</span>
      <CopyableText text={text} label={label} />
    </div>
  );
}

/** An order address as a card that opens the address on its own page. */
function Address({ title, address, onOpenRecord }: { title: string; address: PartRecord | null; onOpenRecord: OpenRecord }) {
  const contract = useResourceContract(address?.resource);
  if (!address) return null;
  const names = Object.keys(address).filter((name) => name !== "resource" && name !== "id");

  return (
    <Card title={title} action={<OpenButton record={address} onOpenRecord={onOpenRecord} />}>
      <PartGrid contract={contract.data} values={address} names={names} onOpenRecord={onOpenRecord} />
    </Card>
  );
}

/** Values that are checkout fields, as cells of the surrounding grid: labels and formats from the checkouts contract. */
function CheckoutCells({
  values,
  names,
  onOpenRecord,
}: {
  values: Record<string, unknown>;
  names: string[];
  onOpenRecord: OpenRecord;
}) {
  const checkouts = useResourceContract("checkouts");
  return <Cells contract={checkouts.data} values={values} names={names} onOpenRecord={onOpenRecord} />;
}

function CheckoutGrid({ values, onOpenRecord }: { values: Record<string, unknown>; onOpenRecord: OpenRecord }) {
  const checkouts = useResourceContract("checkouts");
  return <PartGrid contract={checkouts.data} values={values} onOpenRecord={onOpenRecord} />;
}

function Cells({
  contract,
  values,
  names,
  onOpenRecord,
}: {
  contract: Contract | undefined;
  values: Record<string, unknown>;
  names: readonly string[];
  onOpenRecord: OpenRecord;
}) {
  return names.map((name) => {
    if (!(name in values)) return null;
    const field = contract?.fields.find((entry) => entry.name === name);
    return (
      <FieldCell key={name} label={field?.label ?? name.replaceAll("_", " ")} help={field?.help}>
        <FieldValue
          field={field ?? { name, type: "text", config: {} }}
          value={values[name]}
          variant="detail"
          onOpenRecord={onOpenRecord}
        />
      </FieldCell>
    );
  });
}

/** The checkout the shipment belongs to: what is sold, to whom it is assigned, and the way to its page. */
function CheckoutPart({ checkout, onOpenRecord }: { checkout: ShipmentCheckout; onOpenRecord: OpenRecord }) {
  const t = useTranslations("checkouts.shipment");
  const contract = useResourceContract(checkout.resource);
  const title = typeof checkout.title === "string" && checkout.title ? checkout.title : null;
  const text = (value: string | null) => (value ? <span className="break-words">{value}</span> : <span className="text-muted-foreground/60">—</span>);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {checkout.image ? (
          // Served by the marketplace's image host, which the image optimiser is not set up for.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={checkout.image} alt="" loading="lazy" className="size-14 shrink-0 rounded-md border bg-muted object-cover" />
        ) : null}
        <div className="mr-auto flex min-w-0 flex-col">
          <span className="font-mono text-xs text-muted-foreground">
            {contract.data?.label_singular} #{String(checkout.id)}
          </span>
          {title ? <span className="text-sm font-medium break-words">{title}</span> : null}
        </div>
        <NovaLink nova={checkout.nova} />
        <OpenButton record={checkout} onOpenRecord={onOpenRecord} />
      </div>
      <FieldGrid>
        <Cells contract={contract.data} values={checkout} names={CHECKOUT_FIELDS} onOpenRecord={onOpenRecord} />
        <FieldCell label={t("fields.customer")}>{text(checkout.customer?.label ?? null)}</FieldCell>
        <FieldCell label={t("fields.size")}>{text(checkout.size)}</FieldCell>
        <FieldCell label={t("fields.category")}>{text(checkout.category)}</FieldCell>
        <FieldCell label={t("fields.subcategory")}>{text(checkout.subcategory)}</FieldCell>
        <FieldCell label={t("fields.assignee")}>
          <FieldValue field={{ name: "assignee", type: "admin", config: {} }} value={checkout.assignee} variant="detail" />
        </FieldCell>
        {checkout.tracking_link_box && checkout.tracking_link_box.length > 0 ? (
          <FieldCell label={t("fields.boxTrackingLinks")} wide>
            <ul className="flex min-w-0 flex-col gap-1">
              {checkout.tracking_link_box.map((link) => (
                <li key={link} className="min-w-0">
                  <FieldValue field={{ name: "tracking_link", type: "url", config: {} }} value={link} variant="detail" />
                </li>
              ))}
            </ul>
          </FieldCell>
        ) : null}
      </FieldGrid>
    </div>
  );
}
