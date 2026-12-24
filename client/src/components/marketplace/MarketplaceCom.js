import React, { useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-toastify";
import { FiCheck, FiEdit2, FiPlus, FiRefreshCw, FiSearch, FiTrash2, FiZap } from "react-icons/fi";

import * as mpApi from "../../api/marketplace";
import { extractApiError, MARKETPLACES, MARKETPLACE_META } from "../../constants/marketplace";
import PageHeader from "../ui/PageHeader";
import Notice from "../ui/Notice";
import ConfirmDialog from "../ui/ConfirmDialog";
import MappingEditModal from "./MappingEditModal";

function Progress({ label, mapped, total }) {
  const pct = total ? Math.round((mapped / total) * 100) : 0;
  return (
    <div className="mp-progress">
      <div className="d-flex justify-content-between"><strong>{label}</strong><span>{mapped} / {total} eşleşti</span></div>
      <div className="progress-line"><div style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

function MarketplaceCom() {
  const [activeMp, setActiveMp] = useState(MARKETPLACES.TRENDYOL);
  const [subTab, setSubTab] = useState("categories"); // "categories" | "brands"
  const [filterMode, setFilterMode] = useState("unmapped"); // "all" | "mapped" | "unmapped"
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
  const [toDelete, setToDelete] = useState(null); // { id, label }
  const [deleting, setDeleting] = useState(false);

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

  const handleDeleteMapping = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const res = await mpApi.deleteMapping(toDelete.id);
      toast.success(res.data?.message || "Eşleştirme silindi.");
      setToDelete(null);
      loadMappingStatus(activeMp);
    } catch (err) {
      toast.error(extractApiError(err, "Eşleştirme silinemedi."));
    } finally {
      setDeleting(false);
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
        toast.info(`${data.matchedCount || 0} tam eşleşme, ${data.unmatchedCount || 0} eşleşmeyen bulundu.`);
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
    const raw = subTab === "categories" ? statusData?.categories || [] : statusData?.brands || [];
    const q = searchText.trim().toLocaleLowerCase("tr");
    return raw.filter((item) => {
      if (filterMode === "mapped" && !item.mapped) return false;
      if (filterMode === "unmapped" && item.mapped) return false;
      if (!q) return true;
      const remoteParts = subTab === "categories"
        ? (item.mappings || []).map((m) => `${m.remoteName || ""} ${m.remoteId || ""}`).join(" ")
        : `${item.mapping?.remoteName || ""} ${item.mapping?.remoteId || ""}`;
      return `${item.name} ${remoteParts}`.toLocaleLowerCase("tr").includes(q);
    });
  }, [statusData, subTab, filterMode, searchText]);

  const summary = statusData?.summary;
  const meta = MARKETPLACE_META[activeMp];
  const mpConfig = config?.marketplaces?.[activeMp];
  const isConfigured = mpConfig?.configured;
  const totalUnmapped = (summary?.categories?.unmapped || 0) + (summary?.brands?.unmapped || 0);
  const openEdit = (type, item, editingMapping = null) => setEditModal({ show: true, type, item, editingMapping });
  const remoteLabel = (m) => m.remoteName || `#${m.remoteId}`;

  return (
    <main className="page">
      <PageHeader
        title="Pazaryerleri"
        description="Ürünleri pazaryerine gönderebilmek için kategori ve markalarınızı pazaryerindekilerle eşleştirin. Bunu bir kez yaparsınız."
      >
        <button type="button" className="btn btn-outline-secondary" disabled={loading} onClick={() => loadMappingStatus(activeMp)}>
          <FiRefreshCw className={loading ? "spin" : ""} aria-hidden="true" /> Yenile
        </button>
      </PageHeader>

      <div className="mp-switch mp-switch-page" role="tablist" aria-label="Pazaryeri">
        {Object.values(MARKETPLACE_META).map((m) => {
          const c = config?.marketplaces?.[m.key]?.configured;
          return (
            <button key={m.key} role="tab" aria-selected={activeMp === m.key} className={activeMp === m.key ? "on" : ""}
              onClick={() => { setActiveMp(m.key); setFilterMode("unmapped"); }}>
              {m.label}
              {config && <span className={`tag ${c ? "tag-green" : "tag-amber"}`}>{c ? "Bağlı" : "Bağlı değil"}</span>}
            </button>
          );
        })}
      </div>

      {(config?.marketplaces?.[activeMp]?.env || config?.env) === "prod" && isConfigured && (
        <Notice tone="warning" title="Canlı mağaza bağlı.">
          Bu ekrandan gönderdiğiniz ürünler doğrudan {meta.label} mağazanızda oluşur. Denemek için sunucuda {activeMp === MARKETPLACES.TRENDYOL ? "TRENDYOL_ENV" : "HEPSIBURADA_ENV"}=stage kullanın.
        </Notice>
      )}
      {config && isConfigured === false && (
        <Notice tone="warning" title={`${meta.label} API bilgileri tanımlı değil.`}>
          Elle ID girerek eşleştirme kaydedebilirsiniz. Canlı kategori araması ve otomatik eşleştirme için sunucudaki .env dosyasına API bilgilerini ekleyin.
        </Notice>
      )}

      {summary && (
        <section className="panel mp-overview">
          <div className="mp-progress-row">
            <Progress label="Kategoriler" mapped={summary.categories.mapped} total={summary.categories.total} />
            <Progress label="Markalar" mapped={summary.brands.mapped} total={summary.brands.total} />
          </div>
          <div className="mp-next">
            {totalUnmapped === 0 ? (
              <span className="tag tag-green"><FiCheck aria-hidden="true" /> Hepsi eşleşti. Ürünleri gönderebilirsiniz.</span>
            ) : (
              <>
                <span>{totalUnmapped} kayıt eşleşmeyi bekliyor.</span>
                <button type="button" className="btn btn-primary" disabled={autoMatchBusy || !isConfigured} onClick={() => handleAutoMatch(false)}
                  title={!isConfigured ? "Otomatik eşleştirme için API bilgileri gerekir" : undefined}>
                  <FiZap aria-hidden="true" /> {autoMatchBusy ? "Taranıyor…" : "Otomatik eşleştir"}
                </button>
                {activeMp === MARKETPLACES.HEPSIBURADA && (summary.brands.unmapped > 0) && (
                  <button type="button" className="btn btn-outline-secondary" disabled={bulkSaving} onClick={handleBulkMatchHbBrands}>
                    Markaları aynı isimle eşle
                  </button>
                )}
              </>
            )}
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-toolbar">
          <div className="seg" role="tablist" aria-label="Eşleştirme türü">
            <button role="tab" aria-selected={subTab === "categories"} className={subTab === "categories" ? "on" : ""} onClick={() => setSubTab("categories")}>
              Kategoriler <span className="count-pill">{summary?.categories?.total ?? 0}</span>
            </button>
            <button role="tab" aria-selected={subTab === "brands"} className={subTab === "brands" ? "on" : ""} onClick={() => setSubTab("brands")}>
              Markalar <span className="count-pill">{summary?.brands?.total ?? 0}</span>
            </button>
          </div>
          <div className="seg" role="group" aria-label="Filtre">
            {[["unmapped", "Eşleşmeyenler"], ["mapped", "Eşleşenler"], ["all", "Tümü"]].map(([k, label]) => (
              <button key={k} className={filterMode === k ? "on" : ""} aria-pressed={filterMode === k} onClick={() => setFilterMode(k)}>{label}</button>
            ))}
          </div>
          <label className="search-box ms-auto">
            <FiSearch aria-hidden="true" />
            <input type="search" value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Yerel veya pazaryeri adıyla ara" aria-label="Ara" />
          </label>
        </div>

        <div className="table-wrap">
          <table className="grid grid-compact">
            <thead>
              <tr>
                <th style={{ width: "26%" }}>{subTab === "categories" ? "Sizin kategoriniz" : "Sizin markanız"}</th>
                <th>{meta.label} karşılığı</th>
                <th className="text-end" style={{ width: 150 }}>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 6 }, (_, i) => (
                <tr key={i} aria-hidden="true"><td><span className="skeleton" /></td><td><span className="skeleton" /></td><td><span className="skeleton" /></td></tr>
              ))}

              {!loading && filteredItems.map((item) => {
                const type = subTab === "categories" ? "category" : "brand";
                const list = type === "category" ? (Array.isArray(item.mappings) ? item.mappings : []) : item.mapping ? [item.mapping] : [];
                return (
                  <tr key={item.localId}>
                    <td><strong>{item.name}</strong></td>
                    <td>
                      {list.length === 0 ? (
                        <span className="tag tag-amber">Eşleşmedi</span>
                      ) : (
                        <div className="map-list">
                          {list.map((m) => (
                            <div key={m._id || m.remoteId} className="map-line">
                              <span className="mono muted">#{m.remoteId ?? "—"}</span>
                              <span>{remoteLabel(m)}</span>
                              {m.isDefault && list.length > 1 && <span className="tag tag-gray">Varsayılan</span>}
                              {m.defaultAttributes?.length > 0 && <span className="tag tag-gray">{m.defaultAttributes.length} özellik</span>}
                              {m.defaults?.vatRate !== undefined && <span className="tag tag-gray">KDV %{m.defaults.vatRate}</span>}
                              {m.defaults?.desi !== undefined && <span className="tag tag-gray">{m.defaults.desi} desi</span>}
                              <span className="map-line-actions">
                                {type === "category" && list.length > 1 && !m.isDefault && (
                                  <button type="button" className="btn btn-link btn-sm p-0" onClick={() => handleSetDefaultCategory(item.localId, m)}>Varsayılan yap</button>
                                )}
                                <button type="button" className="icon-btn sm" onClick={() => openEdit(type, item, m)} aria-label={`${item.name}: ${remoteLabel(m)} eşleşmesini düzenle`} title="Düzenle"><FiEdit2 /></button>
                                {m._id && (
                                  <button type="button" className="icon-btn sm danger" onClick={() => setToDelete({ id: m._id, label: `${item.name} → ${remoteLabel(m)}` })} aria-label={`${item.name}: ${remoteLabel(m)} eşleşmesini sil`} title="Sil"><FiTrash2 /></button>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="text-end actions">
                      {list.length === 0 ? (
                        <button type="button" className="btn btn-sm btn-primary" onClick={() => openEdit(type, item)}>Eşleştir</button>
                      ) : type === "category" ? (
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => openEdit(type, item)}><FiPlus aria-hidden="true" /> Başka kategori</button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}

              {!loading && filteredItems.length === 0 && (
                <tr><td colSpan={3} className="empty-cell">
                  {searchText ? "Aramayla eşleşen kayıt yok."
                    : filterMode === "unmapped" ? "Eşleşmeyen kayıt kalmadı. Harika!"
                    : filterMode === "mapped" ? "Henüz eşleşen kayıt yok." : "Kayıt bulunamadı."}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <MappingEditModal
        show={editModal.show}
        handleClose={() => setEditModal((prev) => ({ ...prev, show: false }))}
        marketplace={activeMp}
        type={editModal.type}
        item={editModal.item}
        editingMapping={editModal.editingMapping}
        onSaved={() => loadMappingStatus(activeMp)}
      />

      <ConfirmDialog show={Boolean(toDelete)} title="Eşleştirme silinsin mi?" busy={deleting} onConfirm={handleDeleteMapping} onCancel={() => setToDelete(null)}>
        <strong>{toDelete?.label}</strong> eşleştirmesi silinecek. Bu kategori/markadaki ürünler yeniden eşleştirilene kadar gönderilemez.
      </ConfirmDialog>

      <Modal show={Boolean(autoMatchResult)} onHide={() => setAutoMatchResult(null)} size="lg" scrollable centered>
        <Modal.Header closeButton>
          <Modal.Title as="h5">Otomatik eşleştirme sonucu ({meta.label})</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {autoMatchResult && (
            <>
              <p className="d-flex gap-2 flex-wrap">
                <span className="tag tag-green">{autoMatchResult.matchedCount} tam eşleşme</span>
                <span className="tag tag-amber">{autoMatchResult.unmatchedCount} eşleşmedi</span>
                {autoMatchResult.applied && <span className="tag tag-gray">{autoMatchResult.savedCount} kaydedildi</span>}
              </p>
              {autoMatchResult.matched?.length > 0 && (
                <div className="mb-4">
                  <h6>Aynı isimle bulunanlar{autoMatchResult.applied ? "" : " (henüz kaydedilmedi)"}</h6>
                  <table className="grid grid-compact">
                    <thead><tr><th>Tür</th><th>Sizin kaydınız</th><th>{meta.label} karşılığı</th></tr></thead>
                    <tbody>
                      {autoMatchResult.matched.map((m, i) => (
                        <tr key={i}><td>{m.type === "category" ? "Kategori" : "Marka"}</td><td>{m.localName}</td><td>{m.remoteId ? `#${m.remoteId} ` : ""}{m.remoteName}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {autoMatchResult.unmatched?.length > 0 && (
                <div>
                  <h6>Elle seçmeniz gerekenler</h6>
                  <p className="muted small">Her kayıt için en yakın öneriyi seçin; seçtiklerinizi tek seferde kaydedebilirsiniz.</p>
                  <table className="grid grid-compact">
                    <thead><tr><th>Tür</th><th>Sizin kaydınız</th><th>Öneri</th></tr></thead>
                    <tbody>
                      {autoMatchResult.unmatched.map((u) => {
                        const key = `${u.type}:${u.localId}`;
                        const current = selectedSuggestions[key];
                        return (
                          <tr key={key}>
                            <td>{u.type === "category" ? "Kategori" : "Marka"}</td>
                            <td>{u.localName}</td>
                            <td>
                              {u.error ? <span className="text-red">{u.error}</span> : u.suggestions?.length > 0 ? (
                                <select className="form-select form-select-sm" value={current?.remoteId ?? ""} aria-label={`${u.localName} için öneri`}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (!val) return handlePickSuggestion(key, null);
                                    const found = u.suggestions.find((x) => String(x.id) === val);
                                    if (found) handlePickSuggestion(key, { marketplace: activeMp, type: u.type, localId: u.localId, remoteId: found.id, remoteName: found.path || found.name });
                                  }}>
                                  <option value="">Seçilmedi</option>
                                  {u.suggestions.map((x) => <option key={x.id} value={x.id}>{x.path || x.name}</option>)}
                                </select>
                              ) : <span className="muted">Öneri yok</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          {autoMatchResult && !autoMatchResult.applied && autoMatchResult.matchedCount > 0 && (
            <button type="button" className="btn btn-primary" disabled={autoMatchBusy} onClick={() => handleAutoMatch(true)}>
              {autoMatchBusy ? "Kaydediliyor…" : `${autoMatchResult.matchedCount} tam eşleşmeyi kaydet`}
            </button>
          )}
          {Object.keys(selectedSuggestions).length > 0 && (
            <button type="button" className="btn btn-primary" disabled={bulkSaving} onClick={handleBulkSaveSuggestions}>
              {bulkSaving ? "Kaydediliyor…" : `Seçilen ${Object.keys(selectedSuggestions).length} öneriyi kaydet`}
            </button>
          )}
          <button type="button" className="btn btn-outline-secondary" onClick={() => setAutoMatchResult(null)}>Kapat</button>
        </Modal.Footer>
      </Modal>
    </main>
  );
}

export default MarketplaceCom;
