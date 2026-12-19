import React, { useCallback, useMemo } from "react";

import * as api from "../../api/index.js";
import { useApi } from "../../hooks/useApi";
import { useUsage } from "../../hooks/useUsage";
import CrudPage from "../crud/CrudPage";
import Thumb from "../crud/Thumb";
import { CountTag } from "../crud/UsageCells";
import FormCom from "./FormCom";
import UpFormCom from "./UpFormCom";

function SeriesCom() {
  const list = useApi(api.serileriGetir);
  const usage = useUsage();
  const remove = useCallback((row) => api.seriSil(row.slug), []);
  const reload = useCallback(() => { list.reload(); usage.reload(); }, [list.reload, usage.reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const columns = useMemo(
    () => [
      { key: "image", header: "", className: "col-thumb", render: (s) => <Thumb src={s.image_urls?.[0]} alt={s.name} /> },
      { key: "name", header: "Seri adı", sortValue: (s) => s.name, render: (s) => <strong>{s.name}</strong> },
      {
        key: "cars", header: "Araç sayısı", className: "num", sortValue: (s) => usage.counts.series?.[s._id] || 0,
        render: (s) => <CountTag n={usage.loading ? undefined : usage.counts.series?.[s._id] || 0} unit="model" zeroHint="Bu seriye model eklenmemiş" />,
      },
    ],
    [usage.counts, usage.loading]
  );

  const deleteNote = useCallback(
    (s) => (usage.counts.series?.[s._id] ? `Bu seride ${usage.counts.series[s._id]} araç modeli var. Silmeden önce modelleri başka seriye taşıyın.` : null),
    [usage.counts]
  );

  return (
    <CrudPage
      title="Seriler"
      description="Araç model serileri (ör. 3 Serisi, 5 Serisi). Modeller bu serilerin altında gruplanır."
      singular="Seri"
      rows={list.data?.series}
      loading={list.loading}
      error={list.error}
      onReload={reload}
      columns={columns}
      deleteNote={deleteNote}
      onDelete={remove}
      renderAdd={(close) => <FormCom handlePageChange={close} />}
      renderEdit={(row, close) => <UpFormCom seriSlug={row.slug} handlePageChange={close} />}
    />
  );
}

export default SeriesCom;
