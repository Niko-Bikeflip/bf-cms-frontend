"use client";

import { type DragEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon, FileIcon, LoaderCircleIcon, PlusIcon, RefreshCwIcon, Trash2Icon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "cn";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useFormat } from "@/i18n/use-format";
import { isApiError } from "@/lib/api/client";
import type { MediaItem, RecordId } from "@/lib/api/types";
import { useErrorMessage } from "@/lib/api/use-error-message";

import { acceptedFormats, acceptedTypes, fileProblem } from "../lib/files";
import { useChangeRecordFiles } from "../mutations";
import type { Field, FieldFiles, FilesChange } from "../types";

const tileClass = "relative flex size-24 items-center justify-center overflow-hidden rounded-md border bg-muted";
const iconButton =
  "flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-3.5";

interface Upload {
  key: string;
  file: File;
  /** 0 to 1. */
  progress: number;
}

interface RecordFilesProps {
  resource: string;
  recordId: RecordId;
  /** An `images` field that takes uploads (`editable` in the contract). */
  field: Field;
  items: MediaItem[];
  /** Id of the element that names the field. */
  labelledBy: string;
  /** The resource asks for a reason on every write; `reason` is the one typed in the form. */
  needsReason?: boolean;
  reason?: string;
  disabled?: boolean;
  /** Each change answers the field's files and the record's new version. */
  onChange: (files: FieldFiles) => void;
}

/**
 * The files of an `images` field, editable: add, replace, reorder and remove
 * (`field-types.md`, Writing images). Every change is its own request and is saved at once;
 * nothing here waits for the record save. Limits come from the field's contract config.
 */
