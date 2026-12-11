"use client";

import { UserRoundIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Switch } from "@/components/ui/switch";
import { useErrorToast } from "@/lib/api/use-error-message";
import type { RecordId } from "@/lib/api/types";

import { useSetExportMark } from "../mutations";
import type { Field } from "../types";

interface ExportMarkToggleProps {
  resource: string;
  /** The resource's export mark field (`isExportMarkField`). */
  field: Pick<Field, "name" | "label">;
  recordId: RecordId;
  value: unknown;
  variant: "cell" | "detail";
}

/**
 * The admin's own "marked for export" switch, in a list cell or on a record page. It saves
 * on click like every other switch, but through its own endpoints and only for the admin
 * who clicks: the person icon next to it says so, since the switch itself looks like the
 * shared ones. A failed save puts the switch back and shows the reason.
 */
export function ExportMarkToggle({ resource, field, recordId, value, variant }: ExportMarkToggleProps) {
  const t = useTranslations("resources.exportMark");
  const toastError = useErrorToast();
  const mark = useSetExportMark(resource);
  // While the save runs the switch already shows what was clicked.
  const checked = mark.isPending ? mark.variables.marked : value === true;

  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={t("hint")}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <Switch
        size="sm"
        aria-label={t("label", { label: field.label })}
        checked={checked}
        disabled={mark.isPending}
        onCheckedChange={(next) =>
          mark.mutate({ id: recordId, field: field.name, marked: next }, { onError: (error) => toastError(error) })
        }
      />
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <UserRoundIcon aria-hidden className="size-3.5 shrink-0" />
        {variant === "detail" ? t("onlyYou") : null}
      </span>
    </span>
  );
}
