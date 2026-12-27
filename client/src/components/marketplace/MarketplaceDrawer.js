import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Offcanvas } from "react-bootstrap";
import { toast } from "react-toastify";
import { FiCheck, FiCircle, FiRefreshCw, FiSend, FiSearch, FiAlertTriangle, FiUploadCloud, FiX, FiExternalLink } from "react-icons/fi";

import * as mpApi from "../../api/marketplace";
import {
  DEFAULT_ORIGIN_OPTIONS, extractApiError, MARKETPLACES, MARKETPLACE_META,
} from "../../constants/marketplace";
import { dateTime, tl } from "../../utils/format";
import StatusBadge from "./StatusBadge";
import CategoryAttributesEditor from "./CategoryAttributesEditor";

const EMPTY_FORM = {
  barcode: "", title: "", description: "", categoryId: "", categoryName: "", brandId: "", brandName: "", attributes: [], customImages: [],
  salePrice: "", listPrice: "", priceMultiplier: "", quantity: "", vatRate: 20, desi: 1, origin: "",
  deliveryDuration: "", warrantyMonths: 0,
};
const TITLE_MAX = { trendyol: 100, hepsiburada: 150 };
const LOCKED_STATUSES = ["submitting", "pending_approval", "active", "passive"];

const fromEffective = (e = {}) => ({
  barcode: e.barcode ?? "", title: e.title ?? "", description: e.description ?? "",
  categoryId: e.categoryId ?? "", categoryName: e.categoryName ?? "", brandId: e.brandId ?? "", brandName: e.brandName ?? "",
  attributes: Array.isArray(e.attributes) ? e.attributes : [],
  customImages: Array.isArray(e.customImages) ? e.customImages : [],
  salePrice: e.salePrice ?? "", listPrice: e.listPrice ?? "", priceMultiplier: e.priceMultiplier ?? "",
  quantity: e.quantity ?? "", vatRate: e.vatRate ?? 20, desi: e.desi ?? 1, origin: e.origin ?? "",
  deliveryDuration: e.deliveryDuration ?? "", warrantyMonths: e.warrantyMonths ?? 0,
});

const num = (v) => (v === "" || v === null || v === undefined ? undefined : Number(v));

// Yalnızca sunucudan fiyat kuralı gelmezse kullanılan yedek değerler (asıl kaynak: /api/marketplace/config → pricing)
const FALLBACK_PRICING = { minPriceMarkup: 1.4, defaultPriceMarkup: 1.55, listPriceMarkup: 1.2 };
const autoList = (sale, markup = FALLBACK_PRICING.listPriceMarkup) => Math.ceil(Number(sale) * markup / 10 - 1e-9) * 10;

function toPayload(form, mp, brandOrigin = "", listMarkup = FALLBACK_PRICING.listPriceMarkup) {
  const payload = {
    barcode: form.barcode?.trim() || undefined, title: form.title?.trim() || undefined,
    description: form.description ?? undefined, categoryId: num(form.categoryId),
    categoryName: form.categoryName || undefined,
    customImages: Array.isArray(form.customImages) ? form.customImages : [],
    attributes: Array.isArray(form.attributes) ? form.attributes : [],
    salePrice: num(form.salePrice), priceMultiplier: num(form.priceMultiplier),
    quantity: num(form.quantity), vatRate: num(form.vatRate), desi: num(form.desi),
  };
  if (mp === MARKETPLACES.TRENDYOL) {
    payload.brandId = num(form.brandId);
    // Liste fiyatı otomatik değerle aynıysa gönderme: sunucu satış fiyatının %20 fazlasını kendisi hesaplar
    const list = num(form.listPrice);
    payload.listPrice = list !== undefined && Math.abs(list - autoList(form.salePrice, listMarkup)) > 0.005 ? list : undefined;
    // Markanın menşeiyle aynıysa ürüne özel kayıt tutma; marka değişirse ürün de güncel kalsın
    const origin = form.origin ? String(form.origin).trim().toUpperCase() : "";
    payload.origin = origin && origin === brandOrigin ? "" : origin || undefined;
    payload.deliveryDuration = num(form.deliveryDuration);
  } else {
    payload.brandName = form.brandName?.trim() || undefined;
    payload.warrantyMonths = num(form.warrantyMonths);
  }
  return payload;
}

