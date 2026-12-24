import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { FiRefreshCw } from "react-icons/fi";
import { getMarketplaceOrders, refreshMarketplaceOrders } from "../../api/marketplace";
import { MARKETPLACE_META, ORDER_RANGES, ORDER_STATUS_META, extractApiError } from "../../constants/marketplace";
import { ORDERS_CHANGED_EVENT } from "../../hooks/useNewOrderCount";
import { useApi } from "../../hooks/useApi";
import { dateTime, nf, tl } from "../../utils/format";
import PageHeader from "../ui/PageHeader";
import Notice from "../ui/Notice";

const RELOAD_MS = 60 * 1000;
const NOT_A_SALE = ["cancelled", "returned"];

function MarketplaceOrders() {
  const [range, setRange] = useState("last7");
  const [marketplace, setMarketplace] = useState("");
  const [status, setStatus] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const { data, error, loading, reload } = useApi(() => getMarketplaceOrders(range), [range]);

  useEffect(() => {
    const timer = setInterval(reload, RELOAD_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshMarketplaceOrders();
      reload();
      window.dispatchEvent(new Event(ORDERS_CHANGED_EVENT));
    } catch (err) {
      toast.error(extractApiError(err, "Siparişler alınamadı."));
    } finally {
      setRefreshing(false);
    }
  };

  const inMarketplace = useMemo(
    () => (data?.orders || []).filter((o) => !marketplace || o.marketplace === marketplace),
    [data, marketplace]
  );
  const counts = useMemo(
    () => inMarketplace.reduce((acc, o) => ({ ...acc, [o.status]: (acc[o.status] || 0) + 1 }), {}),
    [inMarketplace]
  );
  const rows = inMarketplace.filter((o) => !status || o.status === status);
  const sales = rows.filter((o) => !NOT_A_SALE.includes(o.status));
  const total = sales.reduce((sum, o) => sum + (o.total || 0), 0);

  const newInRange = (data?.orders || []).filter((o) => o.status === "new").length;
  const newElsewhere = (data?.newCount || 0) - newInRange;
  const syncErrors = Object.entries(data?.sync || {}).filter(([, s]) => s.error);
  const syncTimes = Object.values(data?.sync || {}).map((s) => s.syncedAt).filter(Boolean).sort();

  const showAllNew = () => {
    setRange("all");
    setMarketplace("");
    setStatus("new");
  };

  return (
    <main className="page">
      <PageHeader
        title="Pazaryeri satışları"
        description="Trendyol ve Hepsiburada siparişleriniz. Onaylama ve kargo işlemleri pazaryerinin satıcı panelinden yapılır."
      >
        <button type="button" className="btn btn-outline-secondary" disabled={refreshing} onClick={refresh}>
          <FiRefreshCw className={refreshing ? "spin" : ""} aria-hidden="true" /> Şimdi kontrol et
        </button>
      </PageHeader>

      {syncErrors.map(([mp, s]) => (
        <Notice key={mp} tone="warning" title={`${MARKETPLACE_META[mp].label} siparişleri güncellenemedi.`}>
          Liste eksik veya eski olabilir. {s.error}
        </Notice>
      ))}
      {error && <Notice tone="danger" title="Siparişler yüklenemedi.">{extractApiError(error, "Sunucuya ulaşılamadı.")}</Notice>}
      {newElsewhere > 0 && (
        <Notice tone="info" title={`Seçtiğiniz tarihlerin dışında ${newElsewhere} yeni sipariş daha var.`}>
          <button type="button" className="btn btn-link p-0" onClick={showAllNew}>Tüm yeni siparişleri göster</button>
        </Notice>
      )}

      <section className="panel">
        <div className="panel-toolbar">
          <div className="seg" role="group" aria-label="Tarih">
            {ORDER_RANGES.map((r) => (
              <button key={r.key} type="button" aria-pressed={range === r.key} className={range === r.key ? "on" : ""} onClick={() => setRange(r.key)}>{r.label}</button>
            ))}
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <select className="form-select form-select-sm w-auto" aria-label="Pazaryeri" value={marketplace} onChange={(e) => setMarketplace(e.target.value)}>
              <option value="">Tüm pazaryerleri</option>
              {Object.values(MARKETPLACE_META).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
            <select className="form-select form-select-sm w-auto" aria-label="Durum" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tüm durumlar</option>
              {Object.entries(ORDER_STATUS_META).map(([key, m]) => <option key={key} value={key}>{m.label} ({counts[key] || 0})</option>)}
            </select>
          </div>
        </div>

        {!data && loading ? <div className="skel-block" /> : rows.length === 0 ? (
          <p className="muted text-center py-5 mb-0">{error ? "Siparişler gösterilemiyor." : "Bu filtrelerle sipariş yok."}</p>
        ) : (
          <div className="table-wrap">
            <table className="table mb-0">
              <thead>
                <tr><th>Tarih</th><th>Pazaryeri</th><th>Sipariş no</th><th>Ürünler</th><th className="text-end">Tutar</th><th>Durum</th></tr>
              </thead>
              <tbody>
                {rows.map((o) => {
                  const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.unknown;
                  return (
                    <tr key={o._id}>
                      <td className="text-nowrap">{dateTime(o.orderDate)}</td>
                      <td>
                        {MARKETPLACE_META[o.marketplace].label}
                        {o.env === "stage" && <span className="tag tag-gray ms-2">Test</span>}
                      </td>
                      <td className="mono">{o.orderNumber}</td>
                      <td>
                        {o.items.map((i, idx) => (
                          <div key={`${i.sku}-${idx}`}>{i.quantity} × {i.name} <span className="muted small mono">{i.sku}</span></div>
                        ))}
                      </td>
                      <td className="text-end text-nowrap">{o.total == null ? "" : tl.format(o.total)}</td>
                      <td><span className={`tag ${meta.tag}`} title={o.rawStatus}>{meta.label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="panel-foot">
          {nf.format(sales.length)} satış, toplam {tl.format(total)} (iptal ve iadeler hariç).
          {data?.truncated && " Yalnızca en yeni 500 sipariş gösteriliyor."}
          {syncTimes.length > 0 && ` Son kontrol: ${dateTime(syncTimes[0])}.`}
        </div>
      </section>
    </main>
  );
}

export default MarketplaceOrders;
