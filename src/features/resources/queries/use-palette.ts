import { useQuery } from "@tanstack/react-query";

import { fetchPalette } from "../api/resources.api";
import { resourceKeys } from "./keys";

/**
 * The colour tokens of enum options (`appearance.color`), by name. They only change with a
 * deploy, so one answer serves the whole visit.
 */
export function usePalette(enabled = true) {
  return useQuery({
    queryKey: resourceKeys.palette,
    queryFn: fetchPalette,
    enabled,
    staleTime: Infinity,
  });
}
