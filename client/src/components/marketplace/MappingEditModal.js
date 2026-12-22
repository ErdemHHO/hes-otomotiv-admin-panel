import React, { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Col,
  Form,
  InputGroup,
  ListGroup,
  Modal,
  Row,
} from "react-bootstrap";
import { toast } from "react-toastify";
import * as mpApi from "../../api/marketplace";
import {
  DEFAULT_ORIGIN_OPTIONS,
  extractApiError,
  MARKETPLACES,
  MARKETPLACE_META,
} from "../../constants/marketplace";
import CategoryAttributesEditor from "./CategoryAttributesEditor";

function MappingEditModal({
  show,
  handleClose,
  marketplace,
  type, // "category" | "brand"
  item, // { localId, name, mapping?, mappings? }
  editingMapping = null, // düzenlenen mevcut mapping (null ise yeni ekleme)
  onSaved,
}) {
  const [remoteId, setRemoteId] = useState("");
  const [remoteName, setRemoteName] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [defaultAttributes, setDefaultAttributes] = useState([]);
  const [defaults, setDefaults] = useState({
    vatRate: "",
    desi: "",
    origin: "",
    deliveryDuration: "",
    warrantyMonths: "",
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  const isEditingCategory = type === "category" && Boolean(editingMapping?._id);

  useEffect(() => {
    if (!show || !item) return;
    const m =
      type === "category"
        ? editingMapping || {}
        : editingMapping || item.mapping || {};

    setRemoteId(m.remoteId ?? "");
    setRemoteName(
      m.remoteName ??
        (type === "brand" && marketplace === MARKETPLACES.HEPSIBURADA
          ? item.name
          : "")
    );
    // İlk kategori eşleştirmesi ekleniyorsa varsayılan olarak işaretle
    const existingCount = Array.isArray(item.mappings) ? item.mappings.length : 0;
    setIsDefault(
      type === "category"
        ? m._id
          ? Boolean(m.isDefault)
          : existingCount === 0
        : false
    );
    setDefaultAttributes(
      Array.isArray(m.defaultAttributes) ? m.defaultAttributes : []
    );
    setDefaults({
      vatRate: m.defaults?.vatRate ?? "",
      desi: m.defaults?.desi ?? "",
      origin: m.defaults?.origin ?? "",
      deliveryDuration: m.defaults?.deliveryDuration ?? "",
      warrantyMonths: m.defaults?.warrantyMonths ?? "",
    });
    setSearchQuery(item.name || "");
    setSearchResults([]);
  }, [show, item, editingMapping, type, marketplace]);

  const handleSearch = async (refresh = false) => {
    setSearching(true);
    try {
      if (type === "category") {
        const res = await mpApi.listMarketplaceCategories(marketplace, {
          q: searchQuery,
          refresh,
        });
        setSearchResults(res.data?.categories || []);
      } else if (type === "brand" && marketplace === MARKETPLACES.TRENDYOL) {
        if (!searchQuery.trim()) {
          setSearching(false);
          return;
        }
        const res = await mpApi.searchTrendyolBrands(searchQuery.trim());
        setSearchResults(Array.isArray(res.data?.brands) ? res.data.brands : []);
      }
    } catch (err) {
      toast.error(extractApiError(err, "Arama başarısız."));
    } finally {
      setSearching(false);
    }
  };

  const handleSave = async () => {
    if (type === "category") {
      const numericId = Number(remoteId);
      if (remoteId === "" || !Number.isInteger(numericId) || numericId <= 0) {
        toast.error("Kategori eşleştirmesi için geçerli bir Remote ID zorunludur.");
        return;
      }
    } else if (remoteId === "" && !remoteName.trim()) {
      toast.error("Remote ID veya Remote Adı girilmelidir.");
      return;
    }

    setSaving(true);
    try {
      const cleanDefaults = {};
      if (defaults.vatRate !== "") cleanDefaults.vatRate = Number(defaults.vatRate);
      if (defaults.desi !== "") cleanDefaults.desi = Number(defaults.desi);
      if (defaults.origin) cleanDefaults.origin = String(defaults.origin).trim().toUpperCase();
      if (defaults.deliveryDuration !== "") {
        cleanDefaults.deliveryDuration = Number(defaults.deliveryDuration);
      }
      if (defaults.warrantyMonths !== "") {
        cleanDefaults.warrantyMonths = Number(defaults.warrantyMonths);
      }

      const payload = {
        marketplace,
        type,
        localId: item.localId,
        ...(remoteId !== "" ? { remoteId: Number(remoteId) } : {}),
        ...(remoteName.trim() ? { remoteName: remoteName.trim() } : {}),
        ...(type === "category" ? { isDefault, defaultAttributes } : {}),
        ...(type === "category" && Object.keys(cleanDefaults).length > 0
          ? { defaults: cleanDefaults }
          : {}),
      };

      const res = await mpApi.upsertMapping(payload);
      toast.success(res.data?.message || "Eşleştirme kaydedildi.");
      if (onSaved) onSaved();
      handleClose();
    } catch (err) {
      toast.error(extractApiError(err, "Eşleştirme kaydedilemedi."));
    } finally {
      setSaving(false);
    }
  };

  const isBrandHB = type === "brand" && marketplace === MARKETPLACES.HEPSIBURADA;

  return (
    <Modal
      show={show}
      onHide={handleClose}
      size={type === "category" ? "lg" : "md"}
      scrollable
    >
      <Modal.Header closeButton>
        <Modal.Title className="fs-5 d-flex align-items-center gap-2">
          <span>
            {type === "category"
              ? isEditingCategory
                ? "Kategori Eşleştirmesini Düzenle"
                : "Yeni Kategori Eşleştirmesi Ekle"
              : "Marka Eşleştir"}
          </span>
          <Badge bg="dark">{MARKETPLACE_META[marketplace]?.label}</Badge>
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {item && (
          <div className="mb-3 p-2 bg-light border rounded small">
            <strong>Yerel {type === "category" ? "Kategori" : "Marka"}:</strong>{" "}
            {item.name}
          </div>
        )}

        {!isBrandHB && !isEditingCategory && (
          <div className="mb-3">
            <Form.Label className="small fw-semibold">
              {MARKETPLACE_META[marketplace]?.label}{" "}
              {type === "category" ? "Yaprak Kategori Ara" : "Marka Ara"}
            </Form.Label>
            <InputGroup size="sm">
              <Form.Control
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Aramak için yazın..."
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSearch(false);
                  }
                }}
              />
              <Button
                variant="outline-primary"
                disabled={searching}
                onClick={() => handleSearch(false)}
              >
                {searching ? "Aranıyor..." : "Ara"}
              </Button>
              {type === "category" && (
                <Button
                  variant="outline-secondary"
                  disabled={searching}
                  title="Pazaryeri kategori önbelleğini yenile"
                  onClick={() => handleSearch(true)}
                >
                  Önbellek Yenile
                </Button>
              )}
            </InputGroup>

            {searchResults.length > 0 && (
              <ListGroup
                className="mt-2"
                style={{ maxHeight: 200, overflowY: "auto" }}
              >
                {searchResults.map((r) => (
                  <ListGroup.Item
                    key={r.id}
                    action
                    className="py-1 px-2 small"
                    onClick={() => {
                      setRemoteId(r.id);
                      setRemoteName(r.path || r.name);
                      setSearchResults([]);
                    }}
                  >
                    <strong>{r.id}</strong> — {r.path || r.name}
                  </ListGroup.Item>
                ))}
              </ListGroup>
            )}
          </div>
        )}

        <Row className="g-2 mb-3">
          {!isBrandHB && (
            <Col md={4}>
              <Form.Group>
                <Form.Label className="small fw-semibold">
                  Remote ID{" "}
                  {isEditingCategory && (
                    <Badge bg="secondary" className="ms-1">
                      Sabit
                    </Badge>
                  )}
                </Form.Label>
                <Form.Control
                  size="sm"
                  type="number"
                  disabled={isEditingCategory}
                  value={remoteId}
                  onChange={(e) => setRemoteId(e.target.value)}
                  placeholder="Örn: 1234"
                />
              </Form.Group>
            </Col>
          )}
          <Col md={isBrandHB ? 12 : 8}>
            <Form.Group>
              <Form.Label className="small fw-semibold">
                {isBrandHB ? "Hepsiburada Marka Adı" : "Remote Adı / Yolu"}
              </Form.Label>
              <Form.Control
                size="sm"
                type="text"
                value={remoteName}
                onChange={(e) => setRemoteName(e.target.value)}
                placeholder="Pazaryeri adı"
              />
            </Form.Group>
          </Col>
        </Row>

        {type === "category" && (
          <>
            <Form.Check
              type="switch"
              id="mapping-is-default-switch"
              className="mb-3 small fw-semibold"
              label="Bu yerel kategori için varsayılan pazaryeri kategorisi olarak ayarla (çoklu eşleştirmede otomatik seçilir)"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
            />

            <div className="border rounded p-2 mb-3 bg-white">
              <div className="small fw-semibold mb-2">
                Kategori Varsayılan Ayarları (Opsiyonel)
              </div>
              <Row className="g-2">
                <Col md={3}>
                  <Form.Group>
                    <Form.Label className="small mb-1">KDV (%)</Form.Label>
                    <Form.Select
                      size="sm"
                      value={defaults.vatRate}
                      onChange={(e) =>
                        setDefaults((p) => ({ ...p, vatRate: e.target.value }))
                      }
                    >
                      <option value="">Varsayılan (20)</option>
                      <option value="0">%0</option>
                      <option value="1">%1</option>
                      <option value="10">%10</option>
                      <option value="20">%20</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group>
                    <Form.Label className="small mb-1">Desi / KG</Form.Label>
                    <Form.Control
                      size="sm"
                      type="number"
                      step="0.1"
                      placeholder="1"
                      value={defaults.desi}
                      onChange={(e) =>
                        setDefaults((p) => ({ ...p, desi: e.target.value }))
                      }
                    />
                  </Form.Group>
                </Col>
                {marketplace === MARKETPLACES.TRENDYOL ? (
                  <>
                    <Col md={3}>
                      <Form.Group>
                        <Form.Label className="small mb-1">
                          Varsayılan Menşei
                        </Form.Label>
                        <Form.Select
                          size="sm"
                          value={defaults.origin}
                          onChange={(e) =>
                            setDefaults((p) => ({
                              ...p,
                              origin: e.target.value,
                            }))
                          }
                        >
                          <option value="">Seçilmedi</option>
                          {DEFAULT_ORIGIN_OPTIONS.map((o) => (
                            <option key={o.code} value={o.code}>
                              {o.code} — {o.name}
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group>
                        <Form.Label className="small mb-1">
                          Kargo Süresi (Gün)
                        </Form.Label>
                        <Form.Control
                          size="sm"
                          type="number"
                          value={defaults.deliveryDuration}
                          onChange={(e) =>
                            setDefaults((p) => ({
                              ...p,
                              deliveryDuration: e.target.value,
                            }))
                          }
                        />
                      </Form.Group>
                    </Col>
                  </>
                ) : (
                  <Col md={3}>
                    <Form.Group>
                      <Form.Label className="small mb-1">
                        Garanti (Ay)
                      </Form.Label>
                      <Form.Control
                        size="sm"
                        type="number"
                        placeholder="24"
                        value={defaults.warrantyMonths}
                        onChange={(e) =>
                          setDefaults((p) => ({
                            ...p,
                            warrantyMonths: e.target.value,
                          }))
                        }
                      />
                    </Form.Group>
                  </Col>
                )}
              </Row>
            </div>

            <CategoryAttributesEditor
              marketplace={marketplace}
              categoryId={remoteId}
              value={defaultAttributes}
              onChange={setDefaultAttributes}
              compact
            />
          </>
        )}
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" size="sm" onClick={handleClose}>
          İptal
        </Button>
        <Button
          variant="primary"
          size="sm"
          disabled={saving}
          onClick={handleSave}
        >
          {saving ? "Kaydediliyor..." : "Kaydet"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

export default MappingEditModal;
