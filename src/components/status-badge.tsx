import type { CSSProperties } from "react";
import { cn } from "cn";

import type { ColorToken, Tone } from "@/lib/api/types";

const TONE_DOT: Record<Tone, string> = {
  neutral: "bg-tone-neutral",
  info: "bg-tone-info",
  success: "bg-tone-success",
  warning: "bg-tone-warning",
  danger: "bg-tone-danger",
};

/** White on the tone, except on amber, where white cannot be read. */
const TONE_FILLED: Record<Tone, string> = {
  neutral: "bg-tone-neutral text-white",
  info: "bg-tone-info text-white",
  success: "bg-tone-success text-white",
  warning: "bg-tone-warning text-black",
  danger: "bg-tone-danger text-white",
};

const FILLED_SIZE = {
  default: "h-6 rounded-full px-2.5 text-xs font-semibold",
  lg: "rounded-lg px-4.5 py-1.5 text-[1.375rem] leading-tight font-extrabold tracking-wide",
} as const;

interface StatusBadgeProps {
  label: string;
  tone?: Tone;
  /**
   * `dot` (default): a neutral pill with a coloured dot. `filled`: the colour is the
   * background, for the one status a page is about.
   */
  variant?: "dot" | "filled";
  /** Filled only: the option's own colour (`appearance.color`, looked up in the palette). Without it the tone is used. */
  color?: ColorToken | null;
  /** Filled only. */
  size?: keyof typeof FILLED_SIZE;
  className?: string;
}

/**
 * Status as a neutral pill with a coloured dot. The label always uses the normal text
 * colour, so it stays readable in both themes; only the dot carries the tone.
 *
 * The filled variant paints the whole badge instead: in the option's palette colour, which
 * comes with a readable label colour per theme, or else in its tone.
 */
export function StatusBadge({ label, tone = "neutral", variant = "dot", color, size = "default", className }: StatusBadgeProps) {
  if (variant === "filled") {
    return (
      <span
        style={
          color
            ? ({
                "--badge-bg": color.light.background,
                "--badge-fg": color.light.label,
                "--badge-bg-dark": color.dark.background,
                "--badge-fg-dark": color.dark.label,
              } as CSSProperties)
            : undefined
        }
        className={cn(
          "inline-flex items-center whitespace-nowrap",
          FILLED_SIZE[size],
          color
            ? "bg-(--badge-bg) text-(--badge-fg) dark:bg-(--badge-bg-dark) dark:text-(--badge-fg-dark)"
            : TONE_FILLED[tone],
          className,
        )}
      >
        {label}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border bg-card px-2 text-xs font-medium whitespace-nowrap text-foreground",
        className,
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", TONE_DOT[tone])} />
      {label}
    </span>
  );
}
