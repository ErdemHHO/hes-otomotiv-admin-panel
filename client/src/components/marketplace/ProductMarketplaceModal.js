import React, { useEffect, useState } from "react";
import {
  Accordion,
  Alert,
  Badge,
  Button,
  Col,
  Form,
  InputGroup,
  ListGroup,
  Modal,
  Row,
  Spinner,
  Tab,
  Table,
  Tabs,
} from "react-bootstrap";
import { toast } from "react-toastify";
import * as mpApi from "../../api/marketplace";
import {
  DEFAULT_ORIGIN_OPTIONS,
  extractApiError,
  MARKETPLACES,
  MARKETPLACE_META,
} from "../../constants/marketplace";
import StatusBadge from "./StatusBadge";
import CategoryAttributesEditor from "./CategoryAttributesEditor";

const EMPTY_FORM = {
  barcode: "",
  title: "",
  description: "",
  categoryId: "",
  brandId: "",
  brandName: "",
  attributes: [],
  salePrice: "",
  listPrice: "",
  priceMultiplier: "",
  quantity: "",
  vatRate: 20,
  desi: 1,
  origin: "",
  deliveryDuration: "",
  warrantyMonths: 24,
};

function buildFormFromEffective(effective = {}) {
  return {
    barcode: effective.barcode ?? "",
    title: effective.title ?? "",
    description: effective.description ?? "",
    categoryId: effective.categoryId ?? "",
    brandId: effective.brandId ?? "",
    brandName: effective.brandName ?? "",
    attributes: Array.isArray(effective.attributes) ? effective.attributes : [],
    salePrice: effective.salePrice ?? "",
    listPrice: effective.listPrice ?? "",
    priceMultiplier: effective.priceMultiplier ?? "",
    quantity: effective.quantity ?? "",
    vatRate: effective.vatRate ?? 20,
    desi: effective.desi ?? 1,
    origin: effective.origin ?? "",
    deliveryDuration: effective.deliveryDuration ?? "",
    warrantyMonths: effective.warrantyMonths ?? 24,
  };
}

function buildPayloadFromForm(form, mp) {
  const numOrUndef = (v) =>
    v === "" || v === null || v === undefined ? undefined : Number(v);

  const payload = {
    barcode: form.barcode?.trim() || undefined,
    title: form.title?.trim() || undefined,
    description: form.description ?? undefined,
    categoryId: numOrUndef(form.categoryId),
    attributes: Array.isArray(form.attributes) ? form.attributes : [],
    salePrice: numOrUndef(form.salePrice),
    priceMultiplier: numOrUndef(form.priceMultiplier),
    quantity: numOrUndef(form.quantity),
    vatRate: numOrUndef(form.vatRate),
    desi: numOrUndef(form.desi),
  };

  if (mp === MARKETPLACES.TRENDYOL) {
    payload.brandId = numOrUndef(form.brandId);
    payload.listPrice = numOrUndef(form.listPrice);
    payload.origin = form.origin ? String(form.origin).trim().toUpperCase() : undefined;
    payload.deliveryDuration = numOrUndef(form.deliveryDuration);
  } else {
    payload.brandName = form.brandName?.trim() || undefined;
    payload.warrantyMonths = numOrUndef(form.warrantyMonths);
  }

  return payload;
}

