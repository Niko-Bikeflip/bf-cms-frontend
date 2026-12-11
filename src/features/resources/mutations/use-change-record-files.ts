import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { RecordId } from "@/lib/api/types";

import { orderRecordFiles, removeRecordFile, replaceRecordFile, uploadRecordFile } from "../api/resources.api";
import { withFiles } from "../lib/files";
import { resourceKeys } from "../queries/keys";
import type { FilesChange, RecordDetail } from "../types";
import { useInvalidateRecord } from "./use-invalidate-record";

interface ChangeFilesInput {
  id: RecordId;
  /** Name of the `images` field. */
  field: string;
  change: FilesChange;
  /** `_reason`, where the resource asks for one on every write. */
  reason?: string;
}

/**
 * One change to the files of a record's `images` field: add, replace, reorder or remove
 * (`field-types.md`, Writing images). Files are never part of the record save.
 *
 * The answer carries the record's new version, which goes into the cached record at once:
 * the next save sends it in `If-Match`, so a file change does not make that save stale.
 */
export function useChangeRecordFiles(resource: string) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateRecord(resource);

  return useMutation({
    mutationFn: ({ id, field, change, reason }: ChangeFilesInput) => {
      switch (change.kind) {
        case "upload":
          return uploadRecordFile(resource, id, field, change.file, reason, change.onProgress);
        case "replace":
          return replaceRecordFile(resource, id, field, change.mediaId, change.file, reason, change.onProgress);
        case "order":
          return orderRecordFiles(resource, id, field, change.ids, reason);
        case "remove":
          return removeRecordFile(resource, id, field, change.mediaId, reason);
      }
    },
    onSuccess: (files, { id, field }) => {
      queryClient.setQueryData<RecordDetail>(
        resourceKeys.detail(resource, id),
        (record) => record && withFiles(record, field, files),
      );
      // Not awaited: the next file of a batch does not wait for the lists and the history.
      void invalidate(id);
    },
  });
}
