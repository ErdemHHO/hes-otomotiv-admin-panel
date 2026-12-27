import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Dropdown, Modal } from "react-bootstrap";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { notifyMarketplaceSync } from "../../utils/marketplaceSync";
import {
  FiChevronLeft, FiChevronRight, FiChevronsLeft, FiChevronsRight, FiEdit2, FiMoreVertical, FiPlus, FiSearch,
  FiSend, FiTrash2, FiZap, FiPercent, FiExternalLink,
} from "react-icons/fi";

import * as api from "../../api/index.js";
import * as mpApi from "../../api/marketplace.js";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { extractApiError, MARKETPLACES, MARKETPLACE_META } from "../../constants/marketplace";
import { nf, tl } from "../../utils/format";
import { isDropProduct } from "../../utils/product";
import PageHeader from "../ui/PageHeader";
import Notice from "../ui/Notice";
import ConfirmDialog from "../ui/ConfirmDialog";
import PhotoModal from "./PhotoModal";
import ProductUpdateModal from "./ProductUpdateModal";
import BuldPriceUpdateModal from "./BuldPriceUpdateModal";
import MarketplaceDrawer from "../marketplace/MarketplaceDrawer";
import MarketplaceChip from "../marketplace/MarketplaceChip";
import QuickSendDialog from "../marketplace/QuickSendDialog";

const PAGE_SIZES = [25, 50, 100];
const LOW_STOCK = 3;

const MP_FILTERS = [
  { key: "all", label: "Tüm pazaryeri durumları" },
  { key: "ty_none", label: "Trendyol'da yok" },
  { key: "hb_none", label: "Hepsiburada'da yok" },
  { key: "live", label: "Bir pazaryerinde yayında" },
  { key: "failed", label: "Hatalı gönderimler" },
];
const STOCK_FILTERS = [
  { key: "all", label: "Tüm stoklar" },
  { key: "low", label: `Az stok (≤ ${LOW_STOCK})` },
  { key: "out", label: "Stokta yok" },
  { key: "noshelf", label: "Rafı girilmemiş" },
  { key: "drop", label: "DROP ürünler" },
];
const shelfCollator = new Intl.Collator("tr", { numeric: true, sensitivity: "base" });

// Doğal sıralama (A-2, A-12'den önce); rafı girilmemiş ürünler her iki yönde de sonda kalır.
const compareShelf = (a, b, dir) => {
  const left = a.shelf?.trim() || "";
  const right = b.shelf?.trim() || "";
  if (!left || !right) return (Number(!left) - Number(!right)) * dir;
  return shelfCollator.compare(left, right);
};

const SORTS = {
  name: (a, b) => a.name.localeCompare(b.name, "tr"),
  stock: (a, b) => a.stock - b.stock,
  price: (a, b) => a.sellingPrice - b.sellingPrice,
  date: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  updated: (a, b) => new Date(a.updatedAt) - new Date(b.updatedAt),
  shelf: compareShelf,
};

const SORT_OPTIONS = [
  { key: "shelf:1", label: "Raf kodu: A-Z" },
  { key: "shelf:-1", label: "Raf kodu: Z-A" },
  { key: "date:-1", label: "Yüklenme: en yeni" },
  { key: "date:1", label: "Yüklenme: en eski" },
  { key: "updated:-1", label: "Güncelleme: en yeni" },
  { key: "updated:1", label: "Güncelleme: en eski" },
  { key: "price:1", label: "Fiyat: en düşük" },
  { key: "price:-1", label: "Fiyat: en yüksek" },
  { key: "stock:1", label: "Stok: en az" },
  { key: "stock:-1", label: "Stok: en çok" },
  { key: "name:1", label: "Ürün adı: A-Z" },
  { key: "name:-1", label: "Ürün adı: Z-A" },
];

const norm = (v) => String(v ?? "").toLocaleLowerCase("tr-TR");