function ProductMarketplaceModal({
  show,
  handleClose,
  product,
  initialMarketplace = MARKETPLACES.TRENDYOL,
  onUpdated,
}) {
  const [activeMp, setActiveMp] = useState(initialMarketplace);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);

  const [forms, setForms] = useState({
    trendyol: { ...EMPTY_FORM },
    hepsiburada: { ...EMPTY_FORM },
  });

  // Kategori & marka arama state'leri
  const [catQuery, setCatQuery] = useState("");
  const [catResults, setCatResults] = useState([]);
  const [catSearching, setCatSearching] = useState(false);

  const [brandQuery, setBrandQuery] = useState("");
  const [brandResults, setBrandResults] = useState([]);
  const [brandSearching, setBrandSearching] = useState(false);

  // Önizleme & aksiyon state'leri
  const [previewData, setPreviewData] = useState(null);
  const [busyAction, setBusyAction] = useState("");
  const [missingAttrNames, setMissingAttrNames] = useState([]);
  const [originOptions, setOriginOptions] = useState(DEFAULT_ORIGIN_OPTIONS);

  useEffect(() => {
    setActiveMp(initialMarketplace || MARKETPLACES.TRENDYOL);
  }, [initialMarketplace, product?._id]);

  const loadDetail = async () => {
    if (!product?._id) return;
    setLoading(true);
    setPreviewData(null);
    try {
      const [cfgRes, detRes, originsRes] = await Promise.all([
        mpApi.getMarketplaceConfig().catch(() => null),
        mpApi.getListingDetail(product._id),
        mpApi.listTrendyolOrigins().catch(() => null),
      ]);
      if (cfgRes?.data) setConfig(cfgRes.data);
      if (Array.isArray(originsRes?.data?.origins) && originsRes.data.origins.length > 0) {
        setOriginOptions(originsRes.data.origins);
      }
      const data = detRes.data;
      setDetail(data);
      setForms({
        trendyol: buildFormFromEffective(data?.trendyol?.effectiveSettings),
        hepsiburada: buildFormFromEffective(data?.hepsiburada?.effectiveSettings),
      });
    } catch (err) {
      toast.error(extractApiError(err, "Pazaryeri detayları alınamadı."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (show && product?._id) {
      setCatQuery("");
      setCatResults([]);
      setBrandQuery("");
      setBrandResults([]);
      loadDetail();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, product?._id]);

  const currentMpData = detail?.[activeMp] || {};
  const currentListing = currentMpData.listing || null;
  const categoryOptions = Array.isArray(currentMpData.categoryOptions)
    ? currentMpData.categoryOptions
    : [];
  const currentForm = forms[activeMp] || EMPTY_FORM;
  const isBarcodeLocked = Boolean(currentListing?.settings?.barcodeLocked);
  const isConfigured = config?.marketplaces?.[activeMp]?.configured;

  const missingBaseFields = [];
  if (!String(currentForm.categoryId || "").trim() || Number(currentForm.categoryId) <= 0) {
    missingBaseFields.push("Kategori");
  }
  if (activeMp === MARKETPLACES.TRENDYOL) {
    if (!String(currentForm.brandId || "").trim() || Number(currentForm.brandId) <= 0) {
      missingBaseFields.push("Marka");
    }
  } else if (!String(currentForm.brandName || "").trim()) {
    missingBaseFields.push("Marka");
  }
  if (!String(currentForm.barcode || "").trim()) missingBaseFields.push("Barkod");
  if (!String(currentForm.title || "").trim()) missingBaseFields.push("Ürün Başlığı");
  if (!String(currentForm.description || "").trim()) missingBaseFields.push("Açıklama");
  if (!Number(currentForm.salePrice) || Number(currentForm.salePrice) <= 0) {
    missingBaseFields.push("Satış Fiyatı");
  }
  if (
    activeMp === MARKETPLACES.TRENDYOL &&
    (!Number(currentForm.listPrice) || Number(currentForm.listPrice) < Number(currentForm.salePrice || 0))
  ) {
    missingBaseFields.push("Liste Fiyatı");
  }
  if (currentForm.quantity === "" || Number(currentForm.quantity) < 0) {
    missingBaseFields.push("Stok");
  }
  if (
    activeMp === MARKETPLACES.TRENDYOL &&
    !/^[A-Z]{2}$/.test(String(currentForm.origin || "").trim().toUpperCase())
  ) {
    missingBaseFields.push("Menşei");
  }
  if (
    activeMp === MARKETPLACES.HEPSIBURADA &&
    (!Number(currentForm.desi) || Number(currentForm.desi) <= 0)
  ) {
    missingBaseFields.push("Desi / KG");
  }

  const allMissingFields = [...missingBaseFields, ...missingAttrNames];

  const updateField = (field, value) => {
    setForms((prev) => ({
      ...prev,
      [activeMp]: {
        ...prev[activeMp],
        [field]: value,
      },
    }));
  };

  const handleSelectCategoryOption = (remoteIdStr) => {
    if (!remoteIdStr) {
      updateField("categoryId", "");
      return;
    }
    const opt = categoryOptions.find(
      (o) => String(o.remoteId) === String(remoteIdStr)
    );
    if (!opt) {
      updateField("categoryId", remoteIdStr);
      return;
    }

    setForms((prev) => {
      const cur = prev[activeMp] || EMPTY_FORM;
      const d = opt.defaults || {};
      return {
        ...prev,
        [activeMp]: {
          ...cur,
          categoryId: opt.remoteId,
          attributes: Array.isArray(opt.defaultAttributes)
            ? opt.defaultAttributes
            : [],
          ...(d.vatRate !== undefined ? { vatRate: d.vatRate } : {}),
          ...(d.desi !== undefined ? { desi: d.desi } : {}),
          ...(d.origin ? { origin: d.origin } : {}),
          ...(d.deliveryDuration !== undefined
            ? { deliveryDuration: d.deliveryDuration }
            : {}),
          ...(d.warrantyMonths !== undefined
            ? { warrantyMonths: d.warrantyMonths }
            : {}),
        },
      };
    });
  };

  const handleCategorySearch = async (refresh = false) => {
    setCatSearching(true);
    try {
      const res = await mpApi.listMarketplaceCategories(activeMp, {
        q: catQuery,
        refresh,
      });
      setCatResults(res.data?.categories || []);
    } catch (err) {
      toast.error(extractApiError(err, "Kategori araması başarısız."));
    } finally {
      setCatSearching(false);
    }
  };

  const handleBrandSearch = async () => {
    if (!brandQuery.trim()) return;
    setBrandSearching(true);
    try {
      const res = await mpApi.searchTrendyolBrands(brandQuery.trim());
      setBrandResults(Array.isArray(res.data?.brands) ? res.data.brands : []);
    } catch (err) {
      toast.error(extractApiError(err, "Trendyol marka araması başarısız."));
    } finally {
      setBrandSearching(false);
    }
  };

  const handleSaveDraft = async () => {
    setBusyAction("save");
    try {
      const payload = buildPayloadFromForm(currentForm, activeMp);
      const res = await mpApi.updateListingDraft(product._id, activeMp, payload);
      toast.success(res.data?.message || "Taslak kaydedildi.");
      await loadDetail();
      if (onUpdated) onUpdated();
    } catch (err) {
      toast.error(extractApiError(err, "Taslak kaydedilemedi."));
    } finally {
      setBusyAction("");
    }
  };

  const handlePreview = async () => {
    setBusyAction("preview");
    setPreviewData(null);
    try {
      const payload = buildPayloadFromForm(currentForm, activeMp);
      const res = await mpApi.previewProductListing(product._id, activeMp, payload);
      setPreviewData(res.data);
      if (res.data?.valid) {
        toast.success("Doğrulama başarılı! Gönderime hazır.");
      } else {
        toast.warning(
          `${res.data?.errors?.length || 0} doğrulama hatası bulundu.`
        );
      }
    } catch (err) {
      toast.error(extractApiError(err, "Önizleme oluşturulamadı."));
    } finally {
      setBusyAction("");
    }
  };

  const handlePublish = async () => {
    setBusyAction("publish");
    try {
      // Önce formdaki güncel ayarları taslak olarak kaydet
      const draftPayload = buildPayloadFromForm(currentForm, activeMp);
      await mpApi.updateListingDraft(product._id, activeMp, draftPayload);

      const res = await mpApi.publishProductListing(product._id, activeMp);
      toast.success(res.data?.message || "Ürün pazaryerine gönderildi.");
      setPreviewData(null);
      await loadDetail();
      if (onUpdated) onUpdated();
    } catch (err) {
      toast.error(extractApiError(err, "Gönderim başarısız."));
      await loadDetail();
      if (onUpdated) onUpdated();
    } finally {
      setBusyAction("");
    }
  };

  const handleRefreshStatus = async () => {
    setBusyAction("refresh");
    try {
      await mpApi.refreshProductListing(product._id, activeMp);
      toast.success("Pazaryeri durumu güncellendi.");
      await loadDetail();
      if (onUpdated) onUpdated();
    } catch (err) {
      toast.error(extractApiError(err, "Durum yenilenemedi."));
    } finally {
      setBusyAction("");
    }
  };

  const renderTabTitle = (mpKey) => {
    const meta = MARKETPLACE_META[mpKey];
    const status = detail?.[mpKey]?.listing?.status || null;
    return (
      <span className="d-inline-flex align-items-center gap-2">
        <span>{meta.label}</span>
        <StatusBadge status={status} />
      </span>
    );
  };

  return (
    <Modal show={show} onHide={handleClose} size="xl" scrollable>
      <Modal.Header closeButton>
        <Modal.Title className="d-flex flex-wrap align-items-center gap-2 fs-5">
          <span>Pazaryeri Yönetimi</span>
          {product && (
            <>
              <Badge bg="dark">{product.stockCode}</Badge>
              <span className="text-muted fs-6 fw-normal">{product.name}</span>
            </>
          )}
          {config?.env && (
            <Badge bg={config.env === "prod" ? "danger" : "info"} text={config.env === "prod" ? "white" : "dark"}>
              Ortam: {String(config.env).toUpperCase()}
            </Badge>
          )}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {loading ? (
          <div className="text-center py-5">
            <Spinner animation="border" />
            <div className="mt-2 text-muted">Pazaryeri bilgileri yükleniyor...</div>
          </div>
        ) : (
          <>
            <Tabs
              activeKey={activeMp}
              onSelect={(k) => {
                if (k) {
                  setActiveMp(k);
                  setCatResults([]);
                  setBrandResults([]);
                  setPreviewData(null);
                  setMissingAttrNames([]);
                }
              }}
              className="mb-3"
            >
              <Tab eventKey={MARKETPLACES.TRENDYOL} title={renderTabTitle(MARKETPLACES.TRENDYOL)} />
              <Tab eventKey={MARKETPLACES.HEPSIBURADA} title={renderTabTitle(MARKETPLACES.HEPSIBURADA)} />
            </Tabs>

            {config && isConfigured === false && (
              <Alert variant="warning" className="py-2 small">
                <strong>{MARKETPLACE_META[activeMp].label}</strong> API bilgileri sunucuda
                yapılandırılmamış. Taslak kaydedebilir ve önizleme alabilirsiniz, ancak
                canlı gönderim yapılamaz.
              </Alert>
            )}

            {currentListing?.lastError?.message && (
              <Alert variant="danger" className="py-2">
                <div className="fw-bold">
                  Son Hata: {currentListing.lastError.message}
                </div>
                {Array.isArray(currentListing.lastError.details) &&
                  currentListing.lastError.details.length > 0 && (
                    <ul className="mb-0 mt-1 small">
                      {currentListing.lastError.details.map((d, idx) => (
                        <li key={idx}>{d}</li>
                      ))}
                    </ul>
                  )}
              </Alert>
            )}

            {currentListing?.remote &&
              (currentListing.remote.batchRequestId ||
                currentListing.remote.trackingId ||
                currentListing.remote.contentId ||
                currentListing.remote.hbSku) && (
                <div className="d-flex flex-wrap gap-3 align-items-center bg-light border rounded px-3 py-2 mb-3 small">
                  {currentListing.remote.batchRequestId && (
                    <span>
                      <strong>Batch ID:</strong> {currentListing.remote.batchRequestId}
                    </span>
                  )}
                  {currentListing.remote.contentId && (
                    <span>
                      <strong>Content ID:</strong> {currentListing.remote.contentId}
                    </span>
                  )}
                  {currentListing.remote.trackingId && (
                    <span>
                      <strong>Tracking ID:</strong> {currentListing.remote.trackingId}
                    </span>
                  )}
                  {currentListing.remote.hbSku && (
                    <span>
                      <strong>HB SKU:</strong> {currentListing.remote.hbSku}
                    </span>
                  )}
                  {currentListing.lastCheckedAt && (
                    <span className="text-muted ms-auto">
                      Son Kontrol:{" "}
                      {new Date(currentListing.lastCheckedAt).toLocaleString("tr-TR")}
                    </span>
                  )}
                </div>
              )}

            {allMissingFields.length > 0 && (
              <Alert variant="warning" className="py-2 mb-3 small">
                <strong>Eksik Zorunlu Alanlar ({allMissingFields.length}):</strong>{" "}
                {allMissingFields.join(", ")}
              </Alert>
            )}

            <Form>
              {/* 1. Kategori & Marka (Önce seçilir, zorunlu özellikler otomatik gelir) */}
              <Row className="g-3 mb-3">
                <Col md={6}>
                  <div className="border rounded p-2 bg-white">
                    <Form.Label className="small fw-semibold d-flex justify-content-between align-items-center">
                      <span>
                        Yaprak Kategori ({MARKETPLACE_META[activeMp].label}){" "}
                        <Badge bg="danger" pill style={{ fontSize: "0.65rem" }}>
                          Zorunlu
                        </Badge>
                      </span>
                      {categoryOptions.length > 0 && (
                        <Badge bg="info" text="dark">
                          {categoryOptions.length} Eşleşmiş Seçenek
                        </Badge>
                      )}
                    </Form.Label>

                    {categoryOptions.length > 0 && (
                      <div className="mb-2">
                        <Form.Select
                          size="sm"
                          value={
                            categoryOptions.some(
                              (o) =>
                                String(o.remoteId) ===
                                String(currentForm.categoryId)
                            )
                              ? String(currentForm.categoryId)
                              : ""
                          }
                          onChange={(e) =>
                            handleSelectCategoryOption(e.target.value)
                          }
                        >
                          <option value="">
                            {categoryOptions.length > 1
                              ? "Eşleşmiş pazaryeri kategorilerinden seçin..."
                              : "Eşleşmiş kategori seçin..."}
                          </option>
                          {categoryOptions.map((opt) => (
                            <option
                              key={opt.mappingId || opt.remoteId}
                              value={opt.remoteId}
                            >
                              {opt.remoteId} — {opt.remoteName || "Kategori"}
                              {opt.isDefault ? " (Varsayılan)" : ""}
                            </option>
                          ))}
                        </Form.Select>
                        {categoryOptions.length > 1 && !currentForm.categoryId && (
                          <div className="text-warning small mt-1">
                            Bu yerel kategori birden fazla pazaryeri kategorisi
                            ile eşleşmiş ve varsayılan atanmamış. Lütfen bu ürün
                            için uygun olanı seçin.
                          </div>
                        )}
                      </div>
                    )}

                    <InputGroup size="sm" className="mb-2">
                      <Form.Control
                        type="number"
                        placeholder="Kategori ID"
                        value={currentForm.categoryId}
                        onChange={(e) => updateField("categoryId", e.target.value)}
                      />
                      <Form.Control
                        type="text"
                        placeholder="Kategori ara (örn. fren balatası)..."
                        value={catQuery}
                        onChange={(e) => setCatQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleCategorySearch(false);
                          }
                        }}
                      />
                      <Button
                        variant="outline-primary"
                        disabled={catSearching}
                        onClick={() => handleCategorySearch(false)}
                      >
                        {catSearching ? "..." : "Ara"}
                      </Button>
                    </InputGroup>

                    {catResults.length > 0 && (
                      <ListGroup style={{ maxHeight: 160, overflowY: "auto" }}>
                        {catResults.map((c) => (
                          <ListGroup.Item
                            key={c.id}
                            action
                            className="py-1 px-2 small"
                            onClick={() => {
                              updateField("categoryId", c.id);
                              setCatResults([]);
                            }}
                          >
                            <strong>{c.id}</strong> — {c.path || c.name}
                          </ListGroup.Item>
                        ))}
                      </ListGroup>
                    )}
                  </div>
                </Col>

                <Col md={6}>
                  <div className="border rounded p-2 bg-white">
                    {activeMp === MARKETPLACES.TRENDYOL ? (
                      <>
                        <Form.Label className="small fw-semibold">
                          Trendyol Marka ID{" "}
                          <Badge bg="danger" pill style={{ fontSize: "0.65rem" }}>
                            Zorunlu
                          </Badge>
                        </Form.Label>
                        <InputGroup size="sm" className="mb-2">
                          <Form.Control
                            type="number"
                            placeholder="Brand ID"
                            value={currentForm.brandId}
                            onChange={(e) => updateField("brandId", e.target.value)}
                          />
                          <Form.Control
                            type="text"
                            placeholder="Trendyol'da marka ara..."
                            value={brandQuery}
                            onChange={(e) => setBrandQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleBrandSearch();
                              }
                            }}
                          />
                          <Button
                            variant="outline-primary"
                            disabled={brandSearching}
                            onClick={handleBrandSearch}
                          >
                            {brandSearching ? "..." : "Ara"}
                          </Button>
                        </InputGroup>

                        {brandResults.length > 0 && (
                          <ListGroup style={{ maxHeight: 160, overflowY: "auto" }}>
                            {brandResults.map((b) => (
                              <ListGroup.Item
                                key={b.id}
                                action
                                className="py-1 px-2 small"
                                onClick={() => {
                                  updateField("brandId", b.id);
                                  updateField("brandName", b.name);
                                  setBrandResults([]);
                                }}
                              >
                                <strong>{b.id}</strong> — {b.name}
                              </ListGroup.Item>
                            ))}
                          </ListGroup>
                        )}
                      </>
                    ) : (
                      <>
                        <Form.Label className="small fw-semibold">
                          Hepsiburada Marka Adı{" "}
                          <Badge bg="danger" pill style={{ fontSize: "0.65rem" }}>
                            Zorunlu
                          </Badge>
                        </Form.Label>
                        <Form.Control
                          size="sm"
                          type="text"
                          placeholder="Marka adı"
                          value={currentForm.brandName}
                          onChange={(e) => updateField("brandName", e.target.value)}
                        />
                      </>
                    )}
                  </div>
                </Col>
              </Row>

              {/* 2. Zorunlu Kategori Özellikleri (Kategori seçilince otomatik yüklenir) */}
              <div className="mb-3">
                <CategoryAttributesEditor
                  marketplace={activeMp}
                  categoryId={currentForm.categoryId}
                  value={currentForm.attributes}
                  onChange={(attrs) => updateField("attributes", attrs)}
                  requiredOnly
                  onMissingChange={setMissingAttrNames}
                />
              </div>

              {/* 3. Zorunlu Temel Ürün Bilgileri */}
              <Row className="g-2 mb-3">
                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="small fw-semibold">
                      Barkod{" "}
                      {isBarcodeLocked && (
                        <Badge bg="secondary" className="ms-1">
                          Kilitli
                        </Badge>
                      )}
                    </Form.Label>
                    <Form.Control
                      size="sm"
                      value={currentForm.barcode}
                      disabled={isBarcodeLocked}
                      onChange={(e) => updateField("barcode", e.target.value)}
                      placeholder="Varsayılan: Stok Kodu"
                    />
                  </Form.Group>
                </Col>

                <Col md={8}>
                  <Form.Group>
                    <Form.Label className="small fw-semibold d-flex justify-content-between">
                      <span>Ürün Başlığı</span>
                      {activeMp === MARKETPLACES.TRENDYOL && (
                        <span
                          className={
                            (currentForm.title || "").length > 100
                              ? "text-danger"
                              : "text-muted"
                          }
                        >
                          {(currentForm.title || "").length} / 100
                        </span>
                      )}
                    </Form.Label>
                    <Form.Control
                      size="sm"
                      value={currentForm.title}
                      onChange={(e) => updateField("title", e.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col md={12}>
                  <Form.Group>
                    <Form.Label className="small fw-semibold">Açıklama</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={2}
                      size="sm"
                      value={currentForm.description}
                      onChange={(e) => updateField("description", e.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col md={3}>
                  <Form.Group>
                    <Form.Label className="small fw-semibold">Satış Fiyatı (TL)</Form.Label>
                    <Form.Control
                      size="sm"
                      type="number"
                      step="0.01"
                      value={currentForm.salePrice}
                      onChange={(e) => updateField("salePrice", e.target.value)}
                    />
                  </Form.Group>
                </Col>

                {activeMp === MARKETPLACES.TRENDYOL && (
                  <Col md={3}>
                    <Form.Group>
                      <Form.Label className="small fw-semibold">Liste Fiyatı (TL)</Form.Label>
                      <Form.Control
                        size="sm"
                        type="number"
                        step="0.01"
                        value={currentForm.listPrice}
                        onChange={(e) => updateField("listPrice", e.target.value)}
                      />
                    </Form.Group>
                  </Col>
                )}

                <Col md={3}>
                  <Form.Group>
                    <Form.Label className="small fw-semibold">Stok</Form.Label>
                    <Form.Control
                      size="sm"
                      type="number"
                      value={currentForm.quantity}
                      onChange={(e) => updateField("quantity", e.target.value)}
                    />
                  </Form.Group>
                </Col>

                <Col md={3}>
                  <Form.Group>
                    <Form.Label className="small fw-semibold">KDV (%)</Form.Label>
                    <Form.Select
                      size="sm"
                      value={currentForm.vatRate}
                      onChange={(e) => updateField("vatRate", Number(e.target.value))}
                    >
                      <option value={0}>%0</option>
                      <option value={1}>%1</option>
                      <option value={10}>%10</option>
                      <option value={20}>%20</option>
                    </Form.Select>
                  </Form.Group>
                </Col>

                {activeMp === MARKETPLACES.TRENDYOL && (
                  <Col md={3}>
                    <Form.Group>
                      <Form.Label className="small fw-semibold">
                        Menşei (Ülke){" "}
                        <Badge
                          bg={currentForm.origin ? "success" : "danger"}
                          pill
                          style={{ fontSize: "0.65rem" }}
                        >
                          {currentForm.origin ? "Tamam" : "Zorunlu"}
                        </Badge>
                      </Form.Label>
                      <Form.Select
                        size="sm"
                        className={!currentForm.origin ? "border-danger" : ""}
                        value={currentForm.origin}
                        onChange={(e) => updateField("origin", e.target.value)}
                      >
                        <option value="">Ülke seçiniz...</option>
                        {originOptions.map((o) => (
                          <option key={o.code} value={o.code}>
                            {o.code} — {o.name}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                )}

                {activeMp === MARKETPLACES.HEPSIBURADA && (
                  <Col md={3}>
                    <Form.Group>
                      <Form.Label className="small fw-semibold">Desi / KG</Form.Label>
                      <Form.Control
                        size="sm"
                        type="number"
                        step="0.1"
                        value={currentForm.desi}
                        onChange={(e) => updateField("desi", e.target.value)}
                      />
                    </Form.Group>
                  </Col>
                )}
              </Row>

              {/* 4. Opsiyonel Alanlar (varsayılan olarak kapalı) */}
              <Accordion className="mb-3">
                <Accordion.Item eventKey="optional">
                  <Accordion.Header>Opsiyonel Alanlar</Accordion.Header>
                  <Accordion.Body className="p-2">
                    <Row className="g-2">
                      <Col md={4}>
                        <Form.Group>
                          <Form.Label className="small fw-semibold">
                            Fiyat Çarpanı
                          </Form.Label>
                          <Form.Control
                            size="sm"
                            type="number"
                            step="0.01"
                            placeholder="Örn: 1.15"
                            value={currentForm.priceMultiplier}
                            onChange={(e) =>
                              updateField("priceMultiplier", e.target.value)
                            }
                          />
                        </Form.Group>
                      </Col>

                      {activeMp === MARKETPLACES.TRENDYOL ? (
                        <>
                          <Col md={4}>
                            <Form.Group>
                              <Form.Label className="small fw-semibold">
                                Desi / KG
                              </Form.Label>
                              <Form.Control
                                size="sm"
                                type="number"
                                step="0.1"
                                value={currentForm.desi}
                                onChange={(e) => updateField("desi", e.target.value)}
                              />
                            </Form.Group>
                          </Col>
                          <Col md={4}>
                            <Form.Group>
                              <Form.Label className="small fw-semibold">
                                Kargo Süresi (Gün)
                              </Form.Label>
                              <Form.Control
                                size="sm"
                                type="number"
                                placeholder="Opsiyonel"
                                value={currentForm.deliveryDuration}
                                onChange={(e) =>
                                  updateField("deliveryDuration", e.target.value)
                                }
                              />
                            </Form.Group>
                          </Col>
                        </>
                      ) : (
                        <Col md={4}>
                          <Form.Group>
                            <Form.Label className="small fw-semibold">
                              Garanti (Ay)
                            </Form.Label>
                            <Form.Control
                              size="sm"
                              type="number"
                              value={currentForm.warrantyMonths}
                              onChange={(e) =>
                                updateField("warrantyMonths", e.target.value)
                              }
                            />
                          </Form.Group>
                        </Col>
                      )}
                    </Row>
                  </Accordion.Body>
                </Accordion.Item>
              </Accordion>
            </Form>

            {/* Önizleme Sonucu */}
            {previewData && (
              <div className="mb-3">
                {previewData.valid ? (
                  <Alert variant="success" className="py-2 small">
                    <strong>Önizleme Geçerli:</strong> Tüm zorunlu alanlar doğrulandı.
                  </Alert>
                ) : (
                  <Alert variant="danger" className="py-2 small">
                    <strong>Doğrulama Hataları:</strong>
                    <ul className="mb-0 mt-1">
                      {(previewData.errors || []).map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </Alert>
                )}
                <Accordion>
                  <Accordion.Item eventKey="0">
                    <Accordion.Header>
                      Gönderilecek Payload JSON Önizlemesi
                    </Accordion.Header>
                    <Accordion.Body className="p-2">
                      <pre
                        className="mb-0 small bg-dark text-light p-2 rounded"
                        style={{ maxHeight: 260, overflow: "auto" }}
                      >
                        {JSON.stringify(previewData.payload, null, 2)}
                      </pre>
                    </Accordion.Body>
                  </Accordion.Item>
                </Accordion>
              </div>
            )}

            {/* İşlem Geçmişi */}
            {Array.isArray(currentListing?.history) &&
              currentListing.history.length > 0 && (
                <Accordion className="mb-2">
                  <Accordion.Item eventKey="history">
                    <Accordion.Header>
                      İşlem Geçmişi ({currentListing.history.length})
                    </Accordion.Header>
                    <Accordion.Body className="p-2">
                      <Table size="sm" striped bordered className="mb-0 small">
                        <thead>
                          <tr>
                            <th>Tarih</th>
                            <th>Aksiyon</th>
                            <th>Durum</th>
                            <th>Mesaj</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...currentListing.history].reverse().map((h, i) => (
                            <tr key={i}>
                              <td>
                                {h.at
                                  ? new Date(h.at).toLocaleString("tr-TR")
                                  : "-"}
                              </td>
                              <td>{h.action}</td>
                              <td>
                                <StatusBadge status={h.status} />
                              </td>
                              <td>{h.message}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </Accordion.Body>
                  </Accordion.Item>
                </Accordion>
              )}
          </>
        )}
      </Modal.Body>

      <Modal.Footer className="d-flex justify-content-between flex-wrap gap-2">
        <div>
          {currentListing && (
            <Button
              variant="outline-info"
              size="sm"
              disabled={Boolean(busyAction)}
              onClick={handleRefreshStatus}
            >
              {busyAction === "refresh" ? "Yenileniyor..." : "Durumu Yenile"}
            </Button>
          )}
        </div>
        <div className="d-flex gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            disabled={Boolean(busyAction)}
            onClick={handleSaveDraft}
          >
            {busyAction === "save" ? "Kaydediliyor..." : "Taslak Kaydet"}
          </Button>
          <Button
            variant="outline-primary"
            size="sm"
            disabled={Boolean(busyAction)}
            onClick={handlePreview}
          >
            {busyAction === "preview" ? "Kontrol ediliyor..." : "Önizle (Dry-Run)"}
          </Button>
          <Button
            variant="success"
            size="sm"
            disabled={
              Boolean(busyAction) ||
              isConfigured === false ||
              allMissingFields.length > 0
            }
            title={
              allMissingFields.length > 0
                ? `Eksik zorunlu alanlar: ${allMissingFields.join(", ")}`
                : undefined
            }
            onClick={handlePublish}
          >
            {busyAction === "publish"
              ? "Gönderiliyor..."
              : `${MARKETPLACE_META[activeMp].label}'a Gönder`}
          </Button>
          <Button variant="secondary" size="sm" onClick={handleClose}>
            Kapat
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  );
}

export default ProductMarketplaceModal;
