import React, { useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Col, Form, Row, Spinner } from "react-bootstrap";
import * as mpApi from "../../api/marketplace";
import {
  extractApiError,
  MARKETPLACES,
  normalizeCategoryAttributes,
} from "../../constants/marketplace";

function isEntryFilled(entry) {
  if (!entry) return false;
  if (Array.isArray(entry.valueIds) && entry.valueIds.length > 0) return true;
  if (
    entry.valueId !== undefined &&
    entry.valueId !== null &&
    String(entry.valueId).trim() !== ""
  ) {
    return true;
  }
  if (
    entry.customValue !== undefined &&
    entry.customValue !== null &&
    String(entry.customValue).trim() !== ""
  ) {
    return true;
  }
  return false;
}

function CategoryAttributesEditor({
  marketplace,
  categoryId,
  value = [],
  onChange,
  compact = false,
  requiredOnly = false,
  onMissingChange,
}) {
  const [attributes, setAttributes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showOptional, setShowOptional] = useState(false);
  const [loadedValues, setLoadedValues] = useState({});
  const [loadingAttrIds, setLoadingAttrIds] = useState({});
  const [optionFilters, setOptionFilters] = useState({});

  const fetchValuesForAttr = async (attrId, catId = categoryId) => {
    const key = String(attrId);
    setLoadingAttrIds((prev) => ({ ...prev, [key]: true }));
    try {
      const res = await mpApi.listCategoryAttributeValues(
        marketplace,
        Number(catId),
        attrId
      );
      if (Array.isArray(res.data?.normalizedValues)) {
        setLoadedValues((prev) => ({
          ...prev,
          [key]: res.data.normalizedValues,
        }));
        return;
      }
      const raw = res.data?.values;
      const list = Array.isArray(raw?.content)
        ? raw.content
        : Array.isArray(raw?.data)
        ? raw.data
        : Array.isArray(raw?.attributeValues)
        ? raw.attributeValues
        : Array.isArray(raw)
        ? raw
        : [];
      const mapped = list.map((v) => ({
        id: v.attributeValueId ?? v.id ?? v.value ?? v.name,
        name: v.attributeValue ?? v.value ?? v.name ?? String(v.id ?? ""),
      }));
      setLoadedValues((prev) => ({ ...prev, [key]: mapped }));
    } catch (err) {
      setError(extractApiError(err, "Özellik değerleri getirilemedi."));
    } finally {
      setLoadingAttrIds((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const loadAttributes = async (refresh = false) => {
    const numId = Number(categoryId);
    if (!numId || numId <= 0) {
      setAttributes([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await mpApi.listCategoryAttributes(marketplace, numId, { refresh });
      const normalized = Array.isArray(res.data?.normalizedAttributes)
        ? res.data.normalizedAttributes
        : normalizeCategoryAttributes(marketplace, res.data?.attributes);
      setAttributes(normalized);

      // Zorunlu ve değer listesi ayrı çekilmesi gereken (HB enum) özellikleri otomatik doldur
      const requiredToFetch = normalized.filter(
        (a) => a.required && a.needsValueFetch
      );
      if (requiredToFetch.length > 0) {
        await Promise.all(
          requiredToFetch.map((a) => fetchValuesForAttr(a.id, numId))
        );
      }
    } catch (err) {
      setAttributes([]);
      setError(extractApiError(err, "Kategori özellikleri yüklenemedi."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoadedValues({});
    setOptionFilters({});
    loadAttributes(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marketplace, categoryId]);

  const requiredAttrs = useMemo(
    () => attributes.filter((a) => a.required),
    [attributes]
  );
  const optionalAttrs = useMemo(
    () => attributes.filter((a) => !a.required),
    [attributes]
  );

  const missingRequiredNames = useMemo(() => {
    return requiredAttrs
      .filter((attr) => {
        const entry = (value || []).find(
          (item) => String(item.attributeId) === String(attr.id)
        );
        return !isEntryFilled(entry);
      })
      .map((a) => a.name);
  }, [requiredAttrs, value]);

  useEffect(() => {
    if (onMissingChange) {
      onMissingChange(missingRequiredNames);
    }
  }, [missingRequiredNames, onMissingChange]);

  const getCurrentEntry = (attrId) =>
    (value || []).find((item) => String(item.attributeId) === String(attrId));

  const updateEntry = (attrId, patch) => {
    const next = [...(value || [])];
    const idx = next.findIndex((item) => String(item.attributeId) === String(attrId));

    const isEmpty =
      (patch.valueId === "" || patch.valueId === undefined || patch.valueId === null) &&
      (!patch.valueIds || patch.valueIds.length === 0) &&
      (patch.customValue === "" ||
        patch.customValue === undefined ||
        patch.customValue === null);

    if (isEmpty) {
      if (idx !== -1) next.splice(idx, 1);
      onChange(next);
      return;
    }

    const entry = {
      attributeId:
        marketplace === MARKETPLACES.TRENDYOL ? Number(attrId) : String(attrId),
      ...patch,
    };

    if (idx === -1) next.push(entry);
    else next[idx] = entry;

    onChange(next);
  };

  if (!categoryId || Number(categoryId) <= 0) {
    return (
      <div className="text-muted small py-2">
        Zorunlu kategori özelliklerini görmek için önce bir yaprak kategori seçin.
      </div>
    );
  }

  const visibleAttrs = showOptional ? attributes : requiredAttrs;

  return (
    <div className="border rounded p-3 bg-light">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div>
          <strong>Zorunlu Kategori Özellikleri</strong>{" "}
          <Badge
            bg={missingRequiredNames.length > 0 ? "danger" : "success"}
            className="ms-1"
          >
            {requiredAttrs.length - missingRequiredNames.length} /{" "}
            {requiredAttrs.length} Dolu
          </Badge>{" "}
          {!requiredOnly && optionalAttrs.length > 0 && (
            <Badge bg="secondary">{optionalAttrs.length} Opsiyonel</Badge>
          )}
        </div>
        <div className="d-flex gap-2">
          {optionalAttrs.length > 0 && (
            <Button
              size="sm"
              variant="outline-secondary"
              onClick={() => setShowOptional((prev) => !prev)}
            >
              {showOptional
                ? "Sadece Zorunlular"
                : `Opsiyonelleri Göster (${optionalAttrs.length})`}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline-primary"
            disabled={loading}
            onClick={() => loadAttributes(true)}
          >
            Yenile
          </Button>
        </div>
      </div>

      {loading && (
        <div className="py-3 text-center">
          <Spinner animation="border" size="sm" className="me-2" />
          Zorunlu kategori özellikleri yükleniyor...
        </div>
      )}

      {error && (
        <Alert variant="warning" className="py-2 mb-2 small">
          {error}
        </Alert>
      )}

      {!loading && !error && visibleAttrs.length === 0 && (
        <div className="text-muted small py-2">
          Bu kategori için ek zorunlu özellik bulunmuyor.
        </div>
      )}

      <Row className="g-2">
        {visibleAttrs.map((attr) => {
          const attrKey = String(attr.id);
          const entry = getCurrentEntry(attr.id);
          const filled = isEntryFilled(entry);
          const isMissing = attr.required && !filled;
          const allOptions = loadedValues[attrKey] || attr.values || [];
          const hasOptions = allOptions.length > 0;
          const filterText = (optionFilters[attrKey] || "")
            .trim()
            .toLocaleLowerCase("tr");
          const matchedOptions = filterText
            ? allOptions.filter((opt) =>
                String(opt.name).toLocaleLowerCase("tr").includes(filterText)
              )
            : allOptions;
          const MAX_RENDERED_OPTIONS = 200;
          let filteredOptions = matchedOptions.slice(0, MAX_RENDERED_OPTIONS);
          if (
            entry?.valueId !== undefined &&
            entry?.valueId !== "" &&
            !filteredOptions.some((o) => String(o.id) === String(entry.valueId))
          ) {
            const selectedOpt = allOptions.find(
              (o) => String(o.id) === String(entry.valueId)
            );
            if (selectedOpt) {
              filteredOptions = [selectedOpt, ...filteredOptions];
            }
          }

          return (
            <Col key={attrKey} md={compact ? 12 : 6}>
              <Form.Group
                className={`bg-white border rounded p-2 ${
                  isMissing ? "border-danger" : ""
                }`}
              >
                <Form.Label className="small fw-semibold mb-1 d-flex justify-content-between align-items-center">
                  <span>
                    {attr.name}{" "}
                    {attr.required && (
                      <Badge
                        bg={isMissing ? "danger" : "success"}
                        pill
                        style={{ fontSize: "0.65rem" }}
                      >
                        {isMissing ? "Zorunlu" : "Tamam"}
                      </Badge>
                    )}
                  </span>
                  {attr.needsValueFetch && !loadedValues[attrKey] && (
                    <Button
                      size="sm"
                      variant="link"
                      className="p-0 small"
                      disabled={Boolean(loadingAttrIds[attrKey])}
                      onClick={() => fetchValuesForAttr(attr.id)}
                    >
                      {loadingAttrIds[attrKey]
                        ? "Yükleniyor..."
                        : "Değerleri Getir"}
                    </Button>
                  )}
                </Form.Label>

                {hasOptions && allOptions.length > 15 && (
                  <Form.Control
                    size="sm"
                    type="text"
                    className="mb-1"
                    placeholder={`${attr.name} içinde ara (${allOptions.length} seçenek)...`}
                    value={optionFilters[attrKey] || ""}
                    onChange={(e) =>
                      setOptionFilters((prev) => ({
                        ...prev,
                        [attrKey]: e.target.value,
                      }))
                    }
                  />
                )}

                {hasOptions ? (
                  <Form.Select
                    size="sm"
                    value={entry?.valueId ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateEntry(attr.id, {
                        valueId:
                          val === ""
                            ? ""
                            : marketplace === MARKETPLACES.TRENDYOL
                            ? Number(val)
                            : val,
                      });
                    }}
                  >
                    <option value="">Seçiniz...</option>
                    {filteredOptions.map((opt) => (
                      <option key={String(opt.id)} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </Form.Select>
                ) : (
                  <Form.Control
                    size="sm"
                    type="text"
                    placeholder={
                      attr.allowCustom
                        ? `${attr.name} değerini girin...`
                        : "Değer ID veya metin girin..."
                    }
                    value={entry?.customValue ?? entry?.valueId ?? ""}
                    onChange={(e) =>
                      updateEntry(attr.id, { customValue: e.target.value })
                    }
                  />
                )}

                {hasOptions && attr.allowCustom && (
                  <Form.Control
                    size="sm"
                    type="text"
                    className="mt-1"
                    placeholder="veya özel değer yazın..."
                    value={entry?.customValue ?? ""}
                    onChange={(e) =>
                      updateEntry(attr.id, {
                        customValue: e.target.value,
                        valueId: e.target.value ? undefined : entry?.valueId,
                      })
                    }
                  />
                )}
              </Form.Group>
            </Col>
          );
        })}
      </Row>
    </div>
  );
}

export default CategoryAttributesEditor;
