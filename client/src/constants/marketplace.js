export const MARKETPLACES = {
  TRENDYOL: "trendyol",
  HEPSIBURADA: "hepsiburada",
};

export const MARKETPLACE_META = {
  trendyol: {
    key: "trendyol",
    label: "Trendyol",
    shortLabel: "TY",
    color: "#f27a1a",
  },
  hepsiburada: {
    key: "hepsiburada",
    label: "Hepsiburada",
    shortLabel: "HB",
    color: "#ff6000",
  },
};

export const LISTING_STATUS_META = {
  none: {
    label: "Yok",
    bg: "light",
    text: "dark",
    description: "Bu pazaryerinde henüz kayıt yok",
  },
  draft: {
    label: "Taslak",
    bg: "secondary",
    text: "white",
    description: "Ayarlar kaydedildi, henüz gönderilmedi",
  },
  submitting: {
    label: "Gönderiliyor",
    bg: "info",
    text: "dark",
    description: "Pazaryeri kuyruğunda işleniyor",
  },
  pending_approval: {
    label: "Onayda",
    bg: "warning",
    text: "dark",
    description: "Pazaryeri onayı bekleniyor",
  },
  active: {
    label: "Aktif",
    bg: "success",
    text: "white",
    description: "Pazaryerinde satışta",
  },
  passive: {
    label: "Pasif",
    bg: "dark",
    text: "white",
    description: "Onaylı fakat satışta değil",
  },
  failed: {
    label: "Hata",
    bg: "danger",
    text: "white",
    description: "Gönderim veya doğrulama hatası",
  },
  rejected: {
    label: "Reddedildi",
    bg: "danger",
    text: "white",
    description: "Pazaryeri tarafından reddedildi",
  },
};

export function getStatusMeta(status) {
  if (!status) return LISTING_STATUS_META.none;
  return LISTING_STATUS_META[status] || LISTING_STATUS_META.none;
}

export function extractApiError(error, fallback = "İşlem sırasında bir hata oluştu.") {
  const data = error?.response?.data;
  if (data?.message) {
    if (Array.isArray(data.details) && data.details.length > 0) {
      return `${data.message}: ${data.details.join(" | ")}`;
    }
    return data.message;
  }
  return error?.message || fallback;
}

export const DEFAULT_ORIGIN_OPTIONS = [
  { code: "TR", name: "Türkiye" },
  { code: "DE", name: "Almanya" },
  { code: "CN", name: "Çin" },
  { code: "IT", name: "İtalya" },
  { code: "FR", name: "Fransa" },
  { code: "PL", name: "Polonya" },
  { code: "ES", name: "İspanya" },
  { code: "GB", name: "Birleşik Krallık" },
  { code: "CZ", name: "Çekya" },
  { code: "HU", name: "Macaristan" },
  { code: "AT", name: "Avusturya" },
  { code: "NL", name: "Hollanda" },
  { code: "BE", name: "Belçika" },
  { code: "RO", name: "Romanya" },
  { code: "SK", name: "Slovakya" },
  { code: "SE", name: "İsveç" },
  { code: "CH", name: "İsviçre" },
  { code: "JP", name: "Japonya" },
  { code: "KR", name: "Güney Kore" },
  { code: "TW", name: "Tayvan" },
  { code: "US", name: "ABD" },
  { code: "MX", name: "Meksika" },
  { code: "BR", name: "Brezilya" },
  { code: "IN", name: "Hindistan" },
  { code: "PT", name: "Portekiz" },
  { code: "BG", name: "Bulgaristan" },
  { code: "GR", name: "Yunanistan" },
  { code: "DK", name: "Danimarka" },
  { code: "FI", name: "Finlandiya" },
  { code: "IE", name: "İrlanda" },
  { code: "SI", name: "Slovenya" },
  { code: "RS", name: "Sırbistan" },
  { code: "TH", name: "Tayland" },
  { code: "VN", name: "Vietnam" },
  { code: "ID", name: "Endonezya" },
  { code: "MY", name: "Malezya" },
  { code: "ZA", name: "Güney Afrika" },
  { code: "CA", name: "Kanada" },
];

/**
 * Trendyol ve Hepsiburada kategori özellik yanıtlarını tek bir ortak forma dönüştürür.
 */
