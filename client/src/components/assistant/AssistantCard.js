import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FiCheck, FiExternalLink, FiImage, FiX } from "react-icons/fi";
import { confirmAssistantAction } from "../../api/assistant";
import { tl } from "../../utils/format";

function Lines({ lines }) {
  if (!lines?.length) return null;
  return <ul className="as-lines">{lines.map((line) => <li key={line}>{line}</li>)}</ul>;
}

function ProductCard({ card }) {
  return (
    <div className="as-card">
      <div className="as-product">
        {card.image ? <img src={card.image} alt="" /> : <span className="as-noimg"><FiImage size={20} aria-hidden="true" /></span>}
        <div>
          <Link to={`/urunler/${encodeURIComponent(card.slug)}`}>{card.title}</Link>
          <div className="muted">{card.stockCode} · {card.stock} adet</div>
          <strong>{tl.format(card.sellingPrice)}</strong>
          {card.costPrice ? <span className="muted"> · maliyet {tl.format(card.costPrice)}</span> : null}
        </div>
      </div>
      <Lines lines={card.lines} />
      {card.marketplaces?.length > 0 && (
        <ul className="as-markets">
          {card.marketplaces.map((m) => (
            <li key={m.marketplace} className={m.ok ? "is-ok" : "is-bad"}>
              {m.ok ? <FiCheck aria-hidden="true" /> : <FiX aria-hidden="true" />}
              <span><strong>{m.label}:</strong> {m.text}</span>
            </li>
          ))}
        </ul>
      )}
      {card.links?.length > 0 && (
        <div className="as-links">
          <span className="muted">Fotoğraf ara:</span>
          {card.links.map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noreferrer">{l.label} <FiExternalLink size={12} aria-hidden="true" /></a>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductList({ card }) {
  return (
    <div className="as-card">
      <ul className="as-list">
        {card.items.map((p) => (
          <li key={p.stockCode}>
            <Link to={`/urunler/${encodeURIComponent(p.slug)}`}>{p.title}</Link>
            <span className="muted">{p.stockCode} · {p.stock} adet · {tl.format(p.sellingPrice)}</span>
          </li>
        ))}
      </ul>
      {card.total > card.items.length && <div className="muted">{card.total} üründen ilk {card.items.length} tanesi</div>}
    </div>
  );
}

function ConfirmCard({ card, chatId, onResolved }) {
  const [busy, setBusy] = useState(false);
  const decide = async (approve) => {
    setBusy(true);
    try {
      const { data } = await confirmAssistantAction(chatId, card.actionId, approve);
      onResolved({ ok: data.ok, lines: data.lines });
    } catch (error) {
      onResolved({ ok: false, lines: [error.response?.data?.message || "Yanıt alınamadı. Tekrar istemeden önce sonucu panelden kontrol edin."] });
    }
  };
  return (
    <div className="as-card as-confirm">
      <strong>{card.title}</strong>
      <Lines lines={card.lines} />
      {card.outcome ? (
        <div className={`as-outcome ${card.outcome.ok ? "" : "is-bad"}`} role="status"><Lines lines={card.outcome.lines} /></div>
      ) : (
        <div className="as-actions">
          <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => decide(true)}>{busy ? "Yapılıyor…" : card.confirmLabel}</button>
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => decide(false)}>Vazgeç</button>
        </div>
      )}
    </div>
  );
}

function AssistantCard({ card, chatId, onResolved }) {
  if (card.type === "product") return <ProductCard card={card} />;
  if (card.type === "products") return <ProductList card={card} />;
  if (card.type === "confirm") return <ConfirmCard card={card} chatId={chatId} onResolved={onResolved} />;
  return <div className="as-card"><Lines lines={card.lines} /></div>;
}

export default AssistantCard;
