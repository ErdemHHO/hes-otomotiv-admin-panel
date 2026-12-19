import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { FiCheck, FiChevronDown, FiRefreshCw, FiX } from "react-icons/fi";
import * as mpApi from "../../api/marketplace";
import {
  extractApiError,
  MARKETPLACES,
  normalizeCategoryAttributes,
} from "../../constants/marketplace";

const MAX_RENDERED_OPTIONS = 100;

function isEntryFilled(entry) {
  if (!entry) return false;
  if (Array.isArray(entry.valueIds) && entry.valueIds.length > 0) return true;
  const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";
  return has(entry.valueId) || has(entry.customValue);
}

/** Aranabilir açılır liste: yazdıkça filtreler, seçilen değeri adıyla gösterir. */
function OptionPicker({ options, selectedId, onPick, placeholder, invalid, loading }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapRef = useRef(null);
  const listId = useId();
  const selected = options.find((o) => String(o.id) === String(selectedId));

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const q = query.trim().toLocaleLowerCase("tr");
  const matched = q ? options.filter((o) => String(o.name).toLocaleLowerCase("tr").includes(q)) : options;
  const shown = matched.slice(0, MAX_RENDERED_OPTIONS);

  return (
    <div className="picker" ref={wrapRef}>
      <div className={`picker-field ${invalid ? "invalid" : ""}`}>
        <input
          value={open ? query : selected?.name || ""}
          placeholder={loading ? "Yükleniyor…" : placeholder}
          onFocus={() => { setOpen(true); setQuery(""); }}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
          aria-label={placeholder}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
        />
        {selected && !open
          ? <button type="button" onClick={() => onPick("")} aria-label="Seçimi temizle"><FiX /></button>
          : <FiChevronDown aria-hidden="true" />}
      </div>
      {open && (
        <ul className="picker-list" role="listbox" id={listId}>
          {shown.map((o) => (
            <li key={String(o.id)}>
              <button type="button" role="option" aria-selected={String(o.id) === String(selectedId)}
                className={String(o.id) === String(selectedId) ? "on" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onPick(o.id); setOpen(false); }}>
                {o.name}
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="muted p-2">Eşleşen seçenek yok.</li>}
          {matched.length > shown.length && <li className="muted p-2 small">İlk {shown.length} sonuç gösteriliyor. Aramayı daraltın.</li>}
        </ul>
      )}
    </div>
  );
}

function CategoryAttributesEditor({
  marketplace,
  categoryId,
  value = [],
  onChange,
  requiredOnly = false,
  onMissingChange,
}) {
  const [attributes, setAttributes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showOptional, setShowOptional] = useState(false);
  const [loadedValues, setLoadedValues] = useState({});
  const [loadingAttrIds, setLoadingAttrIds] = useState({});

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
    return <p className="muted small mb-0">Zorunlu özellikleri görmek için önce bir kategori seçin.</p>;
  }

  const visibleAttrs = showOptional ? attributes : requiredAttrs;
  const filledCount = requiredAttrs.length - missingRequiredNames.length;

  return (
    <div className="attr-editor">
      <div className="attr-head">
        <span className={`tag ${missingRequiredNames.length ? "tag-amber" : "tag-green"}`}>
          {requiredAttrs.length ? `${filledCount} / ${requiredAttrs.length} zorunlu alan dolu` : "Zorunlu alan yok"}
        </span>
        <span className="attr-head-actions">
          {!requiredOnly && optionalAttrs.length > 0 && (
            <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setShowOptional((p) => !p)}>
              {showOptional ? "Yalnızca zorunlular" : `Opsiyonel alanlar (${optionalAttrs.length})`}
            </button>
          )}
          <button type="button" className="icon-btn sm" disabled={loading} onClick={() => loadAttributes(true)} title="Pazaryerinden yeniden çek" aria-label="Özellikleri yenile">
            <FiRefreshCw className={loading ? "spin" : ""} />
          </button>
        </span>
      </div>

      {error && <div className="error-box" role="alert">{error}</div>}
      {loading && !attributes.length && <p className="muted small mb-0">Özellikler yükleniyor…</p>}
      {!loading && !error && visibleAttrs.length === 0 && <p className="muted small mb-0">Bu kategori için ek zorunlu özellik yok.</p>}

      <div className="attr-rows">
        {visibleAttrs.map((attr) => {
          const attrKey = String(attr.id);
          const entry = getCurrentEntry(attr.id);
          const filled = isEntryFilled(entry);
          const missing = attr.required && !filled;
          const options = loadedValues[attrKey] || attr.values || [];
          const hasOptions = options.length > 0;

          return (
            <div key={attrKey} className={`attr-row ${missing ? "missing" : ""}`}>
              <div className="attr-label">
                <span>{attr.name}</span>
                {attr.required && (filled ? <FiCheck className="ok" aria-label="Dolu" /> : <small className="text-red">Zorunlu</small>)}
              </div>
              <div className="attr-control">
                {hasOptions ? (
                  <OptionPicker
                    options={options}
                    selectedId={entry?.valueId}
                    placeholder={`${attr.name} seçin${options.length > 15 ? ` (${options.length} seçenek)` : ""}`}
                    invalid={missing}
                    onPick={(id) => updateEntry(attr.id, { valueId: id === "" ? "" : marketplace === MARKETPLACES.TRENDYOL ? Number(id) : id })}
                  />
                ) : attr.needsValueFetch && !loadedValues[attrKey] ? (
                  <button type="button" className="btn btn-sm btn-outline-secondary" disabled={Boolean(loadingAttrIds[attrKey])} onClick={() => fetchValuesForAttr(attr.id)}>
                    {loadingAttrIds[attrKey] ? "Yükleniyor…" : "Seçenekleri getir"}
                  </button>
                ) : (
                  <input
                    className="form-control form-control-sm"
                    placeholder={attr.allowCustom ? `${attr.name} değerini yazın` : "Değer girin"}
                    value={entry?.customValue ?? entry?.valueId ?? ""}
                    onChange={(e) => updateEntry(attr.id, { customValue: e.target.value })}
                  />
                )}
                {hasOptions && attr.allowCustom && (
                  <input
                    className="form-control form-control-sm mt-1"
                    placeholder="veya listede yoksa özel değer yazın"
                    value={entry?.customValue ?? ""}
                    onChange={(e) => updateEntry(attr.id, { customValue: e.target.value, valueId: e.target.value ? undefined : entry?.valueId })}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default CategoryAttributesEditor;
