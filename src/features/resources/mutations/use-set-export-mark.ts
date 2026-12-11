import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { RecordId } from "@/lib/api/types";

import { setExportMark } from "../api/resources.api";
import { resourceKeys } from "../queries/keys";
import type { RecordDetail, RecordList } from "../types";

interface SetExportMarkInput {
  id: RecordId;
  /** Name of the resource's export mark field (`collaboration.export_marks.field`). */
  field: string;
  marked: boolean;
}

/**
 * Sets or removes the admin's own mark for export on a record (`PUT` / `DELETE
 * .../export-mark`). The answer goes straight into the cached record and lists, so the
 * mark shows at once; the lists are then read again, because a list filtered on the mark
 * gains or loses the row.
 */
export function useSetExportMark(resource: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, marked }: SetExportMarkInput) => setExportMark(resource, id, marked),
    onSuccess: ({ marked }, { id, field }) => {
      queryClient.setQueryData<RecordDetail>(resourceKeys.detail(resource, id), (record) =>
        record && field in record.data ? { ...record, data: { ...record.data, [field]: marked } } : record,
      );
      queryClient.setQueriesData<RecordList>({ queryKey: resourceKeys.lists(resource) }, (list) =>
        list && {
          ...list,
          data: list.data.map((row) => (String(row.id) === String(id) && field in row ? { ...row, [field]: marked } : row)),
        },
      );
      void queryClient.invalidateQueries({ queryKey: resourceKeys.record(resource, id) });
      void queryClient.invalidateQueries({ queryKey: resourceKeys.lists(resource) });
    },
  });
}
