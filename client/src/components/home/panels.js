import React, { useState } from "react";
import { Link } from "react-router-dom";

import { LISTING_STATUS_COLORS, PALETTE } from "../../utils/palette";
import { LISTING_STATUS_META, MARKETPLACE_META } from "../../constants/marketplace";
import { nf, percent, tl } from "../../utils/format";

/* ---------- Stok değeri (üst alan) ---------- */
export const StockValueHero = React.memo(function StockValueHero({ totals, thinMarginCount }) {
  const margin = totals.sales > 0 ? totals.profit / totals.sales : 0;
  const costShare = totals.sales > 0 ? Math.min(totals.cost / totals.sales, 1) : 0;

  return (
    <section className="panel hero">
      <div className="hero-top">
        <div>
          <h3 className="hero-label">Depodaki stokun satış değeri <small>(DROP ürünler hariç)</small></h3>
          <div className="hero-figure">{tl.format(totals.sales)}</div>
        </div>
        <p className="hero-note">
          Maliyet {tl.format(totals.cost)}. Hepsi satılırsa brüt kâr{" "}
          <strong>{tl.format(totals.profit)}</strong> ({percent(margin)}).
        </p>
      </div>

      <div className="splitbar" role="img" aria-label={`Satış değerinin ${percent(costShare)}'i maliyet, ${percent(1 - costShare)}'i kâr`}>
        <div style={{ flexBasis: `${costShare * 100}%`, background: PALETTE.navy }}>
          <span>Maliyet {percent(costShare)}</span>
        </div>
        <div style={{ flexBasis: `${(1 - costShare) * 100}%`, background: PALETTE.blue }}>
          <span>Kâr {percent(1 - costShare)}</span>
        </div>
      </div>

      <dl className="facts">
        <div><dt>Depodaki ürün çeşidi</dt><dd>{nf.format(totals.types)}</dd></div>
        <div><dt>Toplam stok adedi</dt><dd>{nf.format(totals.units)}</dd></div>
        <div><dt>Aktif / pasif</dt><dd>{nf.format(totals.active)} / {nf.format(totals.passive)}</dd></div>
        <div><dt>Marjı %10'un altında</dt><dd className={thinMarginCount ? "text-red" : ""}>{nf.format(thinMarginCount)}</dd></div>
      </dl>
    </section>
  );
});

/* ---------- DROP ürünler (tedarikçiden, depoda yok) ---------- */
export const DropSummary = React.memo(function DropSummary({ drop, depotTypes }) {
  const share = drop.types / (drop.types + depotTypes);

  return (
    <section className="panel hero hero-drop">
      <div className="hero-top">
        <div>
          <h3 className="hero-label">DROP ürünler</h3>
          <div className="hero-figure">{nf.format(drop.types)} çeşit</div>
        </div>
        <p className="hero-note">
          Depoda bulunmayan tedarikçi ürünleri. Stok adedi ve stok değeri hesaplarına katılmaz.{" "}
          <Link to="/urunler?stok=drop">DROP ürünleri listele</Link>
        </p>
      </div>

      <div className="splitbar" role="img" aria-label={`Ürün çeşitlerinin ${percent(share)}'i DROP, ${percent(1 - share)}'i depoda`}>
        <div style={{ flexBasis: `${share * 100}%`, flexShrink: 0, minWidth: 88, background: PALETTE.blue }}><span>DROP {percent(share)}</span></div>
        <div style={{ flexBasis: `${(1 - share) * 100}%`, background: PALETTE.navy }}><span>Depo {percent(1 - share)}</span></div>
      </div>

      <dl className="facts">
        <div><dt>Aktif / pasif</dt><dd>{nf.format(drop.active)} / {nf.format(drop.passive)}</dd></div>
        <div><dt>Ortalama maliyet</dt><dd>{tl.format(drop.avgCost)}</dd></div>
        <div><dt>Ortalama satış fiyatı</dt><dd>{tl.format(drop.avgPrice)}</dd></div>
        <div><dt>Brüt marj</dt><dd>{percent(drop.margin)}</dd></div>
      </dl>
    </section>
  );
});

/* ---------- Pazaryeri kapsamı ---------- */
const STATUS_ORDER = ["active", "pending_approval", "submitting", "passive", "draft", "failed", "rejected"];

