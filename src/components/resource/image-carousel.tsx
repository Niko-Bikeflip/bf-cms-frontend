"use client";

import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon, FileIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export interface CarouselImage {
  id: string | number;
  url: string;
  name: string;
  /** `false` for a file that is not a picture: it is offered as a link instead. */
  isImage?: boolean;
  /** A short line under the image (when it was uploaded, its size). */
  caption?: string | null;
}

/**
 * Pictures looked at one at a time at full size: a large image, back and forward arrows
 * and one dot per picture. A click on the image opens it larger. With a single picture
 * there is nothing to step through, so arrows and dots are left out; with none, nothing
 * is rendered.
 */
export function ImageCarousel({ images, className }: { images: CarouselImage[]; className?: string }) {
  const t = useTranslations("resources.media");
  const [index, setIndex] = useState(0);
  const [enlarged, setEnlarged] = useState(false);

  if (images.length === 0) return null;
  // The list can get shorter while the carousel is open.
  const position = Math.min(index, images.length - 1);
  const current = images[position];
  const many = images.length > 1;
  const step = (by: number) => setIndex((position + by + images.length) % images.length);
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!many) return;
    if (event.key === "ArrowLeft") step(-1);
    else if (event.key === "ArrowRight") step(1);
  };

  const arrows = many ? (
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
  ) : null;

  return (
    <div className={cn("flex flex-col gap-2", className)} onKeyDown={onKeyDown}>
      <div className="relative flex h-[min(60vh,32rem)] min-h-56 items-center justify-center overflow-hidden rounded-lg border bg-muted">
        {current.isImage === false ? (
          <a
            href={current.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-center gap-2 rounded-sm px-10 text-sm underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileIcon aria-hidden className="size-4 shrink-0" />
            <span className="min-w-0 break-all">{current.name}</span>
          </a>
        ) : (
          <button
            type="button"
            aria-label={t("open", { name: current.name })}
            onClick={() => setEnlarged(true)}
            className="flex size-full cursor-zoom-in items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            {/* Storage links can be signed and short-lived, so the image optimiser cannot be used. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={current.id} src={current.url} alt={current.name} className="max-h-full max-w-full object-contain" />
          </button>
        )}
        {arrows}
      </div>

      <div className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
        {current.caption ? <span className="font-mono">{current.caption}</span> : null}
        {many ? (
          <>
            <ul className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5">
              {images.map((image, dot) => (
                <li key={image.id} className="flex">
                  <button
                    type="button"
                    aria-label={t("show", { current: dot + 1, total: images.length })}
                    aria-current={dot === position}
                    onClick={() => setIndex(dot)}
                    className={cn(
                      "size-2 rounded-full outline-none after:absolute after:-inset-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 relative",
                      dot === position ? "bg-foreground" : "bg-border hover:bg-muted-foreground",
                    )}
                  />
                </li>
              ))}
            </ul>
            <span className="font-mono tabular-nums">{t("position", { current: position + 1, total: images.length })}</span>
          </>
        ) : null}
      </div>

      <Dialog open={enlarged} onOpenChange={setEnlarged}>
        {enlarged ? (
          <DialogContent className="gap-3 p-3 sm:max-w-[min(96vw,90rem)]" onKeyDown={onKeyDown}>
            <div className="flex min-w-0 items-center gap-3 pr-10">
              <DialogTitle className="min-w-0 truncate text-sm font-medium">{current.name}</DialogTitle>
              {many ? (
                <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                  {t("position", { current: position + 1, total: images.length })}
                </span>
              ) : null}
            </div>
            <div className="relative flex min-h-40 items-center justify-center overflow-hidden rounded-md bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img key={current.id} src={current.url} alt={current.name} className="max-h-[82vh] w-auto max-w-full object-contain" />
              {arrows}
            </div>
            <a
              href={current.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex items-center gap-1 rounded-sm text-xs underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("original")}
              <ExternalLinkIcon aria-hidden className="size-3" />
            </a>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