function matchesMarketplace(filter, st = {}) {
  switch (filter) {
    case "ty_none": return !st.trendyol;
    case "hb_none": return !st.hepsiburada;
    case "live": return st.trendyol === "active" || st.hepsiburada === "active";
    case "failed": return ["failed", "rejected"].some((s) => st.trendyol === s || st.hepsiburada === s);
    default: return true;
  }
}

const ProductRow = React.memo(function ProductRow({
  product, brandName, statuses, prices, urls, syncErrors, selected, onSelect, onOpenMarketplace, onEdit, onQuick, onDelete, onPhoto, onQuickSend,
}) {
  const stockTone = product.stock < 0 ? "tag-red" : product.stock === 0 ? "tag-amber" : product.stock <= LOW_STOCK ? "tag-gray" : "";
  return (
    <tr className={selected ? "is-selected" : ""}>
      <td className="col-check">
        <input type="checkbox" checked={selected} onChange={() => onSelect(product._id)} aria-label={`${product.name} seç`} />
      </td>
      <td>
        <div className="prod-cell">
          <button type="button" className="prod-thumb" onClick={() => onPhoto(product.image_urls?.[0])} aria-label="Fotoğrafı büyüt">
            {product.image_urls?.[0] ? <img src={product.image_urls[0]} alt="" loading="lazy" /> : <span />}
          </button>
          <div className="prod-main">
            <a href={`https://www.hes-otomotiv.com/${product.slug}`} target="_blank" rel="noopener noreferrer" className="prod-name">
              {product.name} <FiExternalLink size={12} aria-hidden="true" />
            </a>
            <div className="prod-meta">
              <span className="mono">{product.stockCode}</span>
              <span>OEM {product.oemNumber}</span>
              {brandName && <span>{brandName}</span>}
              <span className={`shelf-tag ${product.shelf ? "" : "empty"}`} title="Mağazadaki raf konumu">
                {product.shelf ? `Raf ${product.shelf}` : "Raf yok"}
              </span>
            </div>
          </div>
        </div>
      </td>
      <td className="num"><span className={`tag ${stockTone}`}>{nf.format(product.stock)}</span></td>
      <td className="num">
        <strong>{tl.format(product.sellingPrice)}</strong>
        <small className="d-block muted">Maliyet {tl.format(product.costPrice)}</small>
      </td>
      <td>
        {product.isActive ? <span className="tag tag-green">Yayında</span> : <span className="tag tag-gray">Pasif</span>}
      </td>
      <td>
        <div className="mp-cells">
          {[MARKETPLACES.TRENDYOL, MARKETPLACES.HEPSIBURADA].map((key) => (
            <div key={key} className="mp-cell">
              <MarketplaceChip mp={key} status={statuses?.[key]} onClick={() => onOpenMarketplace(product, key)} />
              {syncErrors?.[key] ? <span className="tag tag-red" title={syncErrors[key]}>Stok/fiyat iletilemedi</span> : null}
              {prices?.[key] ? <span className="mp-cell-price" title={`${MARKETPLACE_META[key].label} satış fiyatı`}>{tl.format(prices[key])}</span> : null}
              {["draft", "failed", "rejected", null, undefined].includes(statuses?.[key]) && product.isActive && (
                <button type="button" className="mp-cell-link send" onClick={() => onQuickSend(product, key)} aria-label={`${product.name} ürününü ${MARKETPLACE_META[key].label}'a tek tuşla gönder`} title={`${MARKETPLACE_META[key].label}'a tek tuşla gönder`}>
                  <FiSend size={13} aria-hidden="true" />
                </button>
              )}
              {urls?.[key] && (
                <a className="mp-cell-link" href={urls[key]} target="_blank" rel="noopener noreferrer" aria-label={`${product.name} ürününü ${MARKETPLACE_META[key].label}'da aç`} title={`${MARKETPLACE_META[key].label}'da aç`}>
                  <FiExternalLink size={13} aria-hidden="true" />
                </a>
              )}
            </div>
          ))}
        </div>
      </td>
      <td className="text-end actions">
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onEdit(product.slug)}>
          <FiEdit2 aria-hidden="true" /> Düzenle
        </button>
        <Dropdown align="end" className="d-inline-block ms-1">
          <Dropdown.Toggle variant="outline-secondary" size="sm" className="no-caret" aria-label={`${product.name} için diğer işlemler`}>
            <FiMoreVertical aria-hidden="true" />
          </Dropdown.Toggle>
          <Dropdown.Menu>
            <Dropdown.Item onClick={() => onOpenMarketplace(product, MARKETPLACES.TRENDYOL)}><FiSend /> Pazaryerine gönder</Dropdown.Item>
            <Dropdown.Item onClick={() => onQuick(product.slug)}><FiZap /> Fiyat ve stoğu hızlı güncelle</Dropdown.Item>
            <Dropdown.Divider />
            <Dropdown.Item className="text-danger" onClick={() => onDelete(product)}><FiTrash2 /> Sil</Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown>
      </td>
    </tr>
  );
});

