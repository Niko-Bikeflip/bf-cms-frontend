import type { FieldConfig, FieldFiles, RecordDetail } from "../types";

/** The MIME types a file field accepts; empty when the contract names none. */
export function acceptedTypes(config: FieldConfig): string[] {
  const { accept } = config;
  if (!accept) return [];
  return (Array.isArray(accept) ? accept : accept.split(","))
    .map((type) => type.trim().toLowerCase())
    .filter(Boolean);
}

/** Short names of the accepted types for a hint: `image/svg+xml` is `SVG`, `image/x-ms-bmp` is `BMP`. */
export function acceptedFormats(config: FieldConfig): string[] {
  const names = acceptedTypes(config).map((type) =>
    (type.split("/")[1] ?? type)
      .replace(/^x-(ms-)?/, "")
      .split("+")[0]
      .toUpperCase(),
  );
  return [...new Set(names)];
}

export type FileProblem = "type" | "size";

/** Why the field would refuse a file, checked before sending it. The API checks again. */
export function fileProblem(config: FieldConfig, file: File): FileProblem | null {
  const types = acceptedTypes(config);
  // Browsers give no type for some files (HEIC on Windows); the API decides then.
  if (file.type && types.length > 0 && !types.includes(file.type.toLowerCase())) return "type";
  if (config.max_size && file.size > config.max_size * 1024) return "size";
  return null;
}

/** The record with the answer of a files endpoint: the field's files and the new version. */
export function withFiles(record: RecordDetail, field: string, files: FieldFiles): RecordDetail {
  return {
    data: { ...record.data, [field]: files.data },
    meta: { ...record.meta, version: files.meta.version },
  };
}
