import React, { useMemo } from "react";
import { FiRefreshCw } from "react-icons/fi";

import { dashboardGetir } from "../../api";
import { getMarketplaceConfig } from "../../api/marketplace";
import { useApi } from "../../hooks/useApi";
import PageHeader from "../ui/PageHeader";
import Notice from "../ui/Notice";
import { AttentionPanel, DropSummary, MarketplaceCoverage, StockValueHero } from "./panels";
import { BreakdownChart, DropBreakdownChart, DropPriceTotalsChart, IntakeChart, PriceBandsChart, StockHealthChart } from "./charts";

function DashboardSkeleton() {
  return (
    <div className="dash-grid" aria-busy="true" aria-label="Yükleniyor">
      <div className="panel hero skel-block span-12" />
      <div className="panel skel-block span-7" />
      <div className="panel skel-block span-5" />
    </div>
  );
}

function HomeCom() {
  const dash = useApi(dashboardGetir);
  const config = useApi(getMarketplaceConfig);
  // Eski/uyumsuz sunucu cevabı (ör. /api/dashboard henüz yok) geçerli veri sayılmaz
  const d = dash.data?.totals ? dash.data : null;
  const failed = Boolean(dash.error) || (!dash.loading && !d);

  const failures = useMemo(
    () => (d?.marketplace?.recent || []).filter((r) => r.status === "failed" || r.status === "rejected"),
    [d]
  );

  return (
    <main className="page">
      <PageHeader title="Genel bakış" description="Stok değeri, dağılım ve pazaryeri durumu tek ekranda.">
        <button type="button" className="btn btn-outline-secondary" onClick={() => { dash.reload(); config.reload(); }} disabled={dash.loading}>
          <FiRefreshCw className={dash.loading ? "spin" : ""} aria-hidden="true" /> Yenile
        </button>
      </PageHeader>

      {failed && (
        <Notice tone="danger" title="Panel verileri alınamadı.">
          Sunucuya ulaşılamıyor, oturumunuz sona ermiş ya da sunucu güncel sürümde çalışmıyor olabilir. Sunucuyu yeniden başlatıp sayfayı yenileyin.
        </Notice>
      )}

      {dash.loading && !d && <DashboardSkeleton />}

      {d && (
        <div className="dash-grid">
          <div className="span-12">
            <StockValueHero totals={d.totals} thinMarginCount={d.thinMargin.count} />
          </div>
          <div className="span-7"><BreakdownChart byCategory={d.byCategory} byBrand={d.byBrand} /></div>
          <div className="span-5"><StockHealthChart stockHealth={d.stockHealth} /></div>
          {d.drop?.types > 0 && (
            <>
              <div className="span-12"><DropSummary drop={d.drop} depotTypes={d.totals.types} /></div>
              {d.drop.priceTotals && (
                <div className="span-12"><DropPriceTotalsChart totals={d.drop.priceTotals} types={d.drop.types} /></div>
              )}
              <div className="span-7"><DropBreakdownChart byCategory={d.drop.byCategory} byBrand={d.drop.byBrand} /></div>
              <div className="span-5">
                <PriceBandsChart priceBands={d.drop.priceBands} title="DROP fiyat aralıkları" description="DROP ürün çeşitlerinin birim satış fiyatına (₺) göre dağılımı." />
              </div>
            </>
          )}
          <div className="span-5"><PriceBandsChart priceBands={d.priceBands} /></div>
          <div className="span-7"><IntakeChart monthly={d.monthly} /></div>
          <div className="span-7">
            <AttentionPanel lowStock={d.lowStock} lowStockLimit={d.lowStockLimit} thinMargin={d.thinMargin} failures={failures} />
          </div>
          <div className="span-5">
            <MarketplaceCoverage summary={d.marketplace} config={config.data} activeProducts={d.activeProducts ?? d.totals.active} />
          </div>
        </div>
      )}
    </main>
  );
}

export default HomeCom;
