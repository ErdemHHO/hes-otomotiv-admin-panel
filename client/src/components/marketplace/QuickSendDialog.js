import React, { useCallback, useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-toastify";
import { FiSend } from "react-icons/fi";
import * as mpApi from "../../api/marketplace.js";
import { extractApiError, MARKETPLACE_META, DEFAULT_ORIGIN_OPTIONS } from "../../constants/marketplace";
import { tl } from "../../utils/format";

const ORIGIN_SOURCE = { listing: "bu ürüne özel", brand: "markadan", category: "kategoriden" };

/**
 * Tek tuşla gönderim: sunucunun otomatik doldurduğu değerleri özetler.
 * Her şey hazırsa tek tıkla gönderir, eksik varsa nedenini söyler ve ayrıntı çekmecesine yönlendirir.
 */
function QuickSendDialog({ show, product, marketplace, onClose, onEdit, onDone }) {
  const meta = MARKETPLACE_META[marketplace] || {};
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setState({ loading: true, data: null, error: "" });
    try {
      const res = await mpApi.previewProductListing(product._id, marketplace);
      setState({ loading: false, data: res.data, error: "" });
    } catch (err) {
      setState({ loading: false, data: null, error: extractApiError(err, "Ürün kontrol edilemedi.") });
    }
  }, [product, marketplace]);

  useEffect(() => { if (show && product) load(); }, [show, product, load]);

  const send = async () => {
    setSending(true);
    try {
      const res = await mpApi.publishProductListing(product._id, marketplace);
      toast.success(res.data?.message || `${meta.label}'a gönderildi.`);
      onDone?.();
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, "Gönderim başarısız."));
      onDone?.();
      load();
    } finally {
      setSending(false);
    }
  };

  const d = state.data;
  const s = d?.effectiveSettings || {};
  const ready = d?.valid;
  const originName = DEFAULT_ORIGIN_OPTIONS.find((o) => o.code === s.origin)?.name;
  const photoCount = (s.customImages?.length || 0) || product?.image_urls?.length || 0;
  const rows = d ? [
    ["Kategori", s.categoryName || (s.categoryId ? `#${s.categoryId}` : "—")],
    ["Marka", s.brandName || "—"],
    ["Menşei", s.origin ? `${originName || s.origin}${s.originSource ? ` (${ORIGIN_SOURCE[s.originSource]})` : ""}` : "—"],
    [`${meta.label} satış fiyatı`, `${tl.format(s.salePrice || 0)} (sitede ${tl.format(s.sitePrice || 0)})`],
    ["Stok", s.quantity],
    ["Fotoğraf", `${photoCount} adet${s.customImages?.length ? " (özel)" : ""}`],
  ] : [];

  return (
    <Modal show={show} onHide={sending ? undefined : onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title as="h5">{meta.label}'a gönder</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="mb-2"><strong>{product?.name}</strong> <span className="muted mono">{product?.stockCode}</span></p>
        {state.loading && <p className="muted">Hazırlık kontrol ediliyor…</p>}
        {state.error && <div className="notice notice-danger" role="alert">{state.error}</div>}
        {d && (
          <>
            <dl className="quick-summary">
              {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {ready ? (
              <p className="muted small mb-0">Değerler sitedeki ürün bilgisi, marka/kategori eşleşmeleri ve en düşük fiyat kuralından otomatik dolduruldu. Değiştirmek için "Düzenle"yi kullanın.</p>
            ) : (
              <div className="notice notice-warning" role="alert">
                <strong>Tek tuşla gönderilemiyor, şunlar eksik:</strong>
                <ul className="mb-0 mt-1">{d.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
              </div>
            )}
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn btn-outline-secondary" onClick={() => { onClose(); onEdit(product, marketplace); }} disabled={sending}>
          Düzenle
        </button>
        <button type="button" className="btn btn-primary" onClick={send} disabled={!ready || sending || state.loading} autoFocus>
          <FiSend aria-hidden="true" /> {sending ? "Gönderiliyor…" : `${meta.label}'a gönder`}
        </button>
      </Modal.Footer>
    </Modal>
  );
}

export default QuickSendDialog;