/** Gönderime hazırlık kontrol listesi */
function buildChecklist(form, mp, missingAttrs, product, minPrice, markupPct) {
  const ty = mp === MARKETPLACES.TRENDYOL;
  const filled = (v) => String(v ?? "").trim() !== "";
  const items = [
    { key: "category", label: "Kategori seçili", ok: Number(form.categoryId) > 0, target: "sec-kategori" },
    { key: "brand", label: "Marka seçili", ok: ty ? Number(form.brandId) > 0 : filled(form.brandName), target: "sec-kategori" },
    { key: "attrs", label: missingAttrs.length ? `Zorunlu özellikler (${missingAttrs.length} eksik)` : "Zorunlu özellikler tamam", ok: missingAttrs.length === 0, target: "sec-ozellik" },
    { key: "title", label: "Başlık", ok: filled(form.title), target: "sec-icerik" },
    { key: "description", label: "Açıklama", ok: filled(form.description), target: "sec-icerik" },
    { key: "photo", label: "Fotoğraf", ok: form.customImages.length > 0 || (product?.image_urls?.length || 0) > 0, target: "sec-foto" },
    { key: "barcode", label: "Barkod", ok: filled(form.barcode), target: "sec-icerik" },
    { key: "price", label: minPrice && Number(form.salePrice) > 0 && Number(form.salePrice) < minPrice ? `Satış fiyatı sitenin en az %${markupPct} üzerinde olmalı` : ty ? "Satış ve liste fiyatı" : "Satış fiyatı", ok: Number(form.salePrice) > 0 && (!minPrice || Number(form.salePrice) + 1e-9 >= minPrice) && (!ty || Number(form.listPrice) >= Number(form.salePrice)), target: "sec-fiyat" },
    { key: "stock", label: "Stok", ok: form.quantity !== "" && Number(form.quantity) >= 0, target: "sec-fiyat" },
  ];
  if (ty) items.push({ key: "origin", label: "Menşei (2 harfli ülke kodu)", ok: /^[A-Z]{2}$/.test(String(form.origin || "").trim().toUpperCase()), target: "sec-gonderim" });
  else items.push({ key: "desi", label: "Desi", ok: Number(form.desi) > 0, target: "sec-gonderim" });
  return items;
}

function DrawerSection({ id, title, hint, children }) {
  return (
    <section id={id} className="drawer-section">
      <h4>{title}</h4>
      {hint && <p className="muted small mb-2">{hint}</p>}
      {children}
    </section>
  );
}

function Labeled({ label, children, hint, invalid }) {
  return (
    <label className={`form-field ${invalid ? "invalid" : ""}`}>
      <span>{label}</span>
      {children}
      {hint && <small className={invalid ? "text-red" : "muted"}>{hint}</small>}
    </label>
  );
}