export function normalizeCategoryAttributes(marketplace, rawData) {
  if (!rawData) return [];

  if (marketplace === MARKETPLACES.TRENDYOL) {
    const list = Array.isArray(rawData.categoryAttributes)
      ? rawData.categoryAttributes
      : Array.isArray(rawData)
      ? rawData
      : [];

    return list
      .map((item) => {
        const attr = item.attribute || item;
        if (!attr || attr.id === undefined || attr.id === null) return null;
        const values = Array.isArray(item.attributeValues)
          ? item.attributeValues.map((v) => ({ id: v.id, name: v.name }))
          : [];
        return {
          id: attr.id,
          name: attr.name || String(attr.id),
          required: Boolean(item.required),
          allowCustom: Boolean(item.allowCustom),
          multiValue: Boolean(item.multiValue),
          varianter: Boolean(item.varianter),
          slicer: Boolean(item.slicer),
          type: values.length > 0 || !item.allowCustom ? "enum" : "string",
          values,
          needsValueFetch: !Boolean(item.allowCustom) && values.length === 0,
        };
      })
      .filter(Boolean)
      .sort((a, b) => Number(b.required) - Number(a.required));
  }

  // Hepsiburada: { data: { baseAttributes, attributes, variantAttributes } } veya düz dizi
  const dataNode = rawData.data || rawData;
  const combined = Array.isArray(dataNode)
    ? dataNode
    : [
        ...(Array.isArray(dataNode.baseAttributes) ? dataNode.baseAttributes : []),
        ...(Array.isArray(dataNode.attributes) ? dataNode.attributes : []),
        ...(Array.isArray(dataNode.variantAttributes) ? dataNode.variantAttributes : []),
      ];

  // HB'de temel alanlar (merchantSku, Barcode, UrunAdi, Marka, price, stock, Image*, vb.)
  // zaten ana formdan gelir; burada kategoriye özel özellikleri gösteriyoruz.
  const RESERVED_HB_IDS = new Set([
    "merchantSku",
    "VaryantGroupID",
    "Barcode",
    "UrunAdi",
    "UrunAciklamasi",
    "Marka",
    "GarantiSuresi",
    "kg",
    "tax_vat_rate",
    "price",
    "stock",
  ]);

  const seen = new Set();
  const normalized = [];

  for (const item of combined) {
    if (!item || !item.id) continue;
    const idStr = String(item.id);
    if (seen.has(idStr)) continue;
    if (RESERVED_HB_IDS.has(idStr) || /^Image\d+$/i.test(idStr)) continue;
    seen.add(idStr);

    const type = String(item.type || "string").toLowerCase();
    const rawValues = Array.isArray(item.values) ? item.values : [];
    const values = rawValues.map((v) => ({
      id: v.id ?? v.value ?? v.name,
      name: v.value ?? v.name ?? String(v.id ?? ""),
    }));
    normalized.push({
      id: item.id,
      name: item.name || idStr,
      // Görsel (media) alanlarını sunucu ürünün ilk fotoğrafıyla doldurur
      required: Boolean(item.mandatory) && type !== "media",
      allowCustom: type !== "enum",
      multiValue: Boolean(item.multiValue),
      varianter: false,
      slicer: false,
      type,
      values,
      needsValueFetch: type === "enum" && values.length === 0,
    });
  }

  return normalized.sort((a, b) => Number(b.required) - Number(a.required));
}

export const ORDER_STATUS_META = {
  new: { label: "Yeni, onay bekliyor", tag: "tag-red" },
  awaiting_payment: { label: "Ödeme bekleniyor", tag: "tag-gray" },
  preparing: { label: "Hazırlanıyor", tag: "tag-amber" },
  shipped: { label: "Kargoda", tag: "tag-amber" },
  undelivered: { label: "Teslim edilemedi", tag: "tag-red" },
  delivered: { label: "Teslim edildi", tag: "tag-green" },
  cancelled: { label: "İptal", tag: "tag-gray" },
  returned: { label: "İade", tag: "tag-gray" },
  unknown: { label: "Diğer", tag: "tag-gray" },
};

export const ORDER_RANGES = [
  { key: "today", label: "Bugün" },
  { key: "yesterday", label: "Dün" },
  { key: "last7", label: "Son 7 gün" },
  { key: "lastWeek", label: "Geçen hafta" },
  { key: "last30", label: "Son 30 gün" },
  { key: "all", label: "Tümü" },
];
