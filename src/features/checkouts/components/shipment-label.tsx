"use client";

import { type ReactNode, useState } from "react";
import { ExternalLinkIcon, UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "cn";

import { Button, buttonVariants } from "@/components/ui/button";

import type { ShipmentLabel } from "../types";

type Version = "processed" | "original";

interface ShipmentLabelViewerProps {
  label: ShipmentLabel;
  /** Changes with every save of the shipment, so a replaced label is loaded again. */
  version: string;
  /** The Label Locked field of the shipment, shown next to the selectors. */
  locked: { label: string; control: ReactNode } | null;
  /** Text of the upload button (the action's own label); `null` when the action does not apply now. */
  uploadLabel: string | null;
  onUpload: () => void;
}

/**
 * The label of a shipment, shown in the page. Only a file we serve is embedded: carriers
 * do not let their pages be framed, so a label that is only a carrier's link gets a link
 * and no viewer. The selectors name the versions there are: the reworked one when it
 * exists, otherwise the original file; never an empty tab.
 */
export function ShipmentLabelViewer({ label, version, locked, uploadLabel, onUpload }: ShipmentLabelViewerProps) {
  const t = useTranslations("checkouts.shipment.label");
  // The link we get serves the reworked version when there is one, else the original file.
  const versions: Version[] = label.url && label.stored ? [label.processed ? "processed" : "original"] : [];
  const [picked, setPicked] = useState<Version | null>(null);
  const shown = versions.find((entry) => entry === picked) ?? versions[0];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {versions.length > 0 ? (
          <div role="group" aria-label={t("versions")} className="inline-flex rounded-lg border bg-card p-0.5">
            {versions.map((entry) => (
              <button
                key={entry}
                type="button"
                aria-pressed={entry === shown}
                onClick={() => setPicked(entry)}
                className={cn(
                  "h-6 rounded-md px-2.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  entry === shown ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(entry)}
              </button>
            ))}
          </div>
        ) : null}
        {locked ? (
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            {locked.label}
            {locked.control}
          </span>
        ) : null}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {label.url ? (
            <a
              href={label.url}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "xs" })}
            >
              {label.stored ? t("openInTab") : t("openCarrier")}
              <ExternalLinkIcon aria-hidden data-icon="inline-end" />
            </a>
          ) : null}
          {uploadLabel ? (
            <Button variant="outline" size="xs" onClick={onUpload}>
              <UploadIcon />
              {uploadLabel}
            </Button>
          ) : null}
        </div>
      </div>

      {label.url && shown ? (
        <iframe
          // A new label keeps the same address: loading it again needs a new frame.
          key={`${label.url}:${version}`}
          src={label.url}
          title={t("frameTitle", { version: t(shown) })}
          className="h-[70vh] min-h-96 w-full rounded-lg border bg-muted"
        />
      ) : (
        <p className="text-sm text-muted-foreground">{label.url ? t("carrierOnly") : t("none")}</p>
      )}
    </div>
  );
}
