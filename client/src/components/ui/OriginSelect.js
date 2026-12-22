import React from "react";
import { DEFAULT_ORIGIN_OPTIONS } from "../../constants/marketplace";

/** Ülke (menşei) seçici. Listede olmayan bir kod kayıtlıysa kaybolmaz. */
function OriginSelect({ value, onChange, options = DEFAULT_ORIGIN_OPTIONS, emptyLabel = "Belirtilmemiş", ...rest }) {
  const known = options.some((o) => o.code === value);
  return (
    <select className="form-select" value={value || ""} onChange={(e) => onChange(e.target.value)} {...rest}>
      <option value="">{emptyLabel}</option>
      {value && !known && <option value={value}>{value}</option>}
      {options.map((o) => <option key={o.code} value={o.code}>{o.name} ({o.code})</option>)}
    </select>
  );
}

export default OriginSelect;
