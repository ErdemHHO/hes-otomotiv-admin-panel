import React from "react";
import { LISTING_STATUS_META, MARKETPLACE_META } from "../../constants/marketplace";

function MarketplaceChip({ mp, status, onClick }) {
  const meta = MARKETPLACE_META[mp];
  const label = status ? LISTING_STATUS_META[status]?.label : "Gönderilmedi";
  const short = status ? label : "Yok";
  return (
    <button
      type="button"
      className={`mp-chip st-${status || "none"}`}
      onClick={onClick}
      title={`${meta.label}: ${label}`}
      aria-label={`${meta.label}: ${label}. Ayrıntıyı aç`}
    >
      <b>{meta.shortLabel}</b>
      <span>{short}</span>
    </button>
  );
}

export default React.memo(MarketplaceChip);
