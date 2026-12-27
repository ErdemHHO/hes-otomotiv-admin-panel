import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { notifyMarketplaceSync } from "../../utils/marketplaceSync";
import { toast } from "react-toastify";
import Dropzone from "react-dropzone";
import { FiArrowLeft, FiUploadCloud, FiX, FiSearch } from "react-icons/fi";

import * as api from "../../api/index.js";
import * as mpApi from "../../api/marketplace";
import { useApi } from "../../hooks/useApi";
import { extractApiError } from "../../constants/marketplace";
import { percent, tl } from "../../utils/format";
import PageHeader from "../ui/PageHeader";
import MarketplaceDrawer from "../marketplace/MarketplaceDrawer";
import MarketplaceChip from "../marketplace/MarketplaceChip";
import { MARKETPLACES, MARKETPLACE_META } from "../../constants/marketplace";
import Notice from "../ui/Notice";

const EMPTY = {
  name: "", title: "", stockCode: "", oemNumber: "", category_id: "", brand_id: "",
  car_id: [], shelf: "", stock: "", costPrice: "", oldPrice: "", sellingPrice: "",
  isActive: true, salesFormat: true, status: true,
};

const asBool = (v) => v === true || v === "true";

function Field({ id, label, hint, error, children }) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <small className="muted">{hint}</small>}
      {error && <small className="text-red" role="alert">{error}</small>}
    </div>
  );
}