export function RecordFiles({
  resource,
  recordId,
  field,
  items,
  labelledBy,
  needsReason = false,
  reason,
  disabled = false,
  onChange,
}: RecordFilesProps) {
  const t = useTranslations("resources.files");
  const tMedia = useTranslations("resources.media");
  const tCommon = useTranslations("common");
  const errorMessage = useErrorMessage();
  const checkFiles = useFileCheck(field);
  const change = useChangeRecordFiles(resource);
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  /** The file the replace picker was opened for. */
  const replaceTarget = useRef<number | null>(null);
  const alive = useRef(true);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  /** The file a replace or remove is running on. */
  const [working, setWorking] = useState<number | null>(null);
  const [removing, setRemoving] = useState<MediaItem | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const sorted = [...items].sort((a, b) => a.position - b.position);
  const max = field.config.max_count ?? null;
  const single = max === 1;
  const room = max === null ? Number.POSITIVE_INFINITY : Math.max(0, max - sorted.length - uploads.length);
  const missingReason = needsReason && !reason?.trim();
  const locked = disabled || missingReason || change.isPending || uploads.length > 0;
  const canSort = field.config.sortable === true && sorted.length > 1;
  // The last file of a required field can only be replaced.
  const canRemove = !(field.required && sorted.length === 1);
  const sentReason = reason?.trim() || undefined;

  /** The field's own message where the API has one (`error.fields.images`), else the general one. */
  const describe = (error: unknown) => (isApiError(error) && error.fields[field.name]?.[0]) || errorMessage(error);

  const run = (next: FilesChange, mediaId: number | null = null) => {
    setProblems([]);
    setWorking(mediaId);
    change.mutate(
      { id: recordId, field: field.name, change: next, reason: sentReason },
      {
        onSuccess: onChange,
        onError: (error) => setProblems([describe(error)]),
        onSettled: () => setWorking(null),
      },
    );
  };

  /** One request per file, in the order picked: each shows its own progress and its own error. */
  const add = async (picked: File[]) => {
    const { accepted, problems: found } = checkFiles(picked, room);
    const queue = accepted.map((file) => ({ key: crypto.randomUUID(), file, progress: 0 }));
    setProblems(found);
    setUploads(queue);
    for (const entry of queue) {
      // The form was closed: what is not sent yet stays unsent.
      if (!alive.current) return;
      try {
        const files = await change.mutateAsync({
          id: recordId,
          field: field.name,
          reason: sentReason,
          change: {
            kind: "upload",
            file: entry.file,
            onProgress: (progress) =>
              setUploads((current) => current.map((upload) => (upload.key === entry.key ? { ...upload, progress } : upload))),
          },
        });
        onChange(files);
        setUploads((current) => current.filter((upload) => upload.key !== entry.key));
      } catch (error) {
        setProblems((current) => [...current, t("fileFailed", { name: entry.file.name, message: describe(error) })]);
        setUploads((current) => current.filter((upload) => upload.key !== entry.key));
        // Anything but a refused file (no permission, record deleted, no connection) stops the rest too.
        if (!(isApiError(error) && error.code === "validation_failed")) break;
      }
    }
    setUploads([]);
  };

  const replace = (mediaId: number, picked: File[]) => {
    const { accepted, problems: found } = checkFiles(picked.slice(0, 1), 1);
    if (accepted[0]) run({ kind: "replace", mediaId, file: accepted[0] }, mediaId);
    else setProblems(found);
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= sorted.length || from === to) return;
    const ids = sorted.map((item) => item.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    run({ kind: "order", ids });
  };

  const dropFiles = (event: DragEvent) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    if (locked) return;
    const dropped = [...event.dataTransfer.files];
    // A single-file field that has its file: the dropped one takes its place.
    if (single && sorted[0]) replace(sorted[0].id, dropped);
    else void add(dropped);
  };

  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className="flex flex-col gap-2"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={dropFiles}
    >
      <ul className="flex flex-wrap gap-2">
        {sorted.map((item, index) => (
          <li
            key={item.id}
            draggable={canSort && !locked}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move";
              setDragged(index);
            }}
            onDragEnd={() => setDragged(null)}
            onDragOver={(event) => {
              if (dragged !== null) event.preventDefault();
            }}
            onDrop={(event) => {
              if (dragged === null) return;
              event.preventDefault();
              event.stopPropagation();
              move(dragged, index);
              setDragged(null);
            }}
            className={cn("flex w-24 flex-col gap-0.5", canSort && !locked && "cursor-grab", dragged === index && "opacity-40")}
          >
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              draggable={false}
              title={item.file_name}
              aria-label={tMedia("open", { name: item.file_name })}
              className={cn(tileClass, "outline-none focus-visible:ring-2 focus-visible:ring-ring")}
            >
              {item.is_image ? (
                // Served from the API host's storage, which the image optimiser is not set up for.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.thumb_url} alt="" loading="lazy" draggable={false} className="size-full object-cover" />
              ) : (
                <FileIcon aria-hidden className="size-6 text-muted-foreground" />
              )}
              {item.main ? (
                <span className="absolute inset-x-0 bottom-0 bg-foreground/80 py-0.5 text-center font-mono text-[0.625rem] tracking-wider text-background uppercase">
                  {tMedia("main")}
                </span>
              ) : null}
              {working === item.id ? (
                <span className="absolute inset-0 flex items-center justify-center bg-background/70">
                  <LoaderCircleIcon aria-hidden className="size-5 animate-spin" />
                </span>
              ) : null}
            </a>
            <div className="flex items-center justify-between">
              {canSort ? (
                <>
                  <button
                    type="button"
                    className={iconButton}
                    disabled={locked || index === 0}
                    aria-label={t("moveEarlier", { name: item.file_name })}
                    title={t("moveEarlier", { name: item.file_name })}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowLeftIcon />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    disabled={locked || index === sorted.length - 1}
                    aria-label={t("moveLater", { name: item.file_name })}
                    title={t("moveLater", { name: item.file_name })}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowRightIcon />
                  </button>
                </>
              ) : null}
              <button
                type="button"
                className={iconButton}
                disabled={locked}
                aria-label={t("replace", { name: item.file_name })}
                title={t("replace", { name: item.file_name })}
                onClick={() => {
                  replaceTarget.current = item.id;
                  replaceInput.current?.click();
                }}
              >
                <RefreshCwIcon />
              </button>
              {canRemove ? (
                <button
                  type="button"
                  className={cn(iconButton, "hover:text-destructive")}
                  disabled={locked}
                  aria-label={t("remove", { name: item.file_name })}
                  title={t("remove", { name: item.file_name })}
                  onClick={() => setRemoving(item)}
                >
                  <Trash2Icon />
                </button>
              ) : null}
            </div>
          </li>
        ))}

        {uploads.map((upload) => (
          <li key={upload.key} className="w-24">
            <UploadTile upload={upload} />
          </li>
        ))}

        {room > 0 && !(single && sorted.length > 0) ? (
          <li>
            <AddTile label={t("addTo", { label: field.label })} disabled={locked} onClick={() => addInput.current?.click()} />
          </li>
        ) : null}
      </ul>

      <FilesHint field={field} count={sorted.length} />
      <p className="text-xs text-muted-foreground">{missingReason ? t("reasonFirst") : t("savedAtOnce")}</p>
      <Problems problems={problems} />

      <input
        ref={addInput}
        type="file"
        hidden
        multiple={!single}
        accept={acceptedTypes(field.config).join(",") || undefined}
        onChange={(event) => {
          const picked = [...(event.target.files ?? [])];
          event.target.value = "";
          if (picked.length > 0) void add(picked);
        }}
      />
      <input
        ref={replaceInput}
        type="file"
        hidden
        accept={acceptedTypes(field.config).join(",") || undefined}
        onChange={(event) => {
          const picked = [...(event.target.files ?? [])];
          event.target.value = "";
          if (picked.length > 0 && replaceTarget.current !== null) replace(replaceTarget.current, picked);
        }}
      />

      <AlertDialog open={removing !== null} onOpenChange={(next) => !next && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("removeTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("removeDescription", { name: removing?.file_name ?? "" })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon("cancel")}</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (removing) run({ kind: "remove", mediaId: removing.id }, removing.id);
                setRemoving(null);
              }}
            >
              {t("removeConfirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

interface StagedFilesProps {
  field: Field;
  files: File[];
  labelledBy: string;
  disabled?: boolean;
  onChange: (files: File[]) => void;
}

/**
 * Files picked for an `images` field of a record that does not exist yet. The files
 * endpoints need the record, so the form sends these right after it created the record.
 */
export function StagedFiles({ field, files, labelledBy, disabled = false, onChange }: StagedFilesProps) {
  const t = useTranslations("resources.files");
  const checkFiles = useFileCheck(field);
  const input = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);

  const max = field.config.max_count ?? null;
  const single = max === 1;
  const room = max === null ? Number.POSITIVE_INFINITY : Math.max(0, max - files.length);

  const add = (picked: File[]) => {
    // A single-file field: a file dropped on it takes the place of the one picked before.
    const { accepted, problems: found } = checkFiles(single ? picked.slice(0, 1) : picked, single ? 1 : room);
    setProblems(found);
    if (accepted.length > 0) onChange(single ? accepted : [...files, ...accepted]);
  };

  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className="flex flex-col gap-2"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        if (!disabled) add([...event.dataTransfer.files]);
      }}
    >
      <ul className="flex flex-wrap gap-2">
        {files.map((file, index) => (
          <li key={`${file.name}-${file.lastModified}-${index}`} className="relative w-24">
            <div className={tileClass} title={file.name}>
              <FilePreview file={file} />
            </div>
            <button
              type="button"
              className={cn(iconButton, "absolute top-1 right-1 bg-background/90 text-foreground shadow-sm")}
              disabled={disabled}
              aria-label={t("remove", { name: file.name })}
              title={t("remove", { name: file.name })}
              onClick={() => onChange(files.filter((_, other) => other !== index))}
            >
              <XIcon />
            </button>
          </li>
        ))}
        {room > 0 ? (
          <li>
            <AddTile label={t("addTo", { label: field.label })} disabled={disabled} onClick={() => input.current?.click()} />
          </li>
        ) : null}
      </ul>

      <FilesHint field={field} count={files.length} />
      <p className="text-xs text-muted-foreground">{t("sentAfterCreate")}</p>
      <Problems problems={problems} />

      <input
        ref={input}
        type="file"
        hidden
        multiple={!single}
        accept={acceptedTypes(field.config).join(",") || undefined}
        onChange={(event) => {
          const picked = [...(event.target.files ?? [])];
          event.target.value = "";
          if (picked.length > 0) add(picked);
        }}
      />
    </div>
  );
}

