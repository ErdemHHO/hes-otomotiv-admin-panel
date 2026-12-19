export const nf = new Intl.NumberFormat("tr-TR");

export const tl = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  maximumFractionDigits: 0,
});

const oneDecimal = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

export const compactTl = (value) => {
  const abs = Math.abs(value);
  if (abs >= 1e6) return `₺${oneDecimal.format(value / 1e6)} milyon`;
  if (abs >= 1e3) return `₺${oneDecimal.format(value / 1e3)} bin`;
  return `₺${value}`;
};

export const percent = (value, digits = 0) =>
  `%${(value * 100).toLocaleString("tr-TR", { maximumFractionDigits: digits })}`;

export const monthShort = (yearMonth) =>
  new Date(`${yearMonth}-01T00:00:00`).toLocaleDateString("tr-TR", { month: "short" });

export const dateTime = (value) =>
  new Date(value).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });
