import React from "react";

function Thumb({ src, alt }) {
  if (!src) return <span className="thumb thumb-empty" aria-hidden="true" />;
  return <img className="thumb" src={src} alt={alt} loading="lazy" width="40" height="40" />;
}

export default React.memo(Thumb);
