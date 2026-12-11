"use client";

import { CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/** Text over several lines with a button that copies all of it (`config.copyable`). */
export function CopyableText({ text, label }: { text: string; label: string }) {
  const t = useTranslations("common");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  return (
    <div className="flex w-full items-start gap-2">
      <p className="min-w-0 flex-1 rounded-md border bg-card px-3 py-2 text-sm break-words whitespace-pre-wrap">{text}</p>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("copyValue", { label })}
        title={t("copyValue", { label })}
        onClick={copy}
      >
        <CopyIcon />
      </Button>
    </div>
  );
}
