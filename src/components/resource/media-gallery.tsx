"use client";

import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon, FileIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useFormat } from "@/i18n/use-format";
import type { MediaItem } from "@/lib/api/types";

const linkClass =
  "rounded-sm underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring";

/**
 * The files of an `images` field (`field-types.md`, Images): pictures as thumbnails in the
 * given order that open the full image in a lightbox, other files (message attachments) as
 * a name with type and size that links to the file.
 */
export function MediaGallery({ items }: { items: MediaItem[] }) {
  const t = useTranslations("resources.media");
  const format = useFormat();
  /** Index of the picture open in the lightbox. */
  const [open, setOpen] = useState<number | null>(null);

  const sorted = [...items].sort((a, b) => a.position - b.position);
  const images = sorted.filter((item) => item.is_image);
  const files = sorted.filter((item) => !item.is_image);
  const current = open === null ? undefined : images[open];
  const step = (by: number) =>
    setOpen((index) => (index === null ? index : (index + by + images.length) % images.length));

  return (
    <div className="flex flex-col gap-2">
      {images.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {images.map((image, index) => (
            <li key={image.id}>
              <button
                type="button"
                aria-label={t("open", { name: image.file_name })}
                title={image.file_name}
                onClick={(event) => {
                  event.stopPropagation();
                  setOpen(index);
                }}
                className="relative block cursor-zoom-in overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {/* Served from the API host's storage, which the image optimiser is not set up for. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.thumb_url} alt="" loading="lazy" className="size-20 object-cover" />
                {image.main ? (
                  <span className="absolute inset-x-0 bottom-0 bg-foreground/80 py-0.5 text-center font-mono text-[0.625rem] tracking-wider text-background uppercase">
                    {t("main")}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {files.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {files.map((file) => (
            <li key={file.id} className="flex min-w-0 items-center gap-2">
              <FileIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              <a
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => event.stopPropagation()}
                className={`${linkClass} min-w-0 truncate`}
              >
                {file.file_name}
              </a>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {file.mime_type ? `${file.mime_type} · ` : ""}
                {format.fileSize(file.size)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <Dialog open={current !== undefined} onOpenChange={(next) => !next && setOpen(null)}>
        {current ? (
          <DialogContent
            className="gap-3 p-3 sm:max-w-5xl"
            onKeyDown={(event) => {
              if (images.length < 2) return;
              if (event.key === "ArrowLeft") step(-1);
              else if (event.key === "ArrowRight") step(1);
            }}
          >
            <div className="flex min-w-0 items-center gap-3 pr-10">
              <DialogTitle className="min-w-0 truncate text-sm font-medium">{current.file_name}</DialogTitle>
              {current.main ? (
                <span className="shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[0.625rem] tracking-wider uppercase">
                  {t("main")}
                </span>
              ) : null}
              <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                {t("position", { current: (open ?? 0) + 1, total: images.length })}
              </span>
            </div>

            <div className="relative flex min-h-40 items-center justify-center overflow-hidden rounded-md bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={current.id}
                src={current.url}
                alt={current.file_name}
                className="max-h-[75vh] w-auto max-w-full object-contain"
              />
              {images.length > 1 ? (
                <>
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    aria-label={t("previous")}
                    title={t("previous")}
                    onClick={() => step(-1)}
                    className="absolute top-1/2 left-2 -translate-y-1/2 shadow-sm"
                  >
                    <ChevronLeftIcon />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    aria-label={t("next")}
                    title={t("next")}
                    onClick={() => step(1)}
                    className="absolute top-1/2 right-2 -translate-y-1/2 shadow-sm"
                  >
                    <ChevronRightIcon />
                  </Button>
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="font-mono">{format.fileSize(current.size)}</span>
              <a
                href={current.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkClass} ml-auto inline-flex items-center gap-1 text-foreground`}
              >
                {t("original")}
                <ExternalLinkIcon aria-hidden className="size-3" />
              </a>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
