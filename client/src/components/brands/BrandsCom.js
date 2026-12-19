import React, { useCallback, useMemo } from "react";

import * as api from "../../api/index.js";
import { useApi } from "../../hooks/useApi";
import { useUsage } from "../../hooks/useUsage";
import CrudPage from "../crud/CrudPage";
import { CountTag, MappingChips } from "../crud/UsageCells";
import { DEFAULT_ORIGIN_OPTIONS } from "../../constants/marketplace";
import FormCom from "./FormCom";
import UpFormCom from "./UpFormCom";

function BrandsCom() {
  const list = useApi(api.markalariGetir);
  const usage = useUsage({ mappingType: "brand" });
  const remove = useCallback((row) => api.markaSil(row.slug), []);
  const reload = useCallback(() => { list.reload(); usage.reload(); }, [list.reload, usage.reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const columns = useMemo(
    () => [
      { key: "name", header: "Marka adı", sortValue: (r) => r.name, render: (r) => <strong>{r.name}</strong> },
      {
        key: "origin", header: "Menşei", sortValue: (r) => r.origin || "",
        render: (r) => (r.origin
          ? <span><strong>{r.origin}</strong> <span className="muted">{DEFAULT_ORIGIN_OPTIONS.find((o) => o.code === r.origin)?.name || ""}</span></span>
          : <span className="tag tag-gray" title="Menşei girilmemiş">Girilmemiş</span>),
      },
      { key: "count", header: "Ürün sayısı", className: "num", sortValue: (r) => usage.counts.brands?.[r._id] || 0, render: (r) => <CountTag n={usage.loading ? undefined : usage.counts.brands?.[r._id] || 0} unit="ürün" zeroHint="Bu markada ürün yok" /> },
      { key: "mp", header: "Pazaryeri eşleşmesi", render: (r) => <MappingChips mapped={usage.mapped[r._id]} /> },
    ],
    [usage.counts, usage.mapped, usage.loading] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const deleteNote = useCallback(
    (r) => (usage.counts.brands?.[r._id] ? `Bu markada {n} ürün var. Silerseniz ürünler markasız kalır.`.replace("{n}", usage.counts.brands[r._id]) : null),
    [usage.counts]
  );

  return (
    <CrudPage
      title="Markalar"
      description="Parça üreticileri ve tedarikçi markaları."
      singular="Marka"
      rows={list.data?.brands}
      loading={list.loading}
      error={list.error}
      onReload={reload}
      columns={columns}
      deleteNote={deleteNote}
      onDelete={remove}
      renderAdd={(close) => <FormCom handlePageChange={close} />}
      renderEdit={(row, close) => <UpFormCom brandSlug={row.slug} handlePageChange={close} />}
    />
  );
}

export default BrandsCom;