function ProductsCom() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isSuperAdmin } = useAuth();
  const products = useApi(api.urunleriGetir);
  const brands = useApi(api.markalariGetir);
  const statusesApi = useApi(mpApi.getAllListingStatuses);
  const categories = useApi(api.kategorileriGetir);
  const cars = useApi(api.arabalariGetir);
  const seriesApi = useApi(api.serileriGetir);

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [mpFilter, setMpFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState(() => (searchParams.get("stok") === "drop" ? "drop" : "all"));
  const [categoryFilter, setCategoryFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [seriesFilter, setSeriesFilter] = useState("");
  const [sort, setSort] = useState({ key: "shelf", dir: 1 });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [selected, setSelected] = useState(() => new Set());

  const [photo, setPhoto] = useState("");
  const [quickSlug, setQuickSlug] = useState(null);
  const [bulkPriceOpen, setBulkPriceOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [drawer, setDrawer] = useState({ product: null, marketplace: MARKETPLACES.TRENDYOL });
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const list = products.data?.products;
  const statuses = statusesApi.data?.statuses;
  const prices = statusesApi.data?.prices;
  const urls = statusesApi.data?.urls;
  const syncErrors = statusesApi.data?.syncErrors;
  const brandNames = useMemo(() => new Map((brands.data?.brands || []).map((b) => [b._id, b.name])), [brands.data]);

  // seri -> o seriye ait araç id'leri (ürün araçlarla seriye bağlanır)
  const seriesCarIds = useMemo(() => {
    const map = new Map();
    (cars.data?.cars || []).forEach((c) => {
      if (!map.has(c.series_id)) map.set(c.series_id, new Set());
      map.get(c.series_id).add(c._id);
    });
    return map;
  }, [cars.data]);

  const filtered = useMemo(() => {
    const q = norm(deferredQuery).trim();
    let rows = (list || []).filter((p) => {
      if (q && !`${norm(p.name)} ${norm(p.title)} ${norm(p.stockCode)} ${norm(p.oemNumber)} ${norm(p.shelf)}`.includes(q)) return false;
      if (stockFilter === "low" && !(p.stock > 0 && p.stock <= LOW_STOCK)) return false;
      if (stockFilter === "out" && p.stock > 0) return false;
      if (stockFilter === "noshelf" && p.shelf) return false;
      if (stockFilter === "drop" && !isDropProduct(p)) return false;
      if (categoryFilter && p.category_id !== categoryFilter) return false;
      if (brandFilter && p.brand_id !== brandFilter) return false;
      if (seriesFilter) {
        const ids = seriesCarIds.get(seriesFilter);
        if (!ids || !(p.car_id || []).some((id) => ids.has(id))) return false;
      }
      return matchesMarketplace(mpFilter, statuses?.[p._id]);
    });
    if (sort.key) rows = [...rows].sort((a, b) => SORTS[sort.key](a, b, sort.dir) * sort.dir);
    return rows;
  }, [list, deferredQuery, mpFilter, stockFilter, categoryFilter, brandFilter, seriesFilter, seriesCarIds, statuses, sort]);

  useEffect(() => setPage(0), [deferredQuery, mpFilter, stockFilter, categoryFilter, brandFilter, seriesFilter, pageSize, sort]);

  const activeFilters = [categoryFilter, brandFilter, seriesFilter, mpFilter !== "all", stockFilter !== "all"].filter(Boolean).length;
  const clearFilters = () => { setCategoryFilter(""); setBrandFilter(""); setSeriesFilter(""); setMpFilter("all"); setStockFilter("all"); };

  const pageCount = Math.max(Math.ceil(filtered.length / pageSize), 1);
  const pageRows = useMemo(() => filtered.slice(page * pageSize, (page + 1) * pageSize), [filtered, page, pageSize]);
  const allOnPage = pageRows.length > 0 && pageRows.every((p) => selected.has(p._id));

  const toggleRow = useCallback((id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);
  const togglePage = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      pageRows.forEach((p) => (allOnPage ? next.delete(p._id) : next.add(p._id)));
      return next;
    });

  const sortBy = (key) => setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: 1 }));
  const selectSort = (value) => {
    const [key, dir] = value.split(":");
    setSort({ key: key || null, dir: Number(dir) || 1 });
  };
  const sortMark = (key) => (sort.key === key ? (sort.dir === 1 ? " ↑" : " ↓") : "");

  const openMarketplace = useCallback((product, marketplace) => setDrawer({ product, marketplace }), []);
  const edit = useCallback((slug) => navigate(`/urunler/${slug}`), [navigate]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const res = await api.urunSil(toDelete.slug);
      toast.success(res.data.message || "Ürün silindi.");
      notifyMarketplaceSync(res.data.marketplaceSync);
      setToDelete(null);
      products.reload();
    } catch (err) {
      toast.error(extractApiError(err, "Ürün silinemedi."));
    } finally {
      setDeleting(false);
    }
  };

  const [quickSend, setQuickSend] = useState({ product: null, marketplace: null });
  const openQuickSend = useCallback((product, marketplace) => setQuickSend({ product, marketplace }), []);

  const bulkPublish = async (mp) => {
    const ids = [...selected];
    setBulkBusy(true);
    try {
      const res = await mpApi.bulkPublishProducts(mp, ids);
      setBulkResult({ marketplace: mp, ...res.data });
      setSelected(new Set());
      statusesApi.reload();
    } catch (err) {
      toast.error(extractApiError(err, "Toplu gönderim başarısız."));
    } finally {
      setBulkBusy(false);
    }
  };

  const loading = products.loading && !list;

  return (
    <main className="page">
      <PageHeader title="Ürünler" description={list ? `${nf.format(list.length)} ürün kayıtlı.` : "Stoktaki ürünleri yönetin ve pazaryerlerine gönderin."}>
        {isSuperAdmin && (
          <button type="button" className="btn btn-outline-secondary" onClick={() => setBulkPriceOpen(true)}>
            <FiPercent aria-hidden="true" /> Toplu fiyat güncelle
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={() => navigate("/urunler/yeni")}>
          <FiPlus aria-hidden="true" /> Ürün ekle
        </button>
      </PageHeader>

      {products.error && <Notice tone="danger" title="Ürünler alınamadı.">Bağlantınızı kontrol edip sayfayı yenileyin.</Notice>}

      <section className="panel">
        <div className="panel-toolbar">
          <label className="search-box grow">
            <FiSearch aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Ürün adı, stok kodu, OEM veya raf numarası ara" aria-label="Ürün ara" />
          </label>
        </div>
        <div className="panel-toolbar filter-row">
          <select className="form-select form-select-sm w-auto" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Kategori filtresi">
            <option value="">Tüm kategoriler</option>
            {(categories.data?.categories || []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <select className="form-select form-select-sm w-auto" value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)} aria-label="Marka filtresi">
            <option value="">Tüm markalar</option>
            {(brands.data?.brands || []).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
          <select className="form-select form-select-sm w-auto" value={seriesFilter} onChange={(e) => setSeriesFilter(e.target.value)} aria-label="Seri filtresi">
            <option value="">Tüm seriler</option>
            {(seriesApi.data?.series || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <select className="form-select form-select-sm w-auto" value={mpFilter} onChange={(e) => setMpFilter(e.target.value)} aria-label="Pazaryeri durumu filtresi">
            {MP_FILTERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
          </select>
          <select className="form-select form-select-sm w-auto" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} aria-label="Stok filtresi">
            {STOCK_FILTERS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
          </select>
          <select className="form-select form-select-sm w-auto" value={sort.key ? `${sort.key}:${sort.dir}` : ""} onChange={(e) => selectSort(e.target.value)} aria-label="Sıralama">
            {SORT_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select>
          {activeFilters > 0 && (
            <button type="button" className="btn btn-link btn-sm" onClick={clearFilters}>Filtreleri temizle ({activeFilters})</button>
          )}
          <span className="count ms-auto">{nf.format(filtered.length)} ürün</span>
        </div>

        {selected.size > 0 && (
          <div className="selection-bar" role="region" aria-label="Seçili ürünler">
            <strong>{selected.size} ürün seçili</strong>
            <div className="d-flex gap-2 flex-wrap">
              {Object.values(MARKETPLACE_META).map((mp) => (
                <button key={mp.key} type="button" className="btn btn-sm btn-primary" disabled={bulkBusy} onClick={() => bulkPublish(mp.key)}>
                  <FiSend aria-hidden="true" /> {bulkBusy ? "Gönderiliyor…" : `${mp.label}'a gönder`}
                </button>
              ))}
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setSelected(new Set())}>Seçimi temizle</button>
            </div>
            {selected.size > 50 && <small className="text-red">Tek seferde en fazla 50 ürün gönderilebilir.</small>}
          </div>
        )}

        <div className="table-wrap">
          <table className="grid products-grid">
            <thead>
              <tr>
                <th className="col-check"><input type="checkbox" checked={allOnPage} onChange={togglePage} aria-label="Sayfadaki tüm ürünleri seç" /></th>
                <th><button type="button" className="th-btn" onClick={() => sortBy("name")}>Ürün{sortMark("name")}</button></th>
                <th className="num"><button type="button" className="th-btn" onClick={() => sortBy("stock")}>Stok{sortMark("stock")}</button></th>
                <th className="num"><button type="button" className="th-btn" onClick={() => sortBy("price")}>Satış fiyatı{sortMark("price")}</button></th>
                <th>Durum</th>
                <th>Pazaryerleri</th>
                <th className="text-end">İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 8 }, (_, i) => (
                <tr key={i} aria-hidden="true">{Array.from({ length: 7 }, (_, j) => <td key={j}><span className="skeleton" /></td>)}</tr>
              ))}
              {pageRows.map((p) => (
                <ProductRow key={p._id} product={p} brandName={brandNames.get(p.brand_id)} statuses={statuses?.[p._id]} prices={prices?.[p._id]} urls={urls?.[p._id]} syncErrors={syncErrors?.[p._id]}
                  selected={selected.has(p._id)} onSelect={toggleRow} onOpenMarketplace={openMarketplace}
                  onEdit={edit} onQuick={setQuickSlug} onDelete={setToDelete} onPhoto={setPhoto} onQuickSend={openQuickSend} />
              ))}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan={7} className="empty-cell">
                  {query || activeFilters > 0 ? "Bu filtrelerle eşleşen ürün yok. Filtreleri değiştirmeyi deneyin." : "Henüz ürün eklenmemiş."}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span>{filtered.length ? `${nf.format(page * pageSize + 1)}–${nf.format(Math.min((page + 1) * pageSize, filtered.length))} / ${nf.format(filtered.length)}` : "0 kayıt"}</span>
          <div className="d-flex align-items-center gap-2">
            <select className="form-select form-select-sm w-auto" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} aria-label="Sayfa başına kayıt">
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n} satır</option>)}
            </select>
            <button type="button" className="icon-btn sm" disabled={page === 0} onClick={() => setPage(0)} aria-label="İlk sayfa" title="İlk sayfa"><FiChevronsLeft /></button>
            <button type="button" className="icon-btn sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="Önceki sayfa"><FiChevronLeft /></button>
            <span className="muted">{page + 1} / {pageCount}</span>
            <button type="button" className="icon-btn sm" disabled={page >= pageCount - 1} onClick={() => setPage((p) => p + 1)} aria-label="Sonraki sayfa"><FiChevronRight /></button>
            <button type="button" className="icon-btn sm" disabled={page >= pageCount - 1} onClick={() => setPage(pageCount - 1)} aria-label="Son sayfa" title="Son sayfa"><FiChevronsRight /></button>
          </div>
        </div>
      </section>

      <PhotoModal show={Boolean(photo)} handleClose={() => setPhoto("")} imageUrl={photo} />
      <ProductUpdateModal show={Boolean(quickSlug)} handleClose={() => { setQuickSlug(null); products.reload(); }} productSlug={quickSlug} />
      <BuldPriceUpdateModal show={bulkPriceOpen} handleClose={() => { setBulkPriceOpen(false); products.reload(); }} />
      <QuickSendDialog
        show={Boolean(quickSend.product)}
        product={quickSend.product}
        marketplace={quickSend.marketplace}
        onClose={() => setQuickSend((q) => ({ ...q, product: null }))}
        onEdit={openMarketplace}
        onDone={statusesApi.reload}
      />
      <MarketplaceDrawer
        show={Boolean(drawer.product)}
        product={drawer.product}
        initialMarketplace={drawer.marketplace}
        onClose={() => setDrawer((d) => ({ ...d, product: null }))}
        onUpdated={statusesApi.reload}
      />

      <ConfirmDialog show={Boolean(toDelete)} title="Ürün silinsin mi?" busy={deleting} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
        <strong>{toDelete?.name}</strong> ({toDelete?.stockCode}) kalıcı olarak silinecek. Pazaryerlerinde varsa stoğu sıfırlanır ve satışa kapanır. Bu işlem geri alınamaz.
      </ConfirmDialog>

      <Modal show={Boolean(bulkResult)} onHide={() => setBulkResult(null)} size="lg" centered scrollable>
        <Modal.Header closeButton>
          <Modal.Title as="h5">{MARKETPLACE_META[bulkResult?.marketplace]?.label} gönderim sonucu</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {bulkResult && (
            <>
              <p>
                <strong>{bulkResult.total}</strong> üründen <span className="tag tag-green">{bulkResult.succeeded?.length || 0} gönderildi</span>{" "}
                <span className="tag tag-red">{bulkResult.failed?.length || 0} hatalı</span>
              </p>
              {bulkResult.failed?.length > 0 && (
                <ul className="attn-list p-0">
                  {bulkResult.failed.map((f) => {
                    const prod = list?.find((p) => p._id === f.productId);
                    return (
                      <li key={f.productId}>
                        <div>
                          <strong>{prod?.name || f.productId}</strong>
                          <small>{[f.message, ...(Array.isArray(f.details) ? f.details : [])].join(" · ")}</small>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </Modal.Body>
      </Modal>
    </main>
  );
}

export default ProductsCom;
