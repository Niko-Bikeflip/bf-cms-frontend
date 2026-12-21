"use client";

import { Fragment, type ReactNode, useEffect } from "react";
import { ArrowRightIcon, ArrowUpRightIcon, PinIcon, SendIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "cn";

import { ErrorState } from "@/components/error-state";
import { FieldCell, FieldGrid } from "@/components/resource/field-grid";
import { FieldValue } from "@/components/resource/field-value";
import { NoteGroups, NoteSourceButton } from "@/components/resource/note-groups";
import { RichText } from "@/components/rich-text";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePalette, useRecordScreen } from "@/features/resources/queries";
import type { Contract, FieldType, RecordScreenProps } from "@/features/resources/types";
import { useFormat } from "@/i18n/use-format";
import { isReference } from "@/lib/api/types";

import type {
  CheckoutOperationsDetail,
  DetailAddress,
  DetailItem,
  DetailSection,
  DetailSide,
  DetailTable,
  DetailWarning,
} from "../types";

type OpenRecord = RecordScreenProps["onOpenRecord"];

/** Seller and buyer stand next to each other where there is room for both. */
const PAIRED: ReadonlySet<string> = new Set(["seller", "buyer"]);

/**
 * The checkout page of the Operations view (`checkout_operations_detail`,
 * `cms/docs/checkout-workflow.md`): the sections of the Airtable interface, in the order
 * of `meta.layout`. Every section is a list of labelled items the backend has already
 * worked out (label, type, value, whether it can be changed), so this screen only lays
 * them out: label above value, three columns for Overview and Item, stacked fields for
 * Seller and Buyer, two columns with a divider for the Transaction Breakdown and Trustpilot.
 *
 * The page opens with its own header block (the status as a large filled badge, under it
 * the delivery and payout dates that have a value), since the drawer's header belongs to
 * every resource. The Warning section only exists when the backend sends a warning.
 *
 * An item that is a field of the checkout is shown as the record page shows that field,
 * so masking and the fields saved in place behave as everywhere else. Parts and items the
 * admin may not view are missing from the answer.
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

  /** Two blocks side by side with a divider, each with its own title; stacked where it is narrow. */
  const sides = (blocks: (DetailSide | undefined)[]) => {
    const shown = blocks.filter((side): side is DetailSide => Boolean(side));
    return (
      <div className="@container">
        <div className="grid grid-cols-1 gap-y-6 @md:grid-cols-2 @md:divide-x">
          {shown.map((side, index) => (
            <div key={side.label} className={cn("flex min-w-0 flex-col gap-3", index === 0 ? "@md:pr-6" : "@md:pl-6")}>
              <h4 className="text-sm font-medium">{side.label}</h4>
              <FieldGrid columns={1}>{cells(side.items)}</FieldGrid>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const part = (key: string): ReactNode => {
    switch (key) {
      case "header":
        return <HeaderBlock header={data.header} />;
      case "warning":
        return data.warning && data.warning.items.length > 0 ? (
          <WarningSection label={data.warning.label} warnings={data.warning.items} value={value} />
        ) : null;
      case "overview":
        return data.overview ? (
          <Section section={data.overview}>
            <FieldGrid>{cells(data.overview.items)}</FieldGrid>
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
      case "transaction_breakdown":
        return data.transaction_breakdown ? (
          <Section section={data.transaction_breakdown}>
            {sides([data.transaction_breakdown.buyer, data.transaction_breakdown.seller])}
          </Section>
        ) : null;
      case "trustpilot":
        return data.trustpilot ? (
          <Section section={data.trustpilot}>{sides([data.trustpilot.seller, data.trustpilot.buyer])}</Section>
        ) : null;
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
            <NotesPreview contract={contract} notes={data.notes.notes} count={data.notes.count} onOpenRecord={onOpenRecord} />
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

/**
 * The top of the page: the checkout's status as a large filled badge, aligned right, and
 * under it the delivery date, then the payout date. A date without a value draws nothing
 * at all (no label, no dash, no kept space), each line on its own. The record id is in the
 * drawer's header and is not repeated here.
 */
function HeaderBlock({ header }: { header: CheckoutOperationsDetail["header"] }) {
  const status = header.status;
  const option = status?.options?.find((entry) => String(entry.value) === String(status.value));
  const token = option?.appearance?.color;
  const palette = usePalette(Boolean(token));
  const color = token ? palette.data?.[token] : undefined;
  const unknown = Boolean(token && palette.data && !color);

  useEffect(() => {
    // The backend's tests keep tokens inside the palette; one that still is not there is drawn from the tone.
    if (unknown) console.warn(`Unknown colour token "${token}" on checkout status; drawn from its tone.`);
  }, [unknown, token]);

  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      {header.nova.url ? (
        <FieldValue
          field={{ name: "nova", type: "url", config: { link_label: header.nova.label } }}
          value={header.nova.url}
          variant="detail"
        />
      ) : null}
      <div className="ml-auto flex min-w-0 flex-col items-end gap-1.5">
        {status && status.value !== null && status.value !== "" ? (
          token && palette.isPending ? (
            <Skeleton className="h-10 w-40" />
          ) : (
            <StatusBadge
              variant="filled"
              size="lg"
              label={option?.label ?? String(status.value)}
              tone={option?.tone}
              color={color}
            />
          )
        ) : null}
        <HeaderDate item={header.delivered_at} />
        <HeaderDate item={header.payout_date} />
      </div>
    </div>
  );
}

function HeaderDate({ item }: { item: DetailItem | null | undefined }) {
  const format = useFormat();
  const iso = text(item?.value);
  if (!item || !iso || Number.isNaN(new Date(iso).getTime())) return null;
  return (
    <p className="flex items-baseline gap-2 text-[0.8125rem] font-semibold whitespace-nowrap text-muted-foreground">
      <span>{item.label}</span>
      <time dateTime={iso} className="tabular-nums">
        {item.type === "date" ? format.date(iso) : format.dateTime(iso)}
      </time>
    </p>
  );
}

/**
 * What the operator has to know before anything else, on amber. The page has this section
 * only with at least one warning. A moved pickup date reads as the old date, struck out,
 * then the new one.
 */
function WarningSection({
  label,
  warnings,
  value,
}: {
  label: string;
  warnings: DetailWarning[];
  value: (item: DetailItem) => ReactNode;
}) {
  return (
    <section aria-label={label} className="min-w-0 rounded-lg border border-tone-warning/50 bg-tone-warning/10 px-4 py-4">
      <header className="mb-3 flex min-h-6 items-center gap-2">
        <TriangleAlertIcon aria-hidden className="size-4 text-tone-warning" />
        <h3 className="text-sm font-semibold tracking-tight">{label}</h3>
      </header>
      <ul className="flex flex-col divide-y divide-tone-warning/30">
        {warnings.map((warning) => (
          <li key={warning.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm first:pt-0 last:pb-0">
            <span className="font-semibold">{warning.label}</span>
            {warning.items.map((item, index) => {
              const replaced = warning.key === "pickup_date_moved" && index < warning.items.length - 1;
              return (
                <Fragment key={item.key}>
                  {index > 0 ? <ArrowRightIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" /> : null}
                  <span className="flex flex-wrap items-center gap-x-1.5">
                    <span className="text-muted-foreground">{item.label}</span>
                    {replaced ? <s className="flex items-center gap-x-1.5 decoration-1">{value(item)}</s> : value(item)}
                  </span>
                </Fragment>
              );
            })}
          </li>
        ))}
      </ul>
    </section>
  );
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

/**
 * The newest notes, to read, divided by source as in the Notes tab. They are written,
 * pinned and read in full there.
 */
function NotesPreview({
  contract,
  notes,
  count,
  onOpenRecord,
}: {
  contract: Contract;
  notes: NonNullable<CheckoutOperationsDetail["notes"]>["notes"];
  count: number | null;
  onOpenRecord: OpenRecord;
}) {
  const t = useTranslations("checkouts.operationsDetail");
  const format = useFormat();

  if (notes.length === 0) return <p className="text-sm text-muted-foreground">{t("noNotes")}</p>;
  return (
    <div className="flex flex-col gap-3">
      <NoteGroups
        contract={contract}
        notes={notes}
        className="gap-4"
        listClassName="flex flex-col divide-y"
        renderNote={(note) => (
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
              <NoteSourceButton note={note} onOpenRecord={onOpenRecord} className="ml-auto" />
            </div>
            {note.format === "rich" ? (
              <RichText html={note.body} />
            ) : (
              <p className="text-sm break-words whitespace-pre-wrap">{note.body}</p>
            )}
          </li>
        )}
      />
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
