"use client";

import { Fragment, type ReactNode } from "react";
import { ArrowUpRightIcon, PinIcon, SendIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "cn";

import { ErrorState } from "@/components/error-state";
import { FieldCell, FieldGrid } from "@/components/resource/field-grid";
import { FieldValue } from "@/components/resource/field-value";
import { RichText } from "@/components/rich-text";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRecordScreen } from "@/features/resources/queries";
import type { FieldType, RecordScreenProps } from "@/features/resources/types";
import { useFormat } from "@/i18n/use-format";
import { isReference } from "@/lib/api/types";

import type { CheckoutOperationsDetail, DetailAddress, DetailItem, DetailSection, DetailTable } from "../types";

type OpenRecord = RecordScreenProps["onOpenRecord"];

/** Seller and buyer stand next to each other where there is room for both. */
const PAIRED: ReadonlySet<string> = new Set(["seller", "buyer"]);

/**
 * The checkout page of the Operations view (`checkout_operations_detail`,
 * `cms/docs/checkout-workflow.md`): the sections of the Airtable interface, in the order
 * of `meta.layout`. Every section is a list of labelled items the backend has already
 * worked out (label, type, value, whether it can be changed), so this screen only lays
 * them out: label above value, three columns for Overview, Item and Trustpilot, stacked
 * fields for Seller and Buyer, two columns with a divider for the Transaction Breakdown.
 *
 * An item that is a field of the checkout is shown as the record page shows that field,
 * so the assignee, the export mark and the fields saved in place behave as everywhere
 * else. Parts and items the admin may not view are missing from the answer.
 */