/**
 * Sorts picked files into those the field takes and the reasons for the others: wrong
 * type, too large, or no room left. The API checks again and has the last word.
 */
function useFileCheck(field: Field) {
  const t = useTranslations("resources.files");
  const format = useFormat();

  return (picked: File[], room: number): { accepted: File[]; problems: string[] } => {
    const problems: string[] = [];
    const fitting = picked.filter((file) => {
      const problem = fileProblem(field.config, file);
      if (problem === "type") problems.push(t("wrongType", { name: file.name }));
      if (problem === "size") {
        problems.push(t("tooLarge", { name: file.name, size: format.fileSize((field.config.max_size ?? 0) * 1024) }));
      }
      return problem === null;
    });
    if (fitting.length > room && field.config.max_count != null) {
      problems.push(t("tooMany", { max: field.config.max_count }));
    }
    return { accepted: fitting.slice(0, room), problems };
  };
}

function AddTile({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  const t = useTranslations("resources.files");

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        tileClass,
        "flex-col gap-1 border-dashed bg-card text-xs text-muted-foreground outline-none hover:border-foreground/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
      )}
    >
      <PlusIcon aria-hidden className="size-4" />
      {t("add")}
    </button>
  );
}

/** A file on its way to the API: its picture, dimmed, with the progress on top. */
function UploadTile({ upload }: { upload: Upload }) {
  const t = useTranslations("resources.files");
  const format = useFormat();
  const percent = Math.round(upload.progress * 100);

  return (
    <div
      className={tileClass}
      title={upload.file.name}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={t("uploading", { name: upload.file.name })}
    >
      <FilePreview file={upload.file} className="opacity-40" />
      <span className="absolute inset-x-2 bottom-2 flex flex-col gap-1">
        <span className="text-center font-mono text-[0.625rem] tabular-nums">{format.percent(percent)}</span>
        <span className="h-1 overflow-hidden rounded-full bg-border">
          <span className="block h-full bg-foreground transition-[width]" style={{ width: `${percent}%` }} />
        </span>
      </span>
    </div>
  );
}

