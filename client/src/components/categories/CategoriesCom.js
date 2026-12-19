import React, { useCallback, useMemo } from "react";

import * as api from "../../api/index.js";
import { useApi } from "../../hooks/useApi";
import { useUsage } from "../../hooks/useUsage";
import CrudPage from "../crud/CrudPage";
import { CountTag, MappingChips } from "../crud/UsageCells";
import FormCom from "./FormCom";
import UpFormCom from "./UpFormCom";

function CategoriesCom() {
  const list = useApi(api.kategorileriGetir);
  const usage = useUsage({ mappingType: "category" });
  const remove = useCallback((row) => api.kategoriSil(row.slug), []);
  const reload = useCallback(() => { list.reload(); usage.reload(); }, [list.reload, usage.reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const columns = useMemo(
    () => [
      { key: "name", header: "Kategori adı", sortValue: (r) => r.name, render: (r) => <strong>{r.name}</strong> },
      { key: "count", header: "Ürün sayısı", className: "num", sortValue: (r) => usage.counts.categories?.[r._id] || 0, render: (r) => <CountTag n={usage.loading ? undefined : usage.counts.categories?.[r._id] || 0} unit="ürün" zeroHint="Bu kategoride ürün yok" /> },
      { key: "mp", header: "Pazaryeri eşleşmesi", render: (r) => <MappingChips mapped={usage.mapped[r._id]} /> },
    ],
    [usage.counts, usage.mapped, usage.loading] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const deleteNote = useCallback(
    (r) => (usage.counts.categories?.[r._id] ? `Bu kategoride {n} ürün var. Silerseniz ürünler kategorisiz kalır.`.replace("{n}", usage.counts.categories[r._id]) : null),
    [usage.counts]
  );

  return (
    <CrudPage
      title="Kategoriler"
      description="Ürünlerin ait olduğu ana gruplar. Pazaryerine göndermeden önce her kategoriyi eşleştirin."
      singular="Kategori"
      rows={list.data?.categories}
      loading={list.loading}
      error={list.error}
      onReload={reload}
      columns={columns}
      deleteNote={deleteNote}
      onDelete={remove}
      renderAdd={(close) => <FormCom handlePageChange={close} />}
      renderEdit={(row, close) => <UpFormCom categorySlug={row.slug} handlePageChange={close} />}
    />
  );
}

export default CategoriesCom;
