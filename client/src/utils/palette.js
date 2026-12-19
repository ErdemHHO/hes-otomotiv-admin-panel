// Grafik renkleri: BMW M şeridinden esinlenen lacivert-mavi ailesi + logo kırmızısı.
export const PALETTE = {
  navy: "#12305E",
  blue: "#2F6FD0",
  sky: "#9DC1F0",
  red: "#D8261B",
  amber: "#D9930D",
  green: "#2E8B57",
  grid: "#DDE1E6",
  axis: "#5B6470",
};

export const STOCK_HEALTH_META = {
  negative: { label: "Eksi stok", hint: "Kayıt hatası olabilir", color: PALETTE.red },
  out: { label: "Tükendi", hint: "Stok 0", color: PALETTE.amber },
  low: { label: "Az", hint: "1–3 adet", color: PALETTE.sky },
  ok: { label: "Yeterli", hint: "4–20 adet", color: PALETTE.blue },
  high: { label: "Bol", hint: "21+ adet", color: PALETTE.navy },
};

export const LISTING_STATUS_COLORS = {
  active: PALETTE.green,
  pending_approval: PALETTE.amber,
  submitting: PALETTE.sky,
  passive: "#8A94A3",
  draft: "#C3C9D2",
  failed: PALETTE.red,
  rejected: "#8E1B13",
};
