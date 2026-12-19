import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Form,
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
  extractApiError,
  MARKETPLACES,
  MARKETPLACE_META,
} from "../../constants/marketplace";
import MappingEditModal from "./MappingEditModal";

function MarketplaceCom() {
  const [activeMp, setActiveMp] = useState(MARKETPLACES.TRENDYOL);
  const [subTab, setSubTab] = useState("categories"); // "categories" | "brands"
  const [filterMode, setFilterMode] = useState("all"); // "all" | "mapped" | "unmapped"
  const [searchText, setSearchText] = useState("");

  const [config, setConfig] = useState(null);
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Edit modal
  const [editModal, setEditModal] = useState({
    show: false,
    type: "category",
    item: null,
    editingMapping: null,
  });

  // Auto-match modal & state
  const [autoMatchBusy, setAutoMatchBusy] = useState(false);
  const [autoMatchResult, setAutoMatchResult] = useState(null);
  const [selectedSuggestions, setSelectedSuggestions] = useState({});
  const [bulkSaving, setBulkSaving] = useState(false);

  const loadConfig = async () => {
    try {
      const res = await mpApi.getMarketplaceConfig();
      setConfig(res.data);
    } catch (err) {
      toast.error(extractApiError(err, "Pazaryeri yapılandırması alınamadı."));
    }
  };

  const loadMappingStatus = async (mp = activeMp) => {
    setLoading(true);
    try {
      const res = await mpApi.getMappingsStatus(mp);
      setStatusData(res.data);
    } catch (err) {
      toast.error(extractApiError(err, "Eşleştirme durumu alınamadı."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  useEffect(() => {
    loadMappingStatus(activeMp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMp]);

  const handleDeleteMapping = async (mappingId) => {
    if (!window.confirm("Bu eşleştirmeyi silmek istediğinize emin misiniz?")) {
      return;
    }
    try {
      const res = await mpApi.deleteMapping(mappingId);
      toast.success(res.data?.message || "Eşleştirme silindi.");
      loadMappingStatus(activeMp);
    } catch (err) {
      toast.error(extractApiError(err, "Eşleştirme silinemedi."));
    }
  };

  const handleSetDefaultCategory = async (localId, mapping) => {
    try {
      await mpApi.upsertMapping({
        marketplace: activeMp,
        type: "category",
        localId,
        remoteId: mapping.remoteId,
        remoteName: mapping.remoteName,
        isDefault: true,
      });
      toast.success(`"${mapping.remoteName || mapping.remoteId}" varsayılan yapıldı.`);
      loadMappingStatus(activeMp);
    } catch (err) {
      toast.error(extractApiError(err, "Varsayılan güncellenemedi."));
    }
  };

  const handleAutoMatch = async (apply = false) => {
    setAutoMatchBusy(true);
    try {
      const res = await mpApi.runAutoMatchMappings(activeMp, {
        types: ["brand", "category"],
        apply,
      });
      const data = res.data;
      setAutoMatchResult(data);
      setSelectedSuggestions({});
      if (apply) {
        toast.success(
          `${data.savedCount || 0} tam eşleşme otomatik kaydedildi.`
        );
        loadMappingStatus(activeMp);
      } else {
        toast.info(
          `${data.matchedCount || 0} tam eşleşme, ${
            data.unmatchedCount || 0
          } eşleşmeyen bulundu.`
        );
      }
    } catch (err) {
      toast.error(extractApiError(err, "Otomatik eşleştirme başarısız."));
    } finally {
      setAutoMatchBusy(false);
    }
  };

  const handlePickSuggestion = (key, payload) => {
    setSelectedSuggestions((prev) => {
      const next = { ...prev };
      if (!payload) delete next[key];
      else next[key] = payload;
      return next;
    });
  };

  const handleBulkSaveSuggestions = async () => {
    const items = Object.values(selectedSuggestions);
    if (items.length === 0) {
      toast.warning("Kaydetmek için en az bir öneri seçin.");
      return;
    }
    setBulkSaving(true);
    try {
      const res = await mpApi.bulkSaveMappings(items);
      toast.success(`${res.data?.savedCount || 0} eşleştirme toplu kaydedildi.`);
      setAutoMatchResult(null);
      setSelectedSuggestions({});
      loadMappingStatus(activeMp);
    } catch (err) {
      toast.error(extractApiError(err, "Toplu kaydetme başarısız."));
    } finally {
      setBulkSaving(false);
    }
  };

  const handleBulkMatchHbBrands = async () => {
    const unmapped = (statusData?.brands || []).filter((b) => !b.mapped);
    if (unmapped.length === 0) {
      toast.info("Tüm markalar zaten eşleşmiş.");
      return;
    }
    setBulkSaving(true);
    try {
      const payload = unmapped.map((b) => ({
        marketplace: MARKETPLACES.HEPSIBURADA,
        type: "brand",
        localId: b.localId,
        remoteName: b.name,
      }));
      const res = await mpApi.bulkSaveMappings(payload);
      toast.success(
        `${res.data?.savedCount || 0} Hepsiburada markası aynı isimle eşleştirildi.`
      );
      loadMappingStatus(activeMp);
    } catch (err) {
      toast.error(extractApiError(err, "Markalar eşleştirilemedi."));
    } finally {
      setBulkSaving(false);
    }
  };

  const filteredItems = useMemo(() => {
    const raw =
      subTab === "categories"
        ? statusData?.categories || []
        : statusData?.brands || [];
    const q = searchText.trim().toLocaleLowerCase("tr");

    return raw.filter((item) => {
      if (filterMode === "mapped" && !item.mapped) return false;
      if (filterMode === "unmapped" && item.mapped) return false;
      if (!q) return true;
      const remoteParts =
        subTab === "categories"
          ? (item.mappings || [])
              .map((m) => `${m.remoteName || ""} ${m.remoteId || ""}`)
              .join(" ")
          : `${item.mapping?.remoteName || ""} ${item.mapping?.remoteId || ""}`;
      const haystack = `${item.name} ${remoteParts}`.toLocaleLowerCase("tr");
      return haystack.includes(q);
    });
  }, [statusData, subTab, filterMode, searchText]);

  const summary = statusData?.summary;
  const isConfigured = config?.marketplaces?.[activeMp]?.configured;

  return (
    <main className="main col-md-9 ms-sm-auto col-lg-10 px-md-4 pb-5">
      <div className="d-flex justify-content-between flex-wrap flex-md-nowrap align-items-center pt-3 pb-2 mb-3 border-bottom">
        <h1 className="h2 mb-0">Pazaryeri Yönetimi &amp; Eşleştirme</h1>
        {config && (
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <Badge
              bg={config.env === "prod" ? "danger" : "info"}
              text={config.env === "prod" ? "white" : "dark"}
            >
              Ortam: {String(config.env || "").toUpperCase()}
            </Badge>
            <Badge bg={config.pollerEnabled ? "success" : "secondary"}>
              Durum Poller: {config.pollerEnabled ? "Aktif" : "Pasif"}
            </Badge>
            <Badge
              bg={
                config.marketplaces?.trendyol?.configured
                  ? "success"
                  : "warning"
              }
              text={
                config.marketplaces?.trendyol?.configured ? "white" : "dark"
              }
            >
              Trendyol:{" "}
              {config.marketplaces?.trendyol?.configured
                ? "Yapılandırıldı"
                : "Eksik"}
            </Badge>
            <Badge
              bg={
                config.marketplaces?.hepsiburada?.configured
                  ? "success"
                  : "warning"
              }
              text={
                config.marketplaces?.hepsiburada?.configured ? "white" : "dark"
              }
            >
              Hepsiburada:{" "}
              {config.marketplaces?.hepsiburada?.configured
                ? "Yapılandırıldı"
                : "Eksik"}
            </Badge>
          </div>
        )}
      </div>

      {/* Pazaryeri Sekmeleri */}
      <Tabs
        activeKey={activeMp}
        onSelect={(k) => k && setActiveMp(k)}
        className="mb-3"
      >
        <Tab eventKey={MARKETPLACES.TRENDYOL} title="Trendyol" />
        <Tab eventKey={MARKETPLACES.HEPSIBURADA} title="Hepsiburada" />
      </Tabs>

      {config && isConfigured === false && (
        <Alert variant="warning" className="py-2 small">
          <strong>{MARKETPLACE_META[activeMp].label}</strong> API bilgileri
          sunucuda tanımlı değil. Manuel ID/isim ile eşleştirme
          kaydedebilirsiniz; ancak canlı kategori/marka arama ve otomatik
          eşleştirme için API bilgileri gerekir.
        </Alert>
      )}

      {/* Özet Kartları */}
      {summary && (
        <Row className="g-3 mb-3">
          <Col md={6}>
            <Card style={{ height: "auto" }} className="shadow-sm">
              <Card.Body className="py-3">
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    <div className="text-muted small">Kategori Eşleştirmesi</div>
                    <div className="fs-4 fw-bold">
                      {summary.categories.mapped} / {summary.categories.total}
                    </div>
                  </div>
                  <Badge
                    bg={summary.categories.unmapped === 0 ? "success" : "warning"}
                    text={summary.categories.unmapped === 0 ? "white" : "dark"}
                  >
                    {summary.categories.unmapped} Eşleşmeyen
                  </Badge>
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col md={6}>
            <Card style={{ height: "auto" }} className="shadow-sm">
              <Card.Body className="py-3">
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    <div className="text-muted small">Marka Eşleştirmesi</div>
                    <div className="fs-4 fw-bold">
                      {summary.brands.mapped} / {summary.brands.total}
                    </div>
                  </div>
                  <Badge
                    bg={summary.brands.unmapped === 0 ? "success" : "warning"}
                    text={summary.brands.unmapped === 0 ? "white" : "dark"}
                  >
                    {summary.brands.unmapped} Eşleşmeyen
                  </Badge>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}

      {/* Otomatik Eşleştirme ve Filtre Barı */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 bg-light border rounded p-2 mb-3">
        <div className="d-flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline-primary"
            disabled={autoMatchBusy}
            onClick={() => handleAutoMatch(false)}
          >
            {autoMatchBusy ? "Taranıyor..." : "Otomatik Eşleştir (Önizle)"}
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={autoMatchBusy}
            onClick={() => handleAutoMatch(true)}
          >
            {autoMatchBusy ? "İşleniyor..." : "Tam Eşleşenleri Otomatik Kaydet"}
          </Button>
          {activeMp === MARKETPLACES.HEPSIBURADA && (
            <Button
              size="sm"
              variant="outline-success"
              disabled={bulkSaving}
              onClick={handleBulkMatchHbBrands}
            >
              Eşleşmeyen HB Markalarını Aynı İsimle Eşle
            </Button>
          )}
        </div>
        <Button
          size="sm"
          variant="outline-secondary"
          disabled={loading}
          onClick={() => loadMappingStatus(activeMp)}
        >
          Listeyi Yenile
        </Button>
      </div>

      {/* Kategori / Marka Alt Sekmeleri ve Filtreler */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div className="btn-group btn-group-sm">
          <Button
            variant={subTab === "categories" ? "dark" : "outline-dark"}
            onClick={() => setSubTab("categories")}
          >
            Kategoriler ({summary?.categories?.total ?? 0})
          </Button>
          <Button
            variant={subTab === "brands" ? "dark" : "outline-dark"}
            onClick={() => setSubTab("brands")}
          >
            Markalar ({summary?.brands?.total ?? 0})
          </Button>
        </div>

        <div className="d-flex flex-wrap gap-2 align-items-center">
          <div className="btn-group btn-group-sm">
            <Button
              variant={filterMode === "all" ? "secondary" : "outline-secondary"}
              onClick={() => setFilterMode("all")}
            >
              Tümü
            </Button>
            <Button
              variant={filterMode === "unmapped" ? "warning" : "outline-secondary"}
              onClick={() => setFilterMode("unmapped")}
            >
              Eşleşmeyenler
            </Button>
            <Button
              variant={filterMode === "mapped" ? "success" : "outline-secondary"}
              onClick={() => setFilterMode("mapped")}
            >
              Eşleşenler
            </Button>
          </div>
          <Form.Control
            size="sm"
            style={{ width: 220 }}
            placeholder="Ara..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
      </div>

      {/* Eşleştirme Tablosu */}
      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
          <div className="mt-2 text-muted">Eşleştirmeler yükleniyor...</div>
        </div>
      ) : (
        <div className="table-responsive">
          {subTab === "categories" ? (
            <Table striped bordered hover size="sm" className="align-middle">
              <thead className="table-dark">
                <tr>
                  <th style={{ width: 220 }}>Yerel Kategori</th>
                  <th style={{ width: 110 }}>Durum</th>
                  <th>Eşleşmiş Pazaryeri Kategorileri</th>
                  <th style={{ width: 120 }} className="text-center">
                    Ekle
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-muted py-4">
                      Kayıt bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const list = Array.isArray(item.mappings)
                      ? item.mappings
                      : [];
                    return (
                      <tr key={item.localId}>
                        <td className="fw-semibold">{item.name}</td>
                        <td>
                          {item.mapped ? (
                            <Badge bg="success">
                              {list.length} Eşleşme
                            </Badge>
                          ) : (
                            <Badge bg="warning" text="dark">
                              Eşleşmedi
                            </Badge>
                          )}
                        </td>
                        <td>
                          {list.length === 0 ? (
                            <span className="text-muted small">
                              Henüz kategori eşleştirmesi yok.
                            </span>
                          ) : (
                            <div className="d-flex flex-column gap-1">
                              {list.map((m) => (
                                <div
                                  key={m._id || m.remoteId}
                                  className="d-flex flex-wrap justify-content-between align-items-center gap-2 border rounded px-2 py-1 bg-white"
                                >
                                  <div className="small">
                                    <strong>{m.remoteId}</strong> —{" "}
                                    {m.remoteName || "-"}
                                    {m.isDefault && (
                                      <Badge bg="primary" className="ms-2">
                                        Varsayılan
                                      </Badge>
                                    )}
                                    {m.defaultAttributes?.length > 0 && (
                                      <Badge
                                        bg="info"
                                        text="dark"
                                        className="ms-1"
                                      >
                                        {m.defaultAttributes.length} Özellik
                                      </Badge>
                                    )}
                                    {m.defaults?.vatRate !== undefined && (
                                      <Badge bg="secondary" className="ms-1">
                                        KDV %{m.defaults.vatRate}
                                      </Badge>
                                    )}
                                    {m.defaults?.desi !== undefined && (
                                      <Badge bg="secondary" className="ms-1">
                                        Desi: {m.defaults.desi}
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="d-flex gap-1">
                                    {list.length > 1 && !m.isDefault && (
                                      <Button
                                        size="sm"
                                        variant="outline-secondary"
                                        className="py-0 px-2"
                                        onClick={() =>
                                          handleSetDefaultCategory(
                                            item.localId,
                                            m
                                          )
                                        }
                                      >
                                        Varsayılan Yap
                                      </Button>
                                    )}
                                    <Button
                                      size="sm"
                                      variant="outline-primary"
                                      className="py-0 px-2"
                                      onClick={() =>
                                        setEditModal({
                                          show: true,
                                          type: "category",
                                          item,
                                          editingMapping: m,
                                        })
                                      }
                                    >
                                      Düzenle
                                    </Button>
                                    {m._id && (
                                      <Button
                                        size="sm"
                                        variant="outline-danger"
                                        className="py-0 px-2"
                                        onClick={() =>
                                          handleDeleteMapping(m._id)
                                        }
                                      >
                                        Sil
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="text-center">
                          <Button
                            size="sm"
                            variant={item.mapped ? "outline-success" : "primary"}
                            onClick={() =>
                              setEditModal({
                                show: true,
                                type: "category",
                                item,
                                editingMapping: null,
                              })
                            }
                          >
                            + Ekle
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </Table>
          ) : (
            <Table striped bordered hover size="sm" className="align-middle">
              <thead className="table-dark">
                <tr>
                  <th>Yerel Marka</th>
                  <th>Durum</th>
                  <th>Remote ID</th>
                  <th>Remote Adı</th>
                  <th style={{ width: 170 }} className="text-center">
                    İşlemler
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-4">
                      Kayıt bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.localId}>
                      <td className="fw-semibold">{item.name}</td>
                      <td>
                        {item.mapped ? (
                          <Badge bg="success">Eşleşti</Badge>
                        ) : (
                          <Badge bg="warning" text="dark">
                            Eşleşmedi
                          </Badge>
                        )}
                      </td>
                      <td>{item.mapping?.remoteId ?? "-"}</td>
                      <td className="small">
                        {item.mapping?.remoteName || "-"}
                      </td>
                      <td className="text-center">
                        <Button
                          size="sm"
                          variant={item.mapped ? "outline-primary" : "primary"}
                          className="me-1"
                          onClick={() =>
                            setEditModal({
                              show: true,
                              type: "brand",
                              item,
                              editingMapping: item.mapping || null,
                            })
                          }
                        >
                          {item.mapped ? "Düzenle" : "Eşleştir"}
                        </Button>
                        {item.mapping?._id && (
                          <Button
                            size="sm"
                            variant="outline-danger"
                            onClick={() =>
                              handleDeleteMapping(item.mapping._id)
                            }
                          >
                            Sil
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          )}
        </div>
      )}

      {/* Eşleştirme Düzenleme Modalı */}
      <MappingEditModal
        show={editModal.show}
        handleClose={() =>
          setEditModal((prev) => ({ ...prev, show: false }))
        }
        marketplace={activeMp}
        type={editModal.type}
        item={editModal.item}
        editingMapping={editModal.editingMapping}
        onSaved={() => loadMappingStatus(activeMp)}
      />

      {/* Otomatik Eşleştirme Sonuçları Modalı */}
      <Modal
        show={Boolean(autoMatchResult)}
        onHide={() => setAutoMatchResult(null)}
        size="lg"
        scrollable
      >
        <Modal.Header closeButton>
          <Modal.Title className="fs-5">
            Otomatik Eşleştirme Sonuçları ({MARKETPLACE_META[activeMp]?.label})
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {autoMatchResult && (
            <>
              <div className="d-flex gap-2 mb-3">
                <Badge bg="success">
                  Tam Eşleşme: {autoMatchResult.matchedCount}
                </Badge>
                <Badge bg="warning" text="dark">
                  Eşleşmeyen: {autoMatchResult.unmatchedCount}
                </Badge>
                {autoMatchResult.applied && (
                  <Badge bg="primary">
                    Kaydedilen: {autoMatchResult.savedCount}
                  </Badge>
                )}
              </div>

              {autoMatchResult.matched?.length > 0 && (
                <div className="mb-3">
                  <h6 className="fw-bold">
                    Tam Eşleşenler ({autoMatchResult.matched.length})
                  </h6>
                  <Table size="sm" bordered className="small">
                    <thead>
                      <tr>
                        <th>Tür</th>
                        <th>Yerel</th>
                        <th>Remote</th>
                      </tr>
                    </thead>
                    <tbody>
                      {autoMatchResult.matched.map((m, idx) => (
                        <tr key={idx}>
                          <td>{m.type === "category" ? "Kategori" : "Marka"}</td>
                          <td>{m.localName}</td>
                          <td>
                            {m.remoteId ? `${m.remoteId} — ` : ""}
                            {m.remoteName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}

              {autoMatchResult.unmatched?.length > 0 && (
                <div>
                  <h6 className="fw-bold">
                    Öneriler ({autoMatchResult.unmatched.length}) — Seçip Toplu
                    Kaydedebilirsiniz
                  </h6>
                  <Table size="sm" bordered className="small align-middle">
                    <thead>
                      <tr>
                        <th>Tür</th>
                        <th>Yerel</th>
                        <th>Öneri Seçimi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {autoMatchResult.unmatched.map((u) => {
                        const key = `${u.type}:${u.localId}`;
                        const current = selectedSuggestions[key];
                        return (
                          <tr key={key}>
                            <td>
                              {u.type === "category" ? "Kategori" : "Marka"}
                            </td>
                            <td>{u.localName}</td>
                            <td>
                              {u.error ? (
                                <span className="text-danger">{u.error}</span>
                              ) : u.suggestions?.length > 0 ? (
                                <Form.Select
                                  size="sm"
                                  value={current?.remoteId ?? ""}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (!val) {
                                      handlePickSuggestion(key, null);
                                      return;
                                    }
                                    const found = u.suggestions.find(
                                      (s) => String(s.id) === val
                                    );
                                    if (found) {
                                      handlePickSuggestion(key, {
                                        marketplace: activeMp,
                                        type: u.type,
                                        localId: u.localId,
                                        remoteId: found.id,
                                        remoteName: found.path || found.name,
                                      });
                                    }
                                  }}
                                >
                                  <option value="">Seçilmedi</option>
                                  {u.suggestions.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.id} — {s.path || s.name}
                                    </option>
                                  ))}
                                </Form.Select>
                              ) : (
                                <span className="text-muted">Öneri yok</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </div>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          {Object.keys(selectedSuggestions).length > 0 && (
            <Button
              size="sm"
              variant="success"
              disabled={bulkSaving}
              onClick={handleBulkSaveSuggestions}
            >
              {bulkSaving
                ? "Kaydediliyor..."
                : `Seçilen Önerileri Kaydet (${
                    Object.keys(selectedSuggestions).length
                  })`}
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setAutoMatchResult(null)}
          >
            Kapat
          </Button>
        </Modal.Footer>
      </Modal>
    </main>
  );
}

export default MarketplaceCom;