function Section({ title, description, children }) {
  return (
    <section className="panel form-section">
      <header className="panel-head">
        <div>
          <h3>{title}</h3>
          {description && <p>{description}</p>}
        </div>
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}

/** Araç uyumluluğu: seriye göre gruplanmış, aranabilir, grup bazlı "tümünü seç" */
function CarPicker({ cars, series, value, onChange }) {
  const [q, setQ] = useState("");
  const selected = useMemo(() => new Set(value), [value]);

  const groups = useMemo(() => {
    const query = q.trim().toLocaleLowerCase("tr-TR");
    return series
      .map((s) => ({
        ...s,
        cars: cars.filter((c) => c.series_id === s._id && (!query || c.name.toLocaleLowerCase("tr-TR").includes(query))),
      }))
      .filter((g) => g.cars.length > 0);
  }, [cars, series, q]);

  const toggle = (id) => onChange(selected.has(id) ? value.filter((v) => v !== id) : [...value, id]);
  const toggleGroup = (group) => {
    const ids = group.cars.map((c) => c._id);
    const allOn = ids.every((id) => selected.has(id));
    onChange(allOn ? value.filter((v) => !ids.includes(v)) : [...new Set([...value, ...ids])]);
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-2 flex-wrap">
        <label className="search-box">
          <FiSearch aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Model ara (ör. F30)" aria-label="Araç ara" />
        </label>
        <span className="tag tag-gray">{value.length} model seçili</span>
      </div>
      <div className="car-groups">
        {groups.map((g) => {
          const allOn = g.cars.every((c) => selected.has(c._id));
          return (
            <div key={g._id} className="car-group">
              <div className="car-group-head">
                <strong>{g.name}</strong>
                <button type="button" className="btn btn-link btn-sm p-0" onClick={() => toggleGroup(g)}>
                  {allOn ? "Hiçbirini seçme" : "Tümünü seç"}
                </button>
              </div>
              <div className="chip-set">
                {g.cars.map((c) => (
                  <label key={c._id} className={`chip ${selected.has(c._id) ? "on" : ""}`}>
                    <input type="checkbox" checked={selected.has(c._id)} onChange={() => toggle(c._id)} />
                    {c.name}
                  </label>
                ))}
              </div>
            </div>
          );
        })}
        {groups.length === 0 && <p className="muted mb-0">Bu aramayla eşleşen model yok.</p>}
      </div>
    </div>
  );
}

function ProductForm() {
  const { slug } = useParams();
  const isEdit = Boolean(slug);
  const navigate = useNavigate();

  const cars = useApi(api.arabalariGetir);
  const series = useApi(api.serileriGetir);
  const categories = useApi(api.kategorileriGetir);
  const brands = useApi(api.markalariGetir);
  const product = useApi(() => (isEdit ? api.urunGetir(slug) : Promise.resolve({ data: null })), [slug]);

  const [form, setForm] = useState(EMPTY);
  const [kept, setKept] = useState([]); // sunucudaki mevcut fotoğraflar
  const [added, setAdded] = useState([]); // yeni yüklenecekler
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawerMp, setDrawerMp] = useState(null);
  const listing = useApi(() => (isEdit ? mpApi.getAllListingStatuses() : Promise.resolve({ data: null })), [isEdit]);
  const mpStatus = listing.data?.statuses?.[product.data?.product?._id] || {};
  const mpPrice = listing.data?.prices?.[product.data?.product?._id] || {};
  const mpUrl = listing.data?.urls?.[product.data?.product?._id] || {};

  // Dashboard'dan ?pazaryeri=trendyol ile gelindiyse çekmeceyi doğrudan aç
  useEffect(() => {
    const mp = searchParams.get("pazaryeri");
    if (mp && Object.values(MARKETPLACES).includes(mp) && product.data?.product) {
      setDrawerMp(mp);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, product.data, setSearchParams]);

  useEffect(() => {
    const p = product.data?.product;
    if (!p) return;
    setForm({
      name: p.name || "", title: p.title || "", stockCode: p.stockCode || "", oemNumber: p.oemNumber || "",
      category_id: p.category_id || "", brand_id: p.brand_id || "", car_id: p.car_id || [],
      shelf: p.shelf || "", stock: p.stock ?? "", costPrice: p.costPrice ?? "", oldPrice: p.oldPrice ?? "", sellingPrice: p.sellingPrice ?? "",
      isActive: asBool(p.isActive), salesFormat: asBool(p.salesFormat), status: asBool(p.status),
    });
    setKept(p.image_urls || []);
  }, [product.data]);

  // Önizleme URL'lerini bellekten bırak
  useEffect(() => () => added.forEach((i) => URL.revokeObjectURL(i.preview)), [added]);

  const set = useCallback((name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  }, []);
  const onInput = (e) => set(e.target.name, e.target.value);

  const margin = Number(form.sellingPrice) > 0 ? (Number(form.sellingPrice) - Number(form.costPrice || 0)) / Number(form.sellingPrice) : null;

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Ürün adı gerekli.";
    if (!form.title.trim()) e.title = "Ürün başlığı gerekli.";
    if (!form.stockCode.trim()) e.stockCode = "Stok kodu gerekli.";
    if (!String(form.oemNumber).trim()) e.oemNumber = "OEM numarası gerekli.";
    if (!form.category_id) e.category_id = "Kategori seçin.";
    if (!form.brand_id) e.brand_id = "Marka seçin.";
    if (form.car_id.length === 0) e.car_id = "En az bir araç modeli seçin.";
    ["stock", "costPrice", "oldPrice", "sellingPrice"].forEach((k) => {
      if (form[k] === "" || Number.isNaN(Number(form[k]))) e[k] = "Sayı girin.";
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) {
      toast.error("Formda eksik veya hatalı alanlar var.");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      ["name", "title", "oemNumber", "stockCode", "category_id", "brand_id", "shelf", "stock", "costPrice", "oldPrice", "sellingPrice"]
        .forEach((k) => fd.append(k, form[k]));
      ["isActive", "salesFormat", "status"].forEach((k) => fd.append(k, String(form[k])));
      form.car_id.forEach((id) => fd.append("car_id[]", id));
      added.forEach((i) => fd.append("images", i.file));
      if (isEdit) kept.forEach((url) => fd.append("old_images", url));

      const res = isEdit ? await api.urunGuncelle(slug, fd) : await api.urunEkle(fd);
      toast.success(res.data.message || "Ürün kaydedildi.");
      notifyMarketplaceSync(res.data.marketplaceSync);
      navigate("/urunler");
    } catch (err) {
      toast.error(extractApiError(err, "Ürün kaydedilemedi."));
    } finally {
      setSaving(false);
    }
  };

  const loadingInitial = isEdit && product.loading && !product.data;
  const notFound = isEdit && !product.loading && !product.data?.product;

  if (notFound) {
    return (
      <main className="page">
        <PageHeader title="Ürün bulunamadı" />
        <Notice tone="warning" title="Bu ürün silinmiş ya da adres hatalı olabilir."><Link to="/urunler">Ürün listesine dön</Link></Notice>
      </main>
    );
  }

  const imageCount = kept.length + added.length;

  return (
    <main className="page">
      <Link to="/urunler" className="back-link"><FiArrowLeft aria-hidden="true" /> Ürünler</Link>
      <PageHeader title={isEdit ? form.name || "Ürünü düzenle" : "Yeni ürün"} description={isEdit ? `Stok kodu ${form.stockCode}` : "Temel bilgileri doldurun, fotoğraf ekleyin ve kaydedin."} />

      {loadingInitial ? <div className="panel skel-block" /> : (
        <form onSubmit={submit} noValidate className="product-form">
          <div className="form-main">
            <Section title="Temel bilgiler">
              <div className="form-grid">
                <Field id="name" label="Ürün adı" error={errors.name} hint={isEdit ? "Oluşturulduktan sonra değiştirilemez." : "Kısa ad, ör. F20 F30 Temiz Hava Borusu"}>
                  <input id="name" name="name" className="form-control" value={form.name} onChange={onInput} disabled={isEdit} />
                </Field>
                <Field id="title" label="Ürün başlığı" error={errors.title} hint="Pazaryerlerinde de bu başlık kullanılır.">
                  <input id="title" name="title" className="form-control" value={form.title} onChange={onInput} />
                </Field>
                <Field id="stockCode" label="Stok kodu" error={errors.stockCode}>
                  <input id="stockCode" name="stockCode" className="form-control mono" value={form.stockCode} onChange={onInput} disabled={isEdit} />
                </Field>
                <Field id="oemNumber" label="OEM numarası" error={errors.oemNumber}>
                  <input id="oemNumber" name="oemNumber" className="form-control mono" value={form.oemNumber} onChange={onInput} disabled={isEdit} />
                </Field>
              </div>
            </Section>

            <Section title="Sınıflandırma">
              <div className="form-grid">
                <Field id="category_id" label="Kategori" error={errors.category_id}>
                  <select id="category_id" name="category_id" className="form-select" value={form.category_id} onChange={onInput} disabled={isEdit}>
                    <option value="">Seçin</option>
                    {(categories.data?.categories || []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field id="brand_id" label="Marka" error={errors.brand_id}>
                  <select id="brand_id" name="brand_id" className="form-select" value={form.brand_id} onChange={onInput}>
                    <option value="">Seçin</option>
                    {(brands.data?.brands || []).map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                  </select>
                </Field>
                <Field id="salesFormat" label="Satış birimi">
                  <select id="salesFormat" className="form-select" value={String(form.salesFormat)} onChange={(e) => set("salesFormat", e.target.value === "true")}>
                    <option value="true">Adet</option>
                    <option value="false">Takım</option>
                  </select>
                </Field>
                <Field id="status" label="Ürün durumu">
                  <select id="status" className="form-select" value={String(form.status)} onChange={(e) => set("status", e.target.value === "true")}>
                    <option value="true">Sıfır</option>
                    <option value="false">2. el (çıkma)</option>
                  </select>
                </Field>
              </div>
            </Section>

            <Section title="Uyumlu araçlar" description="Ürünün takılabildiği modelleri seçin. Seri adına tıklayarak tüm modelleri tek seferde ekleyebilirsiniz.">
              <CarPicker cars={cars.data?.cars || []} series={series.data?.series || []} value={form.car_id} onChange={(v) => set("car_id", v)} />
              {errors.car_id && <small className="text-red d-block mt-2" role="alert">{errors.car_id}</small>}
            </Section>

            <Section title="Fiyat, stok ve raf">
              <div className="form-grid cols-4">
                <Field id="costPrice" label="Maliyet (₺)" error={errors.costPrice}>
                  <input id="costPrice" name="costPrice" type="number" min="0" step="any" className="form-control" value={form.costPrice} onChange={onInput} />
                </Field>
                <Field id="oldPrice" label="Liste fiyatı (₺)" error={errors.oldPrice} hint="İndirimsiz fiyat.">
                  <input id="oldPrice" name="oldPrice" type="number" min="0" step="any" className="form-control" value={form.oldPrice} onChange={onInput} />
                </Field>
                <Field id="sellingPrice" label="Satış fiyatı (₺)" error={errors.sellingPrice}>
                  <input id="sellingPrice" name="sellingPrice" type="number" min="0" step="any" className="form-control" value={form.sellingPrice} onChange={onInput} />
                </Field>
                <Field id="stock" label="Stok adedi" error={errors.stock}>
                  <input id="stock" name="stock" type="number" step="1" className="form-control" value={form.stock} onChange={onInput} />
                </Field>
              </div>
              <div className="form-grid mt-3">
                <Field id="shelf" label="Raf numarası" hint="Ürünün mağazadaki konumu, ör. A-12. Depoda olmayan tedarikçi ürünleri için DROP yazın. Boş bırakabilirsiniz; sitede görünmez.">
                  <input id="shelf" name="shelf" maxLength={30} className="form-control mono" value={form.shelf} onChange={onInput} placeholder="Raf girilmemiş" />
                </Field>
              </div>
              {margin !== null && (
                <p className={`margin-read ${margin < 0.1 ? "low" : ""}`}>
                  Brüt kâr: <strong>{tl.format(Number(form.sellingPrice) - Number(form.costPrice || 0))}</strong> ({percent(margin)})
                  {margin < 0.1 && " — marj %10'un altında, fiyatı kontrol edin."}
                </p>
              )}
            </Section>
          </div>

          <aside className="form-side">
            {isEdit && product.data?.product && (
              <Section title="Pazaryerleri" description="Bu ürünü pazaryerlerine gönderin ve durumunu izleyin.">
                {Object.values(MARKETPLACE_META).map((m) => (
                  <div key={m.key} className="mp-side-row">
                    <div className="mp-side-top">
                      <strong>{m.label}</strong>
                      <MarketplaceChip mp={m.key} status={mpStatus[m.key]} onClick={() => setDrawerMp(m.key)} />
                    </div>
                    <div className="d-flex justify-content-between align-items-center gap-2">
                      <small className="muted">
                        {mpPrice[m.key] ? `${m.label} fiyatı ${tl.format(mpPrice[m.key])}` : "Henüz gönderilmedi"}
                        {mpUrl[m.key] && <> · <a href={mpUrl[m.key]} target="_blank" rel="noopener noreferrer">{m.label}'da aç</a></>}
                      </small>
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setDrawerMp(m.key)}>
                        {mpStatus[m.key] ? "Yönet" : "Gönder"}
                      </button>
                    </div>
                  </div>
                ))}
              </Section>
            )}

            <Section title="Yayın durumu">
              <label className="switch">
                <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
                <span className="track" aria-hidden="true" />
                <span>{form.isActive ? "Sitede yayında" : "Pasif (sitede görünmez)"}</span>
              </label>
            </Section>

            <Section title={`Fotoğraflar (${imageCount})`} description="İlk fotoğraf kapak olarak kullanılır.">
              <div className="photo-grid">
                {kept.map((url, i) => (
                  <div key={url} className="photo">
                    <img src={url} alt={`Fotoğraf ${i + 1}`} />
                    {i === 0 && <span className="tag tag-gray cover">Kapak</span>}
                    <button type="button" onClick={() => setKept((k) => k.filter((u) => u !== url))} aria-label={`${i + 1}. fotoğrafı kaldır`}><FiX /></button>
                  </div>
                ))}
                {added.map((img, i) => (
                  <div key={img.preview} className="photo is-new">
                    <img src={img.preview} alt={`Yeni fotoğraf ${i + 1}`} />
                    <span className="tag tag-green cover">Yeni</span>
                    <button type="button" onClick={() => setAdded((a) => a.filter((x) => x !== img))} aria-label={`${i + 1}. yeni fotoğrafı kaldır`}><FiX /></button>
                  </div>
                ))}
              </div>
              <Dropzone accept={{ "image/*": [] }} onDrop={(files) => setAdded((a) => [...a, ...files.map((file) => ({ file, preview: URL.createObjectURL(file) }))])}>
                {({ getRootProps, getInputProps, isDragActive }) => (
                  <div {...getRootProps()} className={`dropzone ${isDragActive ? "active" : ""}`}>
                    <input {...getInputProps()} />
                    <FiUploadCloud size={22} aria-hidden="true" />
                    <span>{isDragActive ? "Bırakın" : "Fotoğrafları sürükleyin veya tıklayıp seçin"}</span>
                  </div>
                )}
              </Dropzone>
            </Section>
          </aside>

          <div className="savebar">
            <span className="muted d-none d-sm-inline">{isEdit ? "Değişiklikler kaydedilene kadar yayına yansımaz." : "Kaydedince ürün listesine dönersiniz."}</span>
            <div className="d-flex gap-2 ms-auto">
              <Link to="/urunler" className="btn btn-outline-secondary">Vazgeç</Link>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Kaydediliyor…" : isEdit ? "Değişiklikleri kaydet" : "Ürünü kaydet"}</button>
            </div>
          </div>
        </form>
      )}

      {isEdit && product.data?.product && (
        <MarketplaceDrawer
          show={Boolean(drawerMp)}
          product={product.data.product}
          initialMarketplace={drawerMp || MARKETPLACES.TRENDYOL}
          onClose={() => setDrawerMp(null)}
          onUpdated={listing.reload}
        />
      )}
    </main>
  );
}

export default ProductForm;
