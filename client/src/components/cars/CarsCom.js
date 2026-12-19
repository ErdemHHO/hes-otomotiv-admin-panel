import React, { useCallback, useMemo } from "react";

import * as api from "../../api/index.js";
import { useApi } from "../../hooks/useApi";
import { useUsage } from "../../hooks/useUsage";
import CrudPage from "../crud/CrudPage";
import Thumb from "../crud/Thumb";
import { CountTag } from "../crud/UsageCells";
import FormCom from "./FormCom";
import UpFormCom from "./UpFormCom";

function CarsCom() {
  const cars = useApi(api.arabalariGetir);
  const series = useApi(api.serileriGetir);
  const usage = useUsage();
  const remove = useCallback((row) => api.arabaSil(row.slug), []);
  const reload = useCallback(() => { cars.reload(); usage.reload(); }, [cars.reload, usage.reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const seriesNames = useMemo(() => new Map((series.data?.series || []).map((s) => [s._id, s.name])), [series.data]);

  const columns = useMemo(
    () => [
      { key: "image", header: "", className: "col-thumb", render: (c) => <Thumb src={c.image_urls?.[0]} alt={c.name} /> },
      { key: "name", header: "Model", sortValue: (c) => c.name, render: (c) => <strong>{c.name}</strong> },
      { key: "series", header: "Seri", sortValue: (c) => seriesNames.get(c.series_id) || "", render: (c) => seriesNames.get(c.series_id) || "—" },
      {
        key: "products", header: "Uyumlu ürün", className: "num", sortValue: (c) => usage.counts.cars?.[c._id] || 0,
        render: (c) => <CountTag n={usage.loading ? undefined : usage.counts.cars?.[c._id] || 0} unit="ürün" zeroHint="Bu modele uyumlu ürün tanımlanmamış" />,
      },
    ],
    [seriesNames, usage.counts, usage.loading]
  );

  const filters = useMemo(
    () => [{
      key: "series", label: "Seriye göre filtrele", allLabel: "Tüm seriler",
      options: (series.data?.series || []).map((s) => ({ value: s._id, label: s.name })),
      test: (row, value) => row.series_id === value,
    }],
    [series.data]
  );

  const searchText = useCallback((c) => `${c.name} ${seriesNames.get(c.series_id) || ""}`, [seriesNames]);

  return (
    <CrudPage
      title="Arabalar"
      description="Ürünlerin uyumlu olduğu araç modelleri."
      singular="Araba"
      rows={cars.data?.cars}
      loading={cars.loading}
      error={cars.error}
      onReload={reload}
      columns={columns}
      filters={filters}
      searchText={searchText}
      onDelete={remove}
      renderAdd={(close) => <FormCom handlePageChange={close} />}
      renderEdit={(row, close) => <UpFormCom carSlug={row.slug} handlePageChange={close} />}
    />
  );
}

export default CarsCom;