/** A picture straight from the admin's disk. What the browser cannot show (HEIC) is a file icon. */
function FilePreview({ file, className }: { file: File; className?: string }) {
  const [failed, setFailed] = useState(false);
  const show = useCallback(
    (node: HTMLImageElement | null) => {
      if (!node) return;
      const url = URL.createObjectURL(file);
      node.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );

  if (failed || !file.type.startsWith("image/")) {
    return <FileIcon aria-hidden className={cn("size-6 text-muted-foreground", className)} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={show} alt="" onError={() => setFailed(true)} className={cn("size-full object-cover", className)} />;
}

/** What the field takes, from its contract config: formats, largest file, how many. */
function FilesHint({ field, count }: { field: Field; count: number }) {
  const t = useTranslations("resources.files");
  const format = useFormat();
  const formats = acceptedFormats(field.config);
  const { max_size: maxSize, max_count: maxCount } = field.config;
  const parts: ReactNode[] = [];
  if (formats.length > 0) parts.push(t("formats", { formats: formats.join(", ") }));
  if (maxSize) parts.push(t("maxSize", { size: format.fileSize(maxSize * 1024) }));
  if (maxCount != null && maxCount > 1) parts.push(t("count", { count, max: maxCount }));
  if (parts.length === 0) return null;

  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
      {parts.map((part, index) => (
        <li key={index}>{part}</li>
      ))}
    </ul>
  );
}

function Problems({ problems }: { problems: string[] }) {
  if (problems.length === 0) return null;

  return (
    <ul role="alert" className="flex flex-col gap-0.5 text-xs text-destructive">
      {problems.map((problem, index) => (
        <li key={index}>{problem}</li>
      ))}
    </ul>
  );
}
