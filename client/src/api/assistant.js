import { API } from "./index";

export const getAssistantStatus = () => API.get("/api/assistant/status");

export const confirmAssistantAction = (chatId, actionId, approve) =>
  API.post("/api/assistant/confirm", { chatId, actionId, approve });

/**
 * Mesajı gönderir; sunucu yanıtı satır satır JSON olarak akıttığı için axios yerine fetch kullanılır.
 * Bağlantı yanıt bitmeden koparsa `retryable` hata fırlatır; aynı messageId ile tekrar göndermek güvenlidir.
 */
export async function sendAssistantMessage({ chatId, messageId, text, image }, onEvent) {
  const body = new FormData();
  body.append("chatId", chatId);
  body.append("messageId", messageId);
  body.append("text", text);
  if (image) body.append("image", image);

  const lost = () => Object.assign(new Error("Bağlantı koptu. İşlem sunucuda sürüyor olabilir."), { retryable: true });
  const { token } = JSON.parse(localStorage.getItem("adminProfile")) || {};
  let response;
  try {
    response = await fetch(`${API.defaults.baseURL}/api/assistant/message`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body,
    });
  } catch {
    throw lost();
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw Object.assign(new Error(data.message || "Mesaj gönderilemedi."), { retryable: response.status === 409 });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;
  for (;;) {
    const { value, done } = await reader.read().catch(() => {
      throw lost();
    });
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = done ? "" : lines.pop();
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.type === "reply" || event.type === "error") finished = true;
      onEvent(event);
    }
    if (done) break;
  }
  if (!finished) throw lost();
}
