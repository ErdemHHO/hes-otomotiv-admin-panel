import React from "react";
import { Badge } from "react-bootstrap";
import { getStatusMeta } from "../../constants/marketplace";

function StatusBadge({ status, onClick, className = "" }) {
  const meta = getStatusMeta(status);
  const clickableStyle = onClick ? { cursor: "pointer" } : undefined;

  return (
    <Badge
      bg={meta.bg}
      text={meta.text}
      className={`border ${className}`}
      style={clickableStyle}
      title={meta.description}
      onClick={onClick}
    >
      {meta.label}
    </Badge>
  );
}

export default StatusBadge;
