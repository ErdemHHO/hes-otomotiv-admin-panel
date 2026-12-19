import { useMemo } from "react";

import * as api from "../api/index.js";
import * as mpApi from "../api/marketplace";
import { useApi } from "./useApi";

const EMPTY = {};

/** Liste sayfaları için: kayıt başına ürün/araç sayısı (+ istenirse pazaryeri eşleşmeleri) */
export function useUsage({ mappingType } = {}) {
  const usage = useApi(api.kullanimSayilariGetir);
  const mappings = useApi(() => (mappingType ? mpApi.getMappings({ type: mappingType }) : Promise.resolve({ data: { mappings: [] } })), [mappingType]);

  const mapped = useMemo(() => {
    const out = {};
    (mappings.data?.mappings || []).forEach((m) => {
      const id = String(m.localId);
      out[id] = out[id] || {};
      out[id][m.marketplace] = (out[id][m.marketplace] || 0) + 1;
    });
    return out;
  }, [mappings.data]);

  return {
    counts: usage.data || EMPTY,
    mapped,
    loading: usage.loading || mappings.loading,
    reload: () => { usage.reload(); mappings.reload(); },
  };
}
