"use client";

import { createContext, type ReactNode, useCallback, useContext, useReducer } from "react";
import { CircleCheckIcon, LoaderCircleIcon, PencilLineIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "cn";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import type { Field } from "../types";

/** Where one inline field of the open record stands. */
interface FieldStatus {
  label: string;
  /** Changed in the field, not sent yet. */
  dirty: boolean;
  /** A `PATCH` is in flight. */
  saving: boolean;
  /** Why the last `PATCH` failed; `null` once the field is edited again or saved. */
  error: string | null;
}

type StatusPatch = Partial<Omit<FieldStatus, "label">>;
type Report = (field: Field, patch: StatusPatch) => void;
type Statuses = Record<string, FieldStatus>;

const NO_STATUSES: Statuses = {};
/** Outside a record (a list row) nobody listens. */
const ignore: Report = () => {};

const ReportContext = createContext<Report>(ignore);
const StatusContext = createContext<Statuses>(NO_STATUSES);

function reduce(state: Statuses, { field, patch }: { field: Field; patch: StatusPatch }): Statuses {
  const previous = state[field.name] ?? { label: field.label, dirty: false, saving: false, error: null };
  const next = { ...previous, ...patch };
  if (next.dirty === previous.dirty && next.saving === previous.saving && next.error === previous.error) return state;
  return { ...state, [field.name]: next };
}

/** Collects the save status of the inline fields of one record, for `InlineSaveIndicator`. */
export function InlineSaveStatusProvider({ children }: { children: ReactNode }) {
  const [statuses, dispatch] = useReducer(reduce, NO_STATUSES);
  const report = useCallback<Report>((field, patch) => dispatch({ field, patch }), []);

  return (
    <ReportContext.Provider value={report}>
      <StatusContext.Provider value={statuses}>{children}</StatusContext.Provider>
    </ReportContext.Provider>
  );
}

/** How an inline field tells the record's indicator where it stands. Does nothing in a list. */
export function useInlineSaveReport(): Report {
  return useContext(ReportContext);
}

const PILL =
  "inline-flex h-6 items-center gap-1.5 rounded-full border bg-card px-2 text-xs font-medium whitespace-nowrap text-foreground";

/**
 * One state for all inline fields of the record, the most urgent first: failed, saving,
 * unsaved, saved. Each state has its own icon and text; the colour only supports them.
 * A failed save names its reason on hover and on click.
 */
export function InlineSaveIndicator({ className }: { className?: string }) {
  const t = useTranslations("resources.inline");
  const statuses = Object.values(useContext(StatusContext));
  const failed = statuses.filter((status) => status.error !== null);

  let content: ReactNode;
  if (failed.length > 0) {
    content = (
      <Popover>
        <PopoverTrigger
          openOnHover
          className={cn(PILL, "cursor-pointer outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring")}
        >
          <TriangleAlertIcon aria-hidden className="size-3.5 text-tone-danger" />
          {t("status.error")}
          <span className="sr-only">
            {failed.map((status) => t("status.reason", { label: status.label, reason: status.error ?? "" })).join(" ")}
          </span>
        </PopoverTrigger>
        <PopoverContent align="end" className="gap-1.5">
          <p className="font-medium">{t("status.errorTitle")}</p>
          <ul className="flex flex-col gap-1.5 text-muted-foreground">
            {failed.map((status) => (
              <li key={status.label}>
                <span className="font-medium text-foreground">{status.label}</span>
                <br />
                {status.error}
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    );
  } else if (statuses.some((status) => status.saving)) {
    content = (
      <span className={PILL}>
        <LoaderCircleIcon aria-hidden className="size-3.5 animate-spin text-tone-info" />
        {t("saving")}
      </span>
    );
  } else if (statuses.some((status) => status.dirty)) {
    content = (
      <span className={PILL} title={t("status.unsavedHint")}>
        <PencilLineIcon aria-hidden className="size-3.5 text-tone-warning" />
        {t("status.unsaved")}
      </span>
    );
  } else {
    content = (
      <span className={PILL} title={t("status.savedHint")}>
        <CircleCheckIcon aria-hidden className="size-3.5 text-tone-success" />
        {t("status.saved")}
      </span>
    );
  }

  return (
    <div role="status" aria-live="polite" className={cn("shrink-0", className)}>
      {content}
    </div>
  );
}