export const MarketplaceCoverage = React.memo(function MarketplaceCoverage({ summary, config, activeProducts }) {
  return (
    <section className="panel chart-panel">
      <header className="panel-head">
        <div>
          <h3>Pazaryeri kapsamı</h3>
          <p>Aktif ürünlerin ne kadarı hangi pazaryerinde, hangi durumda.</p>
        </div>
        <Link to="/pazaryerleri" className="btn btn-sm btn-outline-secondary">Eşleştirmeler</Link>
      </header>
      <div className="panel-body mp-list">
        {Object.values(MARKETPLACE_META).map((mp) => {
          const info = summary.byMarketplace?.[mp.key] || { total: 0, byStatus: {} };
          const connected = config?.marketplaces?.[mp.key]?.configured;
          const denominator = Math.max(activeProducts, info.total, 1);
          return (
            <div key={mp.key} className="mp-row">
              <div className="mp-row-head">
                <strong>{mp.label}</strong>
                <span className={`tag ${connected ? "tag-green" : "tag-amber"}`}>
                  {config ? (connected ? "Bağlı" : "API bilgisi eksik") : "…"}
                </span>
                <span className="mp-count">{nf.format(info.total)} / {nf.format(activeProducts)} ürün</span>
              </div>
              <div className="stackbar" role="img" aria-label={`${mp.label}: ${info.total} kayıt`}>
                {STATUS_ORDER.filter((st) => info.byStatus[st]).map((st) => (
                  <div key={st} title={`${LISTING_STATUS_META[st].label}: ${info.byStatus[st]}`}
                    style={{ flexBasis: `${(info.byStatus[st] / denominator) * 100}%`, background: LISTING_STATUS_COLORS[st] }} />
                ))}
              </div>
              {info.avgPrice !== null && info.avgPrice !== undefined && (
                <p className="mp-price">
                  Ortalama {mp.label} fiyatı <strong>{tl.format(info.avgPrice)}</strong>
                  {info.avgSitePrice ? <> · sitede <strong>{tl.format(info.avgSitePrice)}</strong> ({info.avgPrice >= info.avgSitePrice ? "+" : ""}{percent((info.avgPrice - info.avgSitePrice) / info.avgSitePrice)})</> : null}
                </p>
              )}
              <ul className="mini-legend">
                {STATUS_ORDER.filter((st) => info.byStatus[st]).map((st) => (
                  <li key={st}><i style={{ background: LISTING_STATUS_COLORS[st] }} />{LISTING_STATUS_META[st].label} <b>{nf.format(info.byStatus[st])}</b></li>
                ))}
                {info.total === 0 && <li className="muted">Henüz gönderilmiş ürün yok.</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
});

/* ---------- Dikkat gerektirenler ---------- */
// Satıra tıklayınca doğrudan ürün düzenleme sayfası açılır (pazaryeri hatasında ilgili çekmece ile)
const productLink = (slug, marketplace) => (slug ? `/urunler/${slug}${marketplace ? `?pazaryeri=${marketplace}` : ""}` : "/urunler");

export const AttentionPanel = React.memo(function AttentionPanel({ lowStock, lowStockLimit, thinMargin, failures }) {
  const tabs = [
    { key: "stock", label: "Az stok", count: lowStock.length },
    { key: "margin", label: "Düşük marj", count: thinMargin.count },
    { key: "errors", label: "Pazaryeri hataları", count: failures.length },
  ];
  const [tab, setTab] = useState("stock");

  return (
    <section className="panel chart-panel">
      <header className="panel-head">
        <div>
          <h3>Dikkat gerektirenler</h3>
          <p>Önce bunlara bakın.</p>
        </div>
        <div className="seg" role="tablist" aria-label="Dikkat listeleri">
          {tabs.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? "on" : ""} onClick={() => setTab(t.key)}>
              {t.label}{t.count > 0 && <span className="seg-count">{t.count}</span>}
            </button>
          ))}
        </div>
      </header>

      <ul className="attn-list" role="tabpanel">
        {tab === "stock" && lowStock.map((p) => (
          <li key={p.id}>
            <Link to={productLink(p.slug)} className="attn-row">
              <div><strong>{p.title}</strong><small>{p.stockCode}</small></div>
              <span className={`tag ${p.stock < 0 ? "tag-red" : "tag-amber"}`}>{p.stock < 0 ? `Eksi: ${p.stock}` : `${p.stock} adet`}</span>
            </Link>
          </li>
        ))}
        {tab === "margin" && thinMargin.items.map((p) => (
          <li key={p.id}>
            <Link to={productLink(p.slug)} className="attn-row">
              <div><strong>{p.title}</strong><small>Maliyet {tl.format(p.cost)} → satış {tl.format(p.price)}</small></div>
              <span className={`tag ${p.margin < 0 ? "tag-red" : "tag-amber"}`}>{percent(p.margin)}</span>
            </Link>
          </li>
        ))}
        {tab === "errors" && failures.map((r) => (
          <li key={`${r.productId}-${r.marketplace}`}>
            <Link to={productLink(r.slug, r.marketplace)} className="attn-row">
              <div><strong>{r.title || r.productId}</strong><small>{r.error || "Hata ayrıntısı yok"}</small></div>
              <span className="tag tag-red">{MARKETPLACE_META[r.marketplace]?.label}</span>
            </Link>
          </li>
        ))}
        {((tab === "stock" && !lowStock.length) || (tab === "margin" && !thinMargin.items.length) || (tab === "errors" && !failures.length)) && (
          <li className="muted empty">Bu listede kayıt yok.</li>
        )}
      </ul>
      {tab === "stock" && lowStock.length > 0 && (
        <footer className="panel-foot">Aktif olup stoğu {lowStockLimit} ve altında olan ürünler, en düşük stoktan başlayarak.</footer>
      )}
      {tab === "margin" && thinMargin.count > thinMargin.items.length && (
        <footer className="panel-foot">Toplam {nf.format(thinMargin.count)} üründen en düşük marjlı {thinMargin.items.length} tanesi gösteriliyor.</footer>
      )}
    </section>
  );
});
