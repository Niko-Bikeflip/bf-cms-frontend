import type { ReactNode } from "react";
import { cn } from "cn";

const COLUMNS = {
  1: "",
  2: "@md:grid-cols-2",
  3: "@md:grid-cols-2 @2xl:grid-cols-3",
} as const;

interface FieldGridProps {
  /** Most columns, at full width. Fewer are used where the grid is narrower. */
  columns?: keyof typeof COLUMNS;
  className?: string;
  children: ReactNode;
}

/**
 * Fields of a record page as a grid of cells, each with its label above the value: the
 * layout of every custom-built detail screen. The columns follow the width of the grid
 * itself, not of the window, so it also holds in a narrow drawer.
 */
export function FieldGrid({ columns = 3, className, children }: FieldGridProps) {
  return (
    <div className="@container">
      <dl className={cn("grid grid-cols-1 gap-x-6 gap-y-4", COLUMNS[columns], className)}>{children}</dl>
    </div>
  );
}

interface FieldCellProps {
  label: ReactNode;
  /** Explains the field; shown as the label's tooltip. */
  help?: string | null;
  /** Takes the whole row. */
  wide?: boolean;
  className?: string;
  children: ReactNode;
}

export function FieldCell({ label, help, wide, className, children }: FieldCellProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", wide && "col-span-full", className)}>
      <dt className="text-xs leading-none text-muted-foreground" title={help ?? undefined}>
        {label}
      </dt>
      <dd className="flex min-h-6 min-w-0 flex-wrap items-center gap-2 text-sm">{children}</dd>
    </div>
  );
}
