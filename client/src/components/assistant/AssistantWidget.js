import React, { useEffect, useRef, useState } from "react";
import { FiEdit, FiImage, FiSend, FiX } from "react-icons/fi";
import { getAssistantStatus, sendAssistantMessage } from "../../api/assistant";
import AssistantCard from "./AssistantCard";
import "../../stylesheet/assistant.css";

const EXAMPLES = [
  "13717810745 wender parts stok 3 maliyet 3500 kaydet",
  "Stoğu biten Wender ürünleri hangileri?",
  "Bugün kaç sipariş var?",
];
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

// crypto.randomUUID yalnızca https ve localhost'ta var
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

function SparkIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M11 3l1.9 5.6a3 3 0 0 0 1.9 1.9L20.500 12.400l-5.700 1.900a3 3 0 0 0-1.900 1.900L11 21.800l-1.900-5.600a3 3 0 0 0-1.900-1.900L1.500 12.400l5.700-1.900a3 3 0 0 0 1.900-1.900z" />
      <path d="M19 1.500l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z" />
    </svg>
  );
}

function restore(storageKey) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (saved?.chatId) return saved;
  } catch {
    // bozuk kayıt: yeni sohbet
  }
  return { chatId: newId(), items: [] };
}

function AssistantWidget({ storageKey }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(null);
  const [chat, setChat] = useState(() => restore(storageKey));
  const [text, setText] = useState("");
  const [image, setImage] = useState(null);
  const [progress, setProgress] = useState("");
  const [failed, setFailed] = useState(null);
  const [notice, setNotice] = useState("");
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const fabRef = useRef(null);
  const endRef = useRef(null);
  const busy = Boolean(progress);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({
        chatId: chat.chatId,
        items: chat.items.slice(-60).map(({ preview, ...item }) => item),
      }));
    } catch {
      // depolama doluysa sohbet yalnızca bu sekmede kalır
    }
  }, [chat, storageKey]);

  useEffect(() => {
    if (!open || status) return;
    getAssistantStatus().then(({ data }) => setStatus(data)).catch(() => setStatus(null));
  }, [open, status]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: "end" });
  }, [open, chat.items, progress, failed]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const add = (item) => setChat((c) => ({ ...c, items: [...c.items, { id: newId(), ...item }] }));

  const close = () => {
    setOpen(false);
    fabRef.current?.focus();
  };

  const attach = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setNotice("Yalnızca fotoğraf eklenebilir.");
    if (file.size > MAX_IMAGE_BYTES) return setNotice("Fotoğraf en fazla 20 MB olabilir.");
    setNotice("");
    return setImage({ file, preview: URL.createObjectURL(file) });
  };

  const deliver = async (message) => {
    setFailed(null);
    setProgress("Gönderiliyor…");
    try {
      await sendAssistantMessage(message, (event) => {
        if (event.type === "progress") setProgress(event.text);
        else if (event.type === "card") add({ role: "card", card: event.card });
        else add({ role: event.type === "error" ? "error" : "assistant", text: event.text });
      });
    } catch (error) {
      // Aynı kimlikle tekrar gönderilir; sunucu işlemi ikinci kez yapmaz
      if (error.retryable) setFailed({ message, text: error.message });
      else add({ role: "error", text: error.message });
    } finally {
      setProgress("");
    }
  };

  const submit = (event) => {
    event?.preventDefault();
    const value = text.trim();
    if (busy || failed || (!value && !image)) return;
    add({ role: "user", text: value, preview: image?.preview, hasImage: Boolean(image) });
    setText("");
    setImage(null);
    deliver({ chatId: chat.chatId, messageId: newId(), text: value, image: image?.file });
  };

  const retry = () => {
    // Kopmadan önce gelen kartlar tekrar akacağı için son mesajdan sonrası temizlenir
    setChat((c) => ({ ...c, items: c.items.slice(0, c.items.map((i) => i.role).lastIndexOf("user") + 1) }));
    deliver(failed.message);
  };

  const reset = () => {
    setChat({ chatId: newId(), items: [] });
    setFailed(null);
    inputRef.current?.focus();
  };

  const resolve = (id, outcome) => setChat((c) => ({
    ...c, items: c.items.map((i) => (i.id === id ? { ...i, card: { ...i.card, outcome } } : i)),
  }));

  return (
    <>
      {!open && (
        <button ref={fabRef} type="button" className="as-fab" onClick={() => setOpen(true)} aria-label="Yapay zeka asistanını aç" title="Yapay zeka asistanı">
          <SparkIcon size={26} />
        </button>
      )}
      {open && (
        <section
          className="as-panel"
          aria-label="Yapay zeka asistanı"
          onKeyDown={(e) => e.key === "Escape" && close()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); attach(e.dataTransfer.files[0]); }}
        >
          <header className="as-head">
            <SparkIcon size={20} />
            <h2>Asistan</h2>
            <button type="button" className="icon-btn ms-auto" onClick={reset} disabled={busy} aria-label="Yeni sohbet" title="Yeni sohbet"><FiEdit size={18} /></button>
            <button type="button" className="icon-btn" onClick={close} aria-label="Asistanı kapat"><FiX size={20} /></button>
          </header>

          <div className="as-body" aria-live="polite">
            {status?.configured === false && <div className="as-msg is-error">Asistan kapalı: sunucuda GEMINI_API_KEY tanımlı değil.</div>}
            {status?.configured && !status.marketplaceEnabled && <div className="as-hint">Pazaryerine gönderim bu ortamda kapalı; ürünler yalnızca siteye eklenir.</div>}
            {chat.items.length === 0 && (
              <div className="as-empty">
                <p>Ürün ekleyin, stok veya fiyat değiştirin, soru sorun. Fotoğrafı buraya yapıştırabilirsiniz.</p>
                {EXAMPLES.map((example) => (
                  <button key={example} type="button" onClick={() => { setText(example); inputRef.current?.focus(); }}>{example}</button>
                ))}
              </div>
            )}
            {chat.items.map((item) => (item.role === "card" ? (
              <AssistantCard key={item.id} card={item.card} chatId={chat.chatId} onResolved={(outcome) => resolve(item.id, outcome)} />
            ) : (
              <div key={item.id} className={`as-msg is-${item.role}`}>
                {item.preview ? <img src={item.preview} alt="Eklenen fotoğraf" /> : item.hasImage && <span className="muted">[fotoğraf]</span>}
                {item.text}
              </div>
            )))}
            {busy && <div className="as-progress" role="status"><span className="as-dot" aria-hidden="true" />{progress}</div>}
            {failed && (
              <div className="as-msg is-error" role="alert">
                {failed.text}
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={retry}>Sonucu al</button>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form className="as-form" onSubmit={submit}>
            {notice && <div className="as-notice" role="alert">{notice}</div>}
            {image && (
              <div className="as-attach">
                <img src={image.preview} alt="Eklenecek fotoğraf" />
                <button type="button" className="icon-btn" onClick={() => setImage(null)} aria-label="Fotoğrafı kaldır"><FiX size={16} /></button>
              </div>
            )}
            <div className="as-input">
              <button type="button" className="icon-btn" onClick={() => fileRef.current?.click()} aria-label="Fotoğraf ekle" title="Fotoğraf ekle"><FiImage size={20} /></button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { attach(e.target.files[0]); e.target.value = ""; }} />
              <textarea
                ref={inputRef}
                rows={2}
                maxLength={2000}
                value={text}
                placeholder="OEM, marka, stok ve maliyet yazın…"
                aria-label="Asistana mesaj"
                onChange={(e) => setText(e.target.value)}
                onPaste={(e) => {
                  const file = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
                  if (file) { e.preventDefault(); attach(file); }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
                }}
              />
              <button type="submit" className="btn btn-primary as-send" disabled={busy || Boolean(failed) || (!text.trim() && !image)} aria-label="Gönder"><FiSend size={18} /></button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}

export default AssistantWidget;
