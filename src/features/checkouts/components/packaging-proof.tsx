"use client";

import { ImageCarousel } from "@/components/resource/image-carousel";
import { useFormat } from "@/i18n/use-format";

import type { PackagingProofImage } from "../types";

/** The seller's packaging photos, one at a time at full size. Renders nothing without photos. */
export function PackagingProofCarousel({ images }: { images: PackagingProofImage[] }) {
  const format = useFormat();

  return (
    <ImageCarousel
      images={images.map((image) => ({
        id: image.id,
        url: image.url,
        name: image.name,
        isImage: image.mime?.startsWith("image/") ?? true,
        caption: image.created_at
          ? format.dateTime(image.created_at)
          : typeof image.size === "number"
            ? format.fileSize(image.size)
            : null,
      }))}
    />
  );
}
