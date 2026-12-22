import React from "react";

function Notice({ tone = "info", title, children }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === "danger" ? "alert" : "status"}>
      {title && <strong>{title}</strong>}
      {children && <p className="mb-0">{children}</p>}
    </div>
  );
}

export default Notice;
