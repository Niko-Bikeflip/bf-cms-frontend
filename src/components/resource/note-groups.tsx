"use client";

import { type ReactNode, useId } from "react";
import { ArrowUpRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "cn";

import type { Contract, Note } from "@/features/resources/types";
import type { RecordId } from "@/lib/api/types";

export interface NoteGroup {
  /** `origin.link` of the notes; `null` for the record's own notes. */
  link: string | null;
  label: string;
  notes: Note[];
}

/**
 * Divides a note feed by where the notes come from: the record's own notes first, then one
 * group per link, in the order the contract lists the links (a link it does not list comes
 * after those, in order of appearance). Inside a group the notes keep the order of the feed
 * (pinned first, then newest), and a source without notes gives no group. Grouping the
 * loaded pages together means a further page adds to the groups that are already there.
 */
export function groupNotes(contract: Contract, notes: Note[]): NoteGroup[] {
  const groups = new Map<string | null, NoteGroup>();
  for (const note of notes) {
    const link = note.origin?.link ?? null;
    const group = groups.get(link);
    if (group) group.notes.push(note);
    else groups.set(link, { link, label: note.origin?.label ?? contract.label_singular, notes: [note] });
  }
  const order = contract.collaboration.notes.linked.map((linked) => linked.key);
  const rank = (link: string | null) => {
    if (link === null) return -1;
    const index = order.indexOf(link);
    return index === -1 ? order.length : index;
  };
  // The sort is stable, so links the contract does not list stay in order of appearance.
  return [...groups.values()].sort((a, b) => rank(a.link) - rank(b.link));
}

interface NoteGroupsProps {
  contract: Contract;
  notes: Note[];
  /** One note as a list item (`<li>`), with its own key. */
  renderNote: (note: Note) => ReactNode;
  /** Classes of the list of each group. */
  listClassName?: string;
  className?: string;
}

/**
 * A note feed as sections by source, the same in the Notes panel and in the Notes section
 * of a detail screen. A feed that only holds the record's own notes gets no heading.
 */
export function NoteGroups({ contract, notes, renderNote, listClassName, className }: NoteGroupsProps) {
  const id = useId();
  const groups = groupNotes(contract, notes);
  const headings = groups.length > 1 || (groups.length === 1 && groups[0].link !== null);

  return (
    <div className={cn("flex flex-col gap-5", className)}>
      {groups.map((group) => {
        const headingId = `${id}-${group.link ?? "own"}`;
        return (
          <section key={group.link ?? ""} aria-labelledby={headings ? headingId : undefined}>
            {headings ? (
              <h4 id={headingId} className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {group.label}
              </h4>
            ) : null}
            <ul className={listClassName}>{group.notes.map(renderNote)}</ul>
          </section>
        );
      })}
    </div>
  );
}

/** Opens the record a linked record's note is written on; nothing for the record's own notes. */
export function NoteSourceButton({
  note,
  onOpenRecord,
  className,
}: {
  note: Note;
  onOpenRecord: (resource: string, id: RecordId) => void;
  className?: string;
}) {
  const t = useTranslations("resources.notes");
  const origin = note.origin;
  if (!origin) return null;
  const label = t("openSource", { label: origin.label });
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => onOpenRecord(origin.resource, origin.record_id)}
      className={cn(
        "flex size-6 items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5",
        className,
      )}
    >
      <ArrowUpRightIcon />
    </button>
  );
}
