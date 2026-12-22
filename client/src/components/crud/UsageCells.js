import React from "react";
import { MARKETPLACE_META } from "../../constants/marketplace";

export function CountTag({ n, unit, zeroHint }) {
  if (n === undefined) return <span className="skeleton" />;
  if (!n) return <span className="tag tag-gray" title={zeroHint}>0 {unit}</span>;
  return <strong>{n} <span className="muted fw-normal">{unit}</span></strong>;
}

/** Bir kategori/marka hangi pazaryerinde eşleşmiş? */
export function MappingChips({ mapped }) {
  return (
    <div className="mp-chips">
      {Object.values(MARKETPLACE_META).map((m) => {
        const n = mapped?.[m.key];
        return (
          <span key={m.key} className={`mp-chip static ${n ? "st-active" : "st-none"}`} title={n ? `${m.label}: eşleşmiş` : `${m.label}: eşleşmemiş`}>
            <b>{m.shortLabel}</b>
            <span>{n ? "Eşleşti" : "Yok"}</span>
          </span>
        );
      })}
    </div>
  );
}