export function CheckoutOperationsDetailScreen({
  contract,
  record,
  view,
  renderField,
  onOpenRecord,
  onRunAction,
}: RecordScreenProps) {
  const t = useTranslations("checkouts.operationsDetail");
  const screen = useRecordScreen<CheckoutOperationsDetail>(contract.key, record.data.id, view);

  if (screen.isError) {
    return <ErrorState title={t("loadFailed")} error={screen.error} onRetry={() => screen.refetch()} />;
  }
  if (screen.isPending) {
    return (
      <div className="flex flex-col gap-4 px-5 py-6 sm:px-7" aria-busy>
        <Skeleton className="h-40" />
        <Skeleton className="h-28" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const data = screen.data.data;
  // The record that came with the screen is the freshest: its actions match what is shown.
  const actions = screen.data.meta.record.meta.actions;

  const value = (item: DetailItem): ReactNode => {
    if (item.type === "action") {
      const action = item.action;
      if (!action?.allowed) return <Dash />;
      return (
        <Button
          variant="outline"
          size="sm"
          className="bg-card"
          disabled={!action.available || !actions.includes(action.key)}
          onClick={() => onRunAction(action.key, action.input)}
        >
          <SendIcon />
          {action.label}
        </Button>
      );
    }
    if (item.type === "relation_one" && item.resource === "order_addresses") {
      return <AddressCard item={item} onOpenRecord={onOpenRecord} />;
    }
    // A field of the checkout itself: shown, and changed, as on the record page.
    const own =
      item.field && item.resource === contract.key
        ? renderField(item.field, { editable: item.editable, value: item.value })
        : null;
    const shown = own ?? (
      <FieldValue
        field={{ name: item.key, type: item.type as FieldType, config: { options: item.options } }}
        value={item.value}
        variant="detail"
        onOpenRecord={onOpenRecord}
      />
    );
    const source = item.record;
    return (
      <>
        {shown}
        {item.key === "pickup_date" && item.value && (item.start_time || item.end_time) ? (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {t("pickupWindow", { start: item.start_time ?? "—", end: item.end_time ?? "—" })}
          </span>
        ) : null}
        {source ? (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t("openSource", { label: item.label })}
            title={t("openSource", { label: item.label })}
            onClick={() => onOpenRecord(source.resource, source.id)}
          >
            <ArrowUpRightIcon />
          </Button>
        ) : null}
      </>
    );
  };

  const cells = (items: DetailItem[]) =>
    items.map((item) => (
      <FieldCell key={item.key} label={item.label} wide={item.type === "long_text" || item.type === "rich_text"}>
        {value(item)}
      </FieldCell>
    ));

  const part = (key: string): ReactNode => {
    switch (key) {
      case "header":
        return data.header.nova.url ? (
          <div className="flex justify-end">
            <FieldValue
              field={{ name: "nova", type: "url", config: { link_label: data.header.nova.label } }}
              value={data.header.nova.url}
              variant="detail"
            />
          </div>
        ) : null;
      case "overview":
      case "trustpilot":
        return data[key] ? (
          <Section section={data[key]}>
            <FieldGrid>{cells(data[key].items)}</FieldGrid>
          </Section>
        ) : null;
      case "item": {
        if (!data.item) return null;
        const image = data.item.items.find((item) => item.key === "image");
        const ad = data.item.ad;
        return (
          <Section
            section={data.item}
            action={
              ad ? (
                <Button variant="outline" size="xs" className="bg-card" onClick={() => onOpenRecord(ad.resource, ad.id)}>
                  {t("openAd")}
                  <ArrowUpRightIcon data-icon="inline-end" />
                </Button>
              ) : null
            }
          >
            <div className="flex flex-col gap-4 sm:flex-row">
              {typeof image?.value === "string" && image.value ? (
                <a
                  href={image.value}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={image.label}
                  className="shrink-0 self-start overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {/* Served by the marketplace's image host, which the image optimiser is not set up for. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.value} alt="" loading="lazy" className="size-28 object-cover" />
                </a>
              ) : null}
              <div className="min-w-0 flex-1">
                <FieldGrid>{cells(data.item.items.filter((item) => item.key !== "image"))}</FieldGrid>
              </div>
            </div>
          </Section>
        );
      }
      case "transaction_breakdown": {
        const breakdown = data.transaction_breakdown;
        return breakdown ? (
          <Section section={breakdown}>
            <div className="@container">
              <div className="grid grid-cols-1 gap-y-6 @md:grid-cols-2 @md:divide-x">
                {[breakdown.buyer, breakdown.seller].map((side, index) => (
                  <div key={side.label} className={cn("flex min-w-0 flex-col gap-3", index === 0 ? "@md:pr-6" : "@md:pl-6")}>
                    <h4 className="text-sm font-medium">{side.label}</h4>
                    <FieldGrid columns={1}>{cells(side.items)}</FieldGrid>
                  </div>
                ))}
              </div>
            </div>
          </Section>
        ) : null;
      }
      case "seller":
      case "buyer":
        return data[key] ? (
          <Section section={data[key]}>
            <FieldGrid columns={1}>{cells(data[key].items)}</FieldGrid>
          </Section>
        ) : null;
      case "notes":
        return data.notes ? (
          <Section section={data.notes} count={data.notes.count ?? undefined}>
            <NotesPreview notes={data.notes.notes} count={data.notes.count} />
          </Section>
        ) : null;
      case "shipments":
      case "complaints":
        return data[key] ? (
          <Section section={data[key]} count={data[key].count}>
            <RecordTable table={data[key]} onOpenRecord={onOpenRecord} />
          </Section>
        ) : null;
      default:
        // A part this version does not know is skipped.
        return null;
    }
  };

  // Neighbouring seller and buyer share a row; every other part takes the full width.
  const blocks: string[][] = [];
  for (const key of screen.data.meta.layout) {
    const last = blocks[blocks.length - 1];
    if (PAIRED.has(key) && last && PAIRED.has(last[0])) last.push(key);
    else blocks.push([key]);
  }

  return (
    <div className="flex flex-col gap-4 px-5 py-6 sm:px-7">
      {blocks.map((keys) =>
        keys.length > 1 ? (
          <div key={keys[0]} className="@container">
            <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
              {keys.map((key) => (
                <Fragment key={key}>{part(key)}</Fragment>
              ))}
            </div>
          </div>
        ) : (
          <Fragment key={keys[0]}>{part(keys[0])}</Fragment>
        ),
      )}
    </div>
  );
}

function Dash() {
  return <span className="text-muted-foreground/60">—</span>;
}

/** A titled section on its background: grey for every section, white for the notes. */
function Section({
  section,
  count,
  action,
  children,
}: {
  section: Pick<DetailSection, "label" | "background">;
  count?: number;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={section.label}
      className={cn("min-w-0 rounded-lg border px-4 py-4", section.background === "white" ? "bg-card" : "bg-muted/60")}
    >
      <header className="mb-4 flex min-h-6 items-center gap-2">
        <h3 className="text-sm font-semibold tracking-tight">{section.label}</h3>
        {count !== undefined ? <span className="font-mono text-xs text-muted-foreground tabular-nums">{count}</span> : null}
        {action ? <div className="ml-auto">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/**
 * An order address as a card that opens the address on its own page. The name stays on
 * one line (cut with the full text as its tooltip), so the cards keep their shape when
 * seller and buyer stand side by side or the drawer is narrow.
 */
function AddressCard({ item, onOpenRecord }: { item: DetailItem; onOpenRecord: OpenRecord }) {
  const t = useTranslations("checkouts.operationsDetail");
  const format = useFormat();
  if (!isReference(item.value)) return <Dash />;
  const address = item.value as DetailAddress;
  const name = text(address.title) ?? text(address.company_name) ?? `#${String(address.id)}`;
  const company = text(address.company_name);
  const street = [text(address.street), text(address.building_number)].filter(Boolean).join(" ");
  const country = text(address.country);
  const city = [text(address.postal_code), text(address.city)].filter(Boolean).join(" ");
  const type = item.options?.find((option) => String(option.value) === String(address.type));
  const phone = text(address.phone_number);

  return (
    <button
      type="button"
      aria-label={t("openAddress", { name })}
      onClick={() => onOpenRecord(address.resource, address.id as string | number)}
      className="group/address flex w-full min-w-0 flex-col gap-1 rounded-lg border bg-card px-3 py-2.5 text-left outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 truncate text-sm font-medium" title={name}>
          {name}
        </span>
        {type ? <StatusBadge label={type.label} tone={type.tone} className="ml-auto shrink-0" /> : null}
        <ArrowUpRightIcon
          aria-hidden
          className={cn("size-3.5 shrink-0 text-muted-foreground group-hover/address:text-foreground", !type && "ml-auto")}
        />
      </span>
      {company && company !== name ? <span className="truncate text-xs text-muted-foreground">{company}</span> : null}
      {street || city || country ? (
        <span className="text-sm break-words text-muted-foreground">
          {[street, city, country ? format.country(country) : ""].filter(Boolean).join(", ")}
        </span>
      ) : null}
      {phone ? <span className="font-mono text-xs text-muted-foreground">{phone}</span> : null}
    </button>
  );
}

/** The newest notes, to read. They are written, pinned and read in full in the Notes tab. */
function NotesPreview({ notes, count }: { notes: NonNullable<CheckoutOperationsDetail["notes"]>["notes"]; count: number | null }) {
  const t = useTranslations("checkouts.operationsDetail");
  const format = useFormat();

  if (notes.length === 0) return <p className="text-sm text-muted-foreground">{t("noNotes")}</p>;
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y">
        {notes.map((note) => (
          <li key={note.id} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{note.author?.name ?? "—"}</span>
              {note.created_at ? <time dateTime={note.created_at}>{format.dateTime(note.created_at)}</time> : null}
              {note.pinned ? (
                <span className="inline-flex items-center gap-1">
                  <PinIcon aria-hidden className="size-3" />
                  {t("pinned")}
                </span>
              ) : null}
            </div>
            {note.format === "rich" ? (
              <RichText html={note.body} />
            ) : (
              <p className="text-sm break-words whitespace-pre-wrap">{note.body}</p>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        {count !== null && count > notes.length ? t("notesShown", { shown: notes.length, count }) : t("notesHint")}
      </p>
    </div>
  );
}

/** Shipments or complaints of the checkout as rows that open the record on its own page. */
function RecordTable({ table, onOpenRecord }: { table: DetailTable; onOpenRecord: OpenRecord }) {
  const t = useTranslations("checkouts.operationsDetail");

  if (table.rows.length === 0) return <p className="text-sm text-muted-foreground">{t("noRows")}</p>;
  return (
    <div className="scrollbar-slim overflow-x-auto rounded-md border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            {table.columns.map((column) => (
              <TableHead key={column.key} className="whitespace-nowrap">
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {table.rows.map((row) => {
            const open = () => onOpenRecord(row.resource, row.id);
            return (
              <TableRow
                key={String(row.id)}
                tabIndex={0}
                aria-label={t("openRow", { id: String(row.id) })}
                className="cursor-pointer outline-none focus-visible:bg-muted"
                onClick={open}
                onKeyDown={(event) => {
                  if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    open();
                  }
                }}
              >
                {table.columns.map((column) => {
                  const cell = row[column.key];
                  // A stored link (the label) comes as text; it is still a link.
                  const type = column.type === "text" && typeof cell === "string" && /^https?:\/\//i.test(cell) ? "url" : column.type;
                  return (
                    <TableCell key={column.key}>
                      <FieldValue
                        field={{ name: column.key, type, config: { options: column.options } }}
                        value={cell}
                        variant="cell"
                        onOpenRecord={onOpenRecord}
                      />
                    </TableCell>
                  );
                })}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