function MarketplaceDrawer({ show, product, initialMarketplace = MARKETPLACES.TRENDYOL, onClose, onUpdated }) {
  const [activeMp, setActiveMp] = useState(initialMarketplace);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [forms, setForms] = useState({ trendyol: { ...EMPTY_FORM }, hepsiburada: { ...EMPTY_FORM } });
  const [originOptions, setOriginOptions] = useState(DEFAULT_ORIGIN_OPTIONS);
  const [missingAttrs, setMissingAttrs] = useState([]);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [changeCat, setChangeCat] = useState(false);
  const [changeBrand, setChangeBrand] = useState(false);
  const [catQuery, setCatQuery] = useState("");
  const [catResults, setCatResults] = useState([]);
  const [brandQuery, setBrandQuery] = useState("");
  const [brandResults, setBrandResults] = useState([]);
  const bodyRef = useRef(null);

  useEffect(() => setActiveMp(initialMarketplace || MARKETPLACES.TRENDYOL), [initialMarketplace, product?._id]);

  const loadDetail = useCallback(async () => {
    if (!product?._id) return;
    setLoading(true);
    try {
      const [cfg, det, origins] = await Promise.all([
        mpApi.getMarketplaceConfig().catch(() => null),
        mpApi.getListingDetail(product._id),
        mpApi.listTrendyolOrigins().catch(() => null),
      ]);
      if (cfg?.data) setConfig(cfg.data);
      if (origins?.data?.origins?.length) setOriginOptions(origins.data.origins);
      setDetail(det.data);
      setForms({ trendyol: fromEffective(det.data?.trendyol?.effectiveSettings), hepsiburada: fromEffective(det.data?.hepsiburada?.effectiveSettings) });
    } catch (err) {
      toast.error(extractApiError(err, "Pazaryeri bilgileri alınamadı."));
    } finally {
      setLoading(false);
    }
  }, [product?._id]);

  useEffect(() => {
    if (!show) return;
    setPreview(null); setChangeCat(false); setChangeBrand(false);
    setCatQuery(""); setCatResults([]); setBrandQuery(""); setBrandResults([]);
    loadDetail();
  }, [show, loadDetail]);

  const mpData = detail?.[activeMp] || {};
  const listing = mpData.listing || null;
  const form = forms[activeMp] || EMPTY_FORM;
  const meta = MARKETPLACE_META[activeMp];
  const isTy = activeMp === MARKETPLACES.TRENDYOL;
  const configured = config?.marketplaces?.[activeMp]?.configured;
  const mpEnv = config?.marketplaces?.[activeMp]?.env || config?.env;
  const pricing = { ...FALLBACK_PRICING, ...(config?.pricing || {}) };
  const categoryOptions = mpData.categoryOptions || [];
  const locked = LOCKED_STATUSES.includes(listing?.status);

  const markupPct = Math.round((pricing.minPriceMarkup - 1) * 100);
  const defaultPct = Math.round((pricing.defaultPriceMarkup - 1) * 100);
  const minPrice = mpData.effectiveSettings?.minSalePrice
    || (Number(product?.sellingPrice) > 0 ? Math.ceil(product.sellingPrice * pricing.minPriceMarkup * 100 - 1e-9) / 100 : 0);
  const suggestedPrice = mpData.effectiveSettings?.suggestedSalePrice || (minPrice > 0 ? Math.ceil(product.sellingPrice * pricing.defaultPriceMarkup / 10 - 1e-9) * 10 : 0);
  const belowMin = minPrice > 0 && Number(form.salePrice) > 0 && Number(form.salePrice) + 1e-9 < minPrice;

  const checklist = useMemo(() => buildChecklist(form, activeMp, missingAttrs, product, minPrice, markupPct), [form, activeMp, missingAttrs, product, minPrice, markupPct]);
  const doneCount = checklist.filter((c) => c.ok).length;
  const ready = doneCount === checklist.length;

  const setField = (field, value) => setForms((p) => ({ ...p, [activeMp]: { ...p[activeMp], [field]: value } }));

  const pickCategoryOption = (remoteId) => {
    const opt = categoryOptions.find((o) => String(o.remoteId) === String(remoteId));
    if (!opt) return setField("categoryId", remoteId);
    const d = opt.defaults || {};
    setForms((p) => ({
      ...p,
      [activeMp]: {
        ...p[activeMp], categoryId: opt.remoteId, categoryName: opt.remoteName || "", attributes: opt.defaultAttributes || [],
        ...(d.vatRate !== undefined && { vatRate: d.vatRate }), ...(d.desi !== undefined && { desi: d.desi }),
        ...(d.origin && { origin: d.origin }), ...(d.deliveryDuration !== undefined && { deliveryDuration: d.deliveryDuration }),
        ...(d.warrantyMonths !== undefined && { warrantyMonths: d.warrantyMonths }),
      },
    }));
  };

  const categoryName = form.categoryName
    || categoryOptions.find((o) => String(o.remoteId) === String(form.categoryId))?.remoteName || "";

  const [catTotal, setCatTotal] = useState(0);
  const searchCategories = useCallback(async (q) => {
    try {
      const res = await mpApi.listMarketplaceCategories(activeMp, { q });
      setCatResults(res.data?.categories || []);
      setCatTotal(res.data?.total || 0);
    } catch (err) { toast.error(extractApiError(err, "Kategori araması başarısız.")); }
  }, [activeMp]);

  // Kategori paneli açıkken: boşken tüm kategoriler, yazdıkça süzülmüş liste
  useEffect(() => {
    if (!show || !changeCat) return undefined;
    const t = setTimeout(() => searchCategories(catQuery), catQuery ? 250 : 0);
    return () => clearTimeout(t);
  }, [show, changeCat, catQuery, searchCategories]);
  const searchBrands = async () => {
    if (!brandQuery.trim()) return;
    try {
      const res = await mpApi.searchTrendyolBrands(brandQuery.trim());
      setBrandResults(res.data?.brands || []);
    } catch (err) { toast.error(extractApiError(err, "Marka araması başarısız.")); }
  };

  const run = async (name, fn, okMessage) => {
    setBusy(name);
    try {
      const res = await fn();
      if (okMessage) toast.success(okMessage(res));
      return res;
    } catch (err) {
      toast.error(extractApiError(err, "İşlem başarısız."));
      return null;
    } finally {
      setBusy("");
    }
  };

  const announceRemembered = (r) => {
    if (r?.brandOrigin) toast.info("Marka menşei kaydedildi. Aynı markadaki ürünlerde otomatik gelecek.");
    if (r?.category && r?.brand) toast.info("Kategori ve marka eşleştirmesi kaydedildi. Aynı kategori/markadaki ürünlerde otomatik gelecek.");
    else if (r?.category) toast.info("Kategori eşleştirmesi kaydedildi. Aynı kategorideki ürünlerde otomatik gelecek.");
    else if (r?.brand) toast.info("Marka eşleştirmesi kaydedildi. Aynı markadaki ürünlerde otomatik gelecek.");
  };

  const uploadPhotos = async (fileList) => {
    const files = [...fileList].filter((f) => f.type.startsWith("image/")).slice(0, 10 - form.customImages.length);
    if (!files.length) return;
    setBusy("upload");
    try {
      const res = await mpApi.uploadMarketplaceImages(files);
      setField("customImages", [...form.customImages, ...(res.data?.urls || [])]);
    } catch (err) {
      toast.error(extractApiError(err, "Fotoğraflar yüklenemedi."));
    } finally {
      setBusy("");
    }
  };

  const saveDraft = async () => {
    const res = await run("save", () => mpApi.updateListingDraft(product._id, activeMp, toPayload(form, activeMp, mpData.effectiveSettings?.brandOrigin, pricing.listPriceMarkup)), () => "Taslak kaydedildi.");
    if (res) { announceRemembered(res.data?.listing?.remembered); await loadDetail(); onUpdated?.(); }
  };
  const validate = async () => {
    const res = await run("preview", () => mpApi.previewProductListing(product._id, activeMp, toPayload(form, activeMp, mpData.effectiveSettings?.brandOrigin, pricing.listPriceMarkup)));
    if (res) {
      setPreview(res.data);
      (res.data.valid ? toast.success : toast.warning)(res.data.valid ? "Doğrulama başarılı, gönderime hazır." : `${res.data.errors?.length || 0} sorun bulundu.`);
    }
  };
  const publish = async () => {
    setBusy("publish");
    try {
      const draft = await mpApi.updateListingDraft(product._id, activeMp, toPayload(form, activeMp, mpData.effectiveSettings?.brandOrigin, pricing.listPriceMarkup));
      announceRemembered(draft.data?.listing?.remembered);
      const res = await mpApi.publishProductListing(product._id, activeMp);
      toast.success(res.data?.message || `${meta.label}'a gönderildi.`);
      setPreview(null);
    } catch (err) {
      toast.error(extractApiError(err, "Gönderim başarısız."));
    } finally {
      setBusy("");
      await loadDetail();
      onUpdated?.();
    }
  };
  const refresh = async () => {
    const res = await run("refresh", () => mpApi.refreshProductListing(product._id, activeMp), () => "Durum güncellendi.");
    if (res) { await loadDetail(); onUpdated?.(); }
  };

  const jump = (id) => bodyRef.current?.querySelector(`#${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  // Liste fiyatı elle değiştirilmediyse satış fiyatını izler (satış x 1,2)
  const changeSalePrice = (value) => {
    const wasAuto = !form.listPrice || Math.abs(Number(form.listPrice) - autoList(form.salePrice, pricing.listPriceMarkup)) <= 0.005;
    setField("salePrice", value);
    if (isTy && wasAuto && Number(value) > 0) setField("listPrice", autoList(value, pricing.listPriceMarkup));
  };
  const priceHint = Number(form.salePrice) > 0 && product?.costPrice != null
    ? `Maliyet ${product.costPrice} ₺ → marj %${Math.round(((form.salePrice - product.costPrice) / form.salePrice) * 100)}` : undefined;
  const brandOrigin = mpData.effectiveSettings?.brandOrigin || "";
  const originHint = brandOrigin && form.origin === brandOrigin
    ? `Markanın kayıtlı menşei (${brandOrigin}). Kalıcı değiştirmek için Markalar sayfasını kullanın.`
    : brandOrigin ? `Bu ürün için markanın menşeinden (${brandOrigin}) farklı seçildi.`
    : "Zorunlu. Kaydedince bu markanın menşei olarak hatırlanır.";
  const remoteIds = [["Batch", listing?.remote?.batchRequestId], ["İçerik", listing?.remote?.contentId], ["Takip", listing?.remote?.trackingId], ["HB SKU", listing?.remote?.hbSku]].filter(([, v]) => v);
  const sendDisabledReason = !configured ? `${meta.label} API bilgileri sunucuda tanımlı değil.`
    : locked ? "Bu ürün zaten gönderilmiş. Durumu yukarıdan takip edebilirsiniz."
    : !ready ? "Kontrol listesindeki eksikleri tamamlayın." : "";

  return (
    <Offcanvas show={show} onHide={onClose} placement="end" className="mp-drawer" backdrop="static" aria-labelledby="mp-drawer-title">
      <Offcanvas.Header closeButton>
        <div className="mp-drawer-title">
          {product?.image_urls?.[0] && <img src={product.image_urls[0]} alt="" />}
          <div>
            <Offcanvas.Title as="h3" id="mp-drawer-title">{product?.name}</Offcanvas.Title>
            <div className="small muted"><span className="mono">{product?.stockCode}</span> · Pazaryerine gönder</div>
          </div>
        </div>
      </Offcanvas.Header>

      <div className="mp-switch" role="tablist" aria-label="Pazaryeri">
        {Object.values(MARKETPLACE_META).map((m) => (
          <button key={m.key} role="tab" aria-selected={activeMp === m.key} className={activeMp === m.key ? "on" : ""}
            onClick={() => { setActiveMp(m.key); setPreview(null); setCatResults([]); setBrandResults([]); setMissingAttrs([]); setChangeCat(false); setChangeBrand(false); }}>
            {m.label}
            <StatusBadge status={detail?.[m.key]?.listing?.status || null} />
          </button>
        ))}
      </div>

      <Offcanvas.Body ref={bodyRef}>
        {loading && !detail ? <p className="muted">Pazaryeri bilgileri yükleniyor…</p> : (
          <>
            {mpEnv === "prod" && configured && (
              <div className="notice notice-warning"><strong>Canlı mağaza bağlı.</strong><p className="mb-0">Gönderdiğiniz ürün doğrudan {meta.label} mağazanızda oluşur.</p></div>
            )}
            {mpEnv === "stage" && configured && (
              <div className="notice notice-info"><strong>Test ortamı bağlı.</strong><p className="mb-0">Gönderdiğiniz ürün {meta.label} test mağazasına gider, canlı satışa çıkmaz.</p></div>
            )}
            {config && !configured && (
              <div className="notice notice-warning"><strong>{meta.label} bağlı değil.</strong><p className="mb-0">Taslak kaydedip doğrulayabilirsiniz; gönderim için sunucuya API bilgilerini ekleyin.</p></div>
            )}

            {listing && (
              <div className="listing-state">
                <div className="listing-head">
                  <div className="listing-head-info">
                    <StatusBadge status={listing.status} />
                    {listing.lastCheckedAt && <small className="muted">Son kontrol {dateTime(listing.lastCheckedAt)}</small>}
                  </div>
                  <div className="listing-head-actions">
                    {mpData.url && (
                      <a className="btn btn-sm btn-outline-secondary" href={mpData.url} target="_blank" rel="noopener noreferrer">
                        <FiExternalLink aria-hidden="true" /> {meta.label}'da görüntüle
                      </a>
                    )}
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={refresh} disabled={busy === "refresh"}>
                      <FiRefreshCw className={busy === "refresh" ? "spin" : ""} aria-hidden="true" /> Durumu yenile
                    </button>
                  </div>
                </div>
                {listing.lastError?.message && (
                  <div className="error-box" role="alert">
                    <FiAlertTriangle aria-hidden="true" />
                    <div>
                      <strong>{listing.lastError.message}</strong>
                      {listing.lastError.details?.length > 0 && <ul>{listing.lastError.details.map((d, i) => <li key={i}>{d}</li>)}</ul>}
                    </div>
                  </div>
                )}
                {listing.sync?.error ? (
                  <div className="error-box" role="alert">
                    <FiAlertTriangle aria-hidden="true" />
                    <div><strong>Siteden gelen stok/fiyat iletilemedi, tekrar denenecek.</strong><p className="mb-0">{listing.sync.error}</p></div>
                  </div>
                ) : (listing.sync?.stock || listing.sync?.price || listing.sync?.check) ? (
                  <p className="muted small mb-0">Siteden gelen stok/fiyat değişikliği iletiliyor.{["submitting", "pending_approval"].includes(listing.status) ? " Ürün onaylanınca gönderilecek." : ""}</p>
                ) : listing.sync?.syncedAt ? (
                  <p className="muted small mb-0">Stok/fiyat siteyle en son {dateTime(listing.sync.syncedAt)} tarihinde eşitlendi.</p>
                ) : null}
                {remoteIds.length > 0 && (
                  <dl className="remote-ids">
                    {remoteIds.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="mono">{v}</dd></div>)}
                  </dl>
                )}
              </div>
            )}

            <div className="readiness" aria-label="Gönderime hazırlık">
              <div className="readiness-head">
                <strong>Gönderime hazırlık</strong>
                <span className={`tag ${ready ? "tag-green" : "tag-amber"}`}>{doneCount} / {checklist.length}</span>
              </div>
              <div className="progress-line"><div style={{ width: `${(doneCount / checklist.length) * 100}%` }} /></div>
              <ul>
                {checklist.map((c) => (
                  <li key={c.key} className={c.ok ? "ok" : ""}>
                    <button type="button" onClick={() => jump(c.target)}>
                      {c.ok ? <FiCheck aria-hidden="true" /> : <FiCircle aria-hidden="true" />} {c.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <DrawerSection id="sec-kategori" title="Kategori ve marka" hint={categoryOptions.length ? "Bu değerler Pazaryerleri sayfasındaki eşleştirmelerden geldi." : undefined}>
              <div className="pick-row">
                <div>
                  <small className="muted">{meta.label} kategorisi</small>
                  <div className="pick-value">{Number(form.categoryId) > 0 ? <><strong>{categoryName || `Kategori ${form.categoryId}`}</strong><span className="mono muted">#{form.categoryId}</span></> : <span className="text-red">Seçilmedi</span>}</div>
                </div>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setChangeCat((v) => !v)}>{changeCat ? "Kapat" : Number(form.categoryId) > 0 ? "Değiştir" : "Seç"}</button>
              </div>
              {changeCat && (
                <div className="pick-panel">
                  {categoryOptions.length > 1 && (
                    <select className="form-select form-select-sm mb-2" value={form.categoryId} onChange={(e) => pickCategoryOption(e.target.value)} aria-label="Eşleşmiş kategoriler">
                      <option value="">Eşleşmiş kategorilerden seçin</option>
                      {categoryOptions.map((o) => <option key={o.mappingId} value={o.remoteId}>{o.remoteName || o.remoteId}{o.isDefault ? " (varsayılan)" : ""}</option>)}
                    </select>
                  )}
                  <label className="search-box"><FiSearch aria-hidden="true" />
                    <input value={catQuery} onChange={(e) => setCatQuery(e.target.value)} placeholder={`${meta.label} kategorilerinde ara`} aria-label="Kategori ara" />
                  </label>
                  {catResults.length > 0 && (
                    <ul className="result-list">
                      {catResults.map((c) => (
                        <li key={c.id}><button type="button" onClick={() => { setForms((p) => ({ ...p, [activeMp]: { ...p[activeMp], categoryId: c.id, categoryName: c.path || c.name, attributes: [] } })); setCatResults([]); setChangeCat(false); }}>
                          <span className="mono">{c.id}</span> {c.path || c.name}
                        </button></li>
                      ))}
                    </ul>
                  )}
                  {catResults.length > 0 && catTotal > catResults.length && <small className="muted d-block mt-1">{catTotal} kategoriden {catResults.length} tanesi gösteriliyor. Aramayla daraltın.</small>}
                  <small className="muted d-block mt-2">Seçtiğiniz kategori kaydedilir ve bu ürünle aynı kategorideki ürünlerde otomatik gelir. Toplu eşleştirme için <Link to="/pazaryerleri">Pazaryerleri</Link> sayfasını kullanın.</small>
                </div>
              )}

              <div className="pick-row">
                <div>
                  <small className="muted">{meta.label} markası</small>
                  <div className="pick-value">{(isTy ? Number(form.brandId) > 0 : form.brandName) ? <strong>{form.brandName || `Marka ${form.brandId}`}{isTy && <span className="mono muted"> #{form.brandId}</span>}</strong> : <span className="text-red">Seçilmedi</span>}</div>
                </div>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setChangeBrand((v) => !v)}>{changeBrand ? "Kapat" : (isTy ? Number(form.brandId) > 0 : form.brandName) ? "Değiştir" : "Seç"}</button>
              </div>
              {changeBrand && (
                <div className="pick-panel">
                  {isTy ? (
                    <>
                      <label className="search-box"><FiSearch aria-hidden="true" />
                        <input value={brandQuery} onChange={(e) => setBrandQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), searchBrands())} placeholder="Trendyol'da marka ara (Enter)" aria-label="Marka ara" />
                      </label>
                      {brandResults.length > 0 && <ul className="result-list">{brandResults.map((b) => <li key={b.id}><button type="button" onClick={() => { setField("brandId", b.id); setField("brandName", b.name); setBrandResults([]); setChangeBrand(false); }}><span className="mono">{b.id}</span> {b.name}</button></li>)}</ul>}
                    </>
                  ) : (
                    <input className="form-control form-control-sm" value={form.brandName} onChange={(e) => setField("brandName", e.target.value)} placeholder="Hepsiburada marka adı" aria-label="Marka adı" />
                  )}
                </div>
              )}
            </DrawerSection>

            <DrawerSection id="sec-ozellik" title="Zorunlu kategori özellikleri" hint="Kategori seçilince otomatik gelir. Pazaryeri bu alanları doldurmadan ürünü kabul etmez.">
              <CategoryAttributesEditor marketplace={activeMp} categoryId={form.categoryId} value={form.attributes} onChange={(a) => setField("attributes", a)} requiredOnly onMissingChange={setMissingAttrs} />
            </DrawerSection>

            <DrawerSection id="sec-fiyat" title={`${meta.label} fiyat ve stok`} hint={locked ? "Ürün gönderildiği için fiyat ve stok buradan değişmez. Sitedeki ürünü güncelleyin; stok aynen, fiyat aynı yüzdeyle buraya yansır." : `Bu değerler yalnızca ${meta.label}'ta geçerlidir. Sitenizdeki fiyatı değiştirmez.`}>
              <div className="site-ref">
                <span>Sitedeki satış fiyatınız <strong>{tl.format(product?.sellingPrice || 0)}</strong></span>
                <span>Stok <strong>{product?.stock ?? "—"}</strong></span>
                {minPrice > 0 && (
                  <span>En düşük {meta.label} fiyatı <strong>{tl.format(minPrice)}</strong> <span className="muted">(siteden en az %{markupPct} fazla)</span></span>
                )}
                {suggestedPrice > 0 && (
                  <span>Varsayılan <strong>{tl.format(suggestedPrice)}</strong> <span className="muted">(siteden %{defaultPct} fazla)</span></span>
                )}
                {!locked && suggestedPrice > 0 && Number(form.salePrice) !== suggestedPrice && (
                  <button type="button" className="btn btn-link btn-sm p-0" onClick={() => changeSalePrice(suggestedPrice)}>
                    Varsayılan fiyatı uygula
                  </button>
                )}
              </div>
              <div className="form-grid cols-2">
                <Labeled label={`${meta.label} satış fiyatı (₺)`} hint={belowMin ? `Çok düşük: en az ${tl.format(minPrice)} olmalı.` : priceHint} invalid={belowMin}><input type="number" min="0" step="any" className="form-control" disabled={locked} value={form.salePrice} onChange={(e) => changeSalePrice(e.target.value)} /></Labeled>
                {isTy && <Labeled label="Trendyol liste fiyatı (₺)" hint="Üstü çizili fiyat. Satış fiyatı değişince otomatik %20 fazlası olur; elle de yazabilirsiniz."><input type="number" min="0" step="any" className="form-control" disabled={locked} value={form.listPrice} onChange={(e) => setField("listPrice", e.target.value)} /></Labeled>}
                <Labeled label={`${meta.label} stoğu`}><input type="number" min="0" className="form-control" disabled={locked} value={form.quantity} onChange={(e) => setField("quantity", e.target.value)} /></Labeled>
                <Labeled label="KDV (%)"><input type="number" min="0" className="form-control" value={form.vatRate} onChange={(e) => setField("vatRate", e.target.value)} /></Labeled>
              </div>
            </DrawerSection>

            <DrawerSection id="sec-foto" title={`${meta.label} fotoğrafları`} hint={form.customImages.length ? "Bu pazaryeri için yüklediğiniz fotoğraflar kullanılacak." : "Sistemdeki ürün fotoğrafları kullanılacak. İsterseniz bu pazaryeri için farklı fotoğraf yükleyebilirsiniz."}>
              <div className="photo-grid photo-grid-sm">
                {(form.customImages.length ? form.customImages : product?.image_urls || []).map((url, i) => (
                  <div key={url} className={`photo ${form.customImages.length ? "is-new" : ""}`}>
                    <img src={url} alt={`Fotoğraf ${i + 1}`} loading="lazy" />
                    {i === 0 && <span className="tag tag-gray cover">Kapak</span>}
                    {form.customImages.length > 0 && (
                      <button type="button" onClick={() => setField("customImages", form.customImages.filter((u) => u !== url))} aria-label={`${i + 1}. fotoğrafı kaldır`}><FiX /></button>
                    )}
                  </div>
                ))}
              </div>
              <div className="d-flex gap-2 flex-wrap align-items-center">
                <label className={`btn btn-sm btn-outline-secondary mb-0 ${busy === "upload" ? "disabled" : ""}`}>
                  <FiUploadCloud aria-hidden="true" /> {busy === "upload" ? "Yükleniyor…" : form.customImages.length ? "Fotoğraf ekle" : `${meta.label} için farklı fotoğraf yükle`}
                  <input type="file" accept="image/*" multiple hidden disabled={busy === "upload" || form.customImages.length >= 10} onChange={(e) => { uploadPhotos(e.target.files); e.target.value = ""; }} />
                </label>
                {form.customImages.length > 0 && (
                  <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setField("customImages", [])}>Sistem fotoğraflarına dön</button>
                )}
              </div>
            </DrawerSection>

            <DrawerSection id="sec-icerik" title="İçerik">
              <Labeled label="Başlık" hint={`${String(form.title).length} / ${TITLE_MAX[activeMp]} karakter`}>
                <input className="form-control" maxLength={TITLE_MAX[activeMp]} value={form.title} onChange={(e) => setField("title", e.target.value)} />
              </Labeled>
              <Labeled label="Açıklama" hint="Basit HTML (p, strong, ul, li) kullanabilirsiniz.">
                <textarea className="form-control" rows={4} value={form.description} onChange={(e) => setField("description", e.target.value)} />
              </Labeled>
              <Labeled label="Barkod" hint={listing?.settings?.barcodeLocked ? "Gönderildiği için değiştirilemez." : "Varsayılan olarak stok kodudur."}>
                <input className="form-control mono" value={form.barcode} disabled={Boolean(listing?.settings?.barcodeLocked)} onChange={(e) => setField("barcode", e.target.value)} />
              </Labeled>
            </DrawerSection>

            <DrawerSection id="sec-gonderim" title="Gönderim bilgileri">
              <div className="form-grid cols-2">
                {isTy && (
                  <Labeled label="Menşei" hint={originHint}>
                    <select className="form-select" value={form.origin} onChange={(e) => setField("origin", e.target.value)}>
                      <option value="">Seçin</option>
                      {originOptions.map((o) => <option key={o.code} value={o.code}>{o.name} ({o.code})</option>)}
                    </select>
                  </Labeled>
                )}
                <Labeled label="Desi / kg"><input type="number" min="0" step="any" className="form-control" value={form.desi} onChange={(e) => setField("desi", e.target.value)} /></Labeled>
                {isTy ? (
                  <Labeled label="Teslim süresi (gün)"><input type="number" min="0" className="form-control" value={form.deliveryDuration} onChange={(e) => setField("deliveryDuration", e.target.value)} /></Labeled>
                ) : (
                  <Labeled label="Garanti (ay)"><input type="number" min="0" className="form-control" value={form.warrantyMonths} onChange={(e) => setField("warrantyMonths", e.target.value)} /></Labeled>
                )}
              </div>
            </DrawerSection>

            {preview && (
              <div className={`notice ${preview.valid ? "notice-info" : "notice-danger"}`} role="status">
                <strong>{preview.valid ? "Doğrulama başarılı" : `${preview.errors?.length} sorun bulundu`}</strong>
                {!preview.valid && <ul className="mb-0">{preview.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
                {preview.payload && <details className="mt-2"><summary>Gönderilecek veri (teknik)</summary><pre className="payload">{JSON.stringify(preview.payload, null, 2)}</pre></details>}
              </div>
            )}

            {listing?.history?.length > 0 && (
              <details className="history">
                <summary>İşlem geçmişi ({listing.history.length})</summary>
                <ul>{[...listing.history].reverse().map((h, i) => <li key={i}><small className="muted">{dateTime(h.at)}</small> {h.message || h.action}</li>)}</ul>
              </details>
            )}
          </>
        )}
      </Offcanvas.Body>

      <div className="drawer-foot">
        <button type="button" className="btn btn-outline-secondary" onClick={saveDraft} disabled={Boolean(busy) || loading}>{busy === "save" ? "Kaydediliyor…" : "Taslağı kaydet"}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={validate} disabled={Boolean(busy) || loading}>{busy === "preview" ? "Doğrulanıyor…" : "Doğrula"}</button>
        <button type="button" className="btn btn-primary ms-auto" onClick={publish} disabled={Boolean(busy) || loading || Boolean(sendDisabledReason)} title={sendDisabledReason || undefined}>
          <FiSend aria-hidden="true" /> {busy === "publish" ? "Gönderiliyor…" : `${meta.label}'a gönder`}
        </button>
        {sendDisabledReason && <small className="drawer-foot-note">{sendDisabledReason}</small>}
      </div>
    </Offcanvas>
  );
}

export default MarketplaceDrawer;
