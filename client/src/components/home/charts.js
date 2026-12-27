import React, { useMemo, useState } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

import { PALETTE, STOCK_HEALTH_META } from "../../utils/palette";
import { compactTl, monthShort, nf, tl } from "../../utils/format";
import { useReducedMotion } from "../../hooks/useReducedMotion";

const AXIS_TICK = { fill: PALETTE.axis, fontSize: 12 };

function TipBox({ title, rows }) {
  return (
    <div className="chart-tip">
      <strong>{title}</strong>
      {rows.map(([label, value, color]) => (
        <div key={label} className="chart-tip-row">
          <span>
            {color && <i style={{ background: color }} />}
            {label}
          </span>
          <b>{value}</b>
        </div>
      ))}
    </div>
  );
}

function ChartFrame({ title, description, actions, children, className = "" }) {
  return (
    <section className={`panel chart-panel ${className}`}>
      <header className="panel-head">
        <div>
          <h3>{title}</h3>
          {description && <p>{description}</p>}
        </div>
        {actions}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}

function GroupToggle({ value, onChange }) {
  return (
    <div className="seg" role="tablist" aria-label="Gruplama">
      {[["category", "Kategori"], ["brand", "Marka"]].map(([key, label]) => (
        <button key={key} role="tab" aria-selected={value === key} className={value === key ? "on" : ""} onClick={() => onChange(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Kategori / marka kırılımı ---------- */
export const BreakdownChart = React.memo(function BreakdownChart({ byCategory, byBrand }) {
  const [by, setBy] = useState("category");
  const reduced = useReducedMotion();

  const rows = useMemo(
    () =>
      (by === "category" ? byCategory : byBrand).map((r) => ({
        ...r,
        profit: Math.max(r.sales - r.cost, 0),
      })),
    [by, byCategory, byBrand]
  );

  return (
    <ChartFrame
      title="Stok değerinin dağılımı"
      description="En yüksek satış değerine sahip 8 grup. Çubuk, maliyet ve beklenen kârdan oluşur."
      actions={
        <GroupToggle value={by} onChange={setBy} />
      }
    >
      <div className="legend">
        <span><i style={{ background: PALETTE.navy }} /> Maliyet</span>
        <span><i style={{ background: PALETTE.blue }} /> Beklenen kâr</span>
      </div>
      <ResponsiveContainer width="100%" height={rows.length * 38 + 24}>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid horizontal={false} stroke={PALETTE.grid} />
          <XAxis type="number" tickFormatter={compactTl} tickCount={5} tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={118} tick={AXIS_TICK} axisLine={false} tickLine={false}
            tickFormatter={(v) => (v.length > 17 ? `${v.slice(0, 16)}…` : v)} />
          <Tooltip
            cursor={{ fill: "rgba(18,48,94,.06)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const r = payload[0].payload;
              return (
                <TipBox
                  title={r.name}
                  rows={[
                    ["Satış değeri", tl.format(r.sales)],
                    ["Maliyet", tl.format(r.cost), PALETTE.navy],
                    ["Beklenen kâr", tl.format(r.sales - r.cost), PALETTE.blue],
                    ["Ürün çeşidi", nf.format(r.count)],
                    ["Stok adedi", nf.format(r.units)],
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="cost" stackId="v" fill={PALETTE.navy} isAnimationActive={!reduced} />
          <Bar dataKey="profit" stackId="v" fill={PALETTE.blue} radius={[0, 3, 3, 0]} isAnimationActive={!reduced} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});

/* ---------- DROP ürünlerin toplam maliyet / site / pazaryeri fiyatları ---------- */
const DROP_PRICE_ROWS = [
  { key: "cost", name: "Maliyet", color: PALETTE.navy },
  { key: "site", name: "Site fiyatı", color: PALETTE.blue },
  { key: "trendyol", name: "Trendyol", color: PALETTE.sky },
  { key: "hepsiburada", name: "Hepsiburada", color: PALETTE.sky },
];

export const DropPriceTotalsChart = React.memo(function DropPriceTotalsChart({ totals, types }) {
  const reduced = useReducedMotion();
  const rows = DROP_PRICE_ROWS.map((r) => ({ ...r, total: totals[r.key] || 0 }));

  return (
    <ChartFrame title="DROP ürünlerin toplam fiyatları"
      description={`${nf.format(types)} DROP ürün çeşidinin birer adetlik toplamı. Pazaryerinde olmayan ürünler varsayılan pazaryeri fiyatıyla hesaplanır.`}>
      <ResponsiveContainer width="100%" height={rows.length * 38 + 24}>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 92, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid horizontal={false} stroke={PALETTE.grid} />
          <XAxis type="number" tickFormatter={compactTl} tickCount={4} tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={118} tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "rgba(18,48,94,.06)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const r = payload[0].payload;
              return (
                <TipBox
                  title={r.name}
                  rows={[
                    ["Toplam", tl.format(r.total), r.color],
                    ["Ürün başına ortalama", tl.format(r.total / types)],
                    ...(r.key === "cost" ? [] : [["Maliyetle farkı", tl.format(r.total - totals.cost)]]),
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="total" radius={[0, 3, 3, 0]} maxBarSize={28} isAnimationActive={!reduced}
            label={{ position: "right", fill: PALETTE.axis, fontSize: 12, formatter: tl.format }}>
            {rows.map((r) => <Cell key={r.key} fill={r.color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});

/* ---------- DROP ürünlerin kategori / marka kırılımı ---------- */
export const DropBreakdownChart = React.memo(function DropBreakdownChart({ byCategory, byBrand }) {
  const [by, setBy] = useState("category");
  const reduced = useReducedMotion();
  const rows = by === "category" ? byCategory : byBrand;

  return (
    <ChartFrame title="DROP ürünlerin dağılımı" description="En çok DROP ürün çeşidi olan 8 grup."
      actions={<GroupToggle value={by} onChange={setBy} />}>
      <ResponsiveContainer width="100%" height={Math.max(rows.length * 38 + 24, 100)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid horizontal={false} stroke={PALETTE.grid} />
          <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={118} tick={AXIS_TICK} axisLine={false} tickLine={false}
            tickFormatter={(v) => (v.length > 17 ? `${v.slice(0, 16)}…` : v)} />
          <Tooltip
            cursor={{ fill: "rgba(18,48,94,.06)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const r = payload[0].payload;
              return (
                <TipBox
                  title={r.name}
                  rows={[
                    ["Ürün çeşidi", nf.format(r.count), PALETTE.blue],
                    ["Ortalama satış fiyatı", tl.format(r.sales / r.count)],
                    ["Ortalama maliyet", tl.format(r.cost / r.count)],
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="count" fill={PALETTE.blue} radius={[0, 3, 3, 0]} maxBarSize={28} isAnimationActive={!reduced}
            label={{ position: "right", fill: PALETTE.axis, fontSize: 11, formatter: nf.format }} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});

/* ---------- Stok sağlığı (halka) ---------- */
export const StockHealthChart = React.memo(function StockHealthChart({ stockHealth }) {
  const reduced = useReducedMotion();
  const total = stockHealth.reduce((sum, s) => sum + s.count, 0);
  const data = stockHealth.filter((s) => s.count > 0);

  return (
    <ChartFrame title="Stok sağlığı" description="Depodaki aktif ürünlerin adet durumuna göre dağılımı.">
      <div className="donut-wrap">
        <div className="donut" role="img" aria-label={`Aktif ${nf.format(total)} ürünün stok dağılımı`}>
          <ResponsiveContainer width="100%" height={190}>
            <PieChart>
              <Pie data={data} dataKey="count" nameKey="key" innerRadius={58} outerRadius={86} paddingAngle={2} stroke="none" isAnimationActive={!reduced}>
                {data.map((s) => <Cell key={s.key} fill={STOCK_HEALTH_META[s.key].color} />)}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const { key, count } = payload[0].payload;
                  return <TipBox title={STOCK_HEALTH_META[key].label} rows={[["Ürün", nf.format(count)], ["Oran", `%${((count / total) * 100).toFixed(1)}`]]} />;
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="donut-center"><b>{nf.format(total)}</b><span>aktif ürün</span></div>
        </div>
        <ul className="legend-list">
          {stockHealth.map((s) => (
            <li key={s.key}>
              <i style={{ background: STOCK_HEALTH_META[s.key].color }} />
              <span>{STOCK_HEALTH_META[s.key].label}<small>{STOCK_HEALTH_META[s.key].hint}</small></span>
              <b>{nf.format(s.count)}</b>
            </li>
          ))}
        </ul>
      </div>
    </ChartFrame>
  );
});

/* ---------- Fiyat aralığı ---------- */
export const PriceBandsChart = React.memo(function PriceBandsChart({
  priceBands, title = "Satış fiyatı aralıkları", description = "Ürünler birim satış fiyatına (₺) göre kaç adet çeşit olarak dağılıyor.",
}) {
  const reduced = useReducedMotion();
  const data = useMemo(
    () => priceBands.map((b) => ({
      label: b.to ? `${nf.format(b.from)}–${nf.format(b.to)}` : `${nf.format(b.from)}+`,
      count: b.count,
    })),
    [priceBands]
  );
  const peak = Math.max(...data.map((d) => d.count));

  return (
    <ChartFrame title={title} description={description}>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 16, right: 4, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke={PALETTE.grid} />
          <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: "rgba(18,48,94,.06)" }}
            content={({ active, payload }) => active && payload?.length
              ? <TipBox title={`${payload[0].payload.label} ₺`} rows={[["Ürün çeşidi", nf.format(payload[0].value)]]} /> : null} />
          <Bar dataKey="count" radius={[3, 3, 0, 0]} isAnimationActive={!reduced} label={{ position: "top", fill: PALETTE.axis, fontSize: 11, formatter: nf.format }}>
            {data.map((d) => <Cell key={d.label} fill={d.count === peak ? PALETTE.navy : PALETTE.blue} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});

/* ---------- Aylık yeni ürün girişi ---------- */
function lastTwelveMonths(monthly) {
  const counts = new Map(monthly.map((m) => [m.month, m.count]));
  const out = [];
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 11);
  for (let i = 0; i < 12; i += 1) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    out.push({ month: key, label: monthShort(key), count: counts.get(key) || 0 });
    d.setMonth(d.getMonth() + 1);
  }
  return out;
}

export const IntakeChart = React.memo(function IntakeChart({ monthly }) {
  const reduced = useReducedMotion();
  const data = useMemo(() => lastTwelveMonths(monthly), [monthly]);
  const sum = data.reduce((s, d) => s + d.count, 0);

  return (
    <ChartFrame title="Yeni ürün girişi" description={`Son 12 ayda ${nf.format(sum)} yeni ürün çeşidi kaydedildi.`}>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="intakeFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PALETTE.blue} stopOpacity={0.28} />
              <stop offset="100%" stopColor={PALETTE.blue} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={PALETTE.grid} />
          <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} interval={0} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip content={({ active, payload }) => active && payload?.length
            ? <TipBox title={payload[0].payload.label} rows={[["Yeni ürün", nf.format(payload[0].value)]]} /> : null} />
          <Area type="monotone" dataKey="count" stroke={PALETTE.navy} strokeWidth={2} fill="url(#intakeFill)" isAnimationActive={!reduced} />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
});
