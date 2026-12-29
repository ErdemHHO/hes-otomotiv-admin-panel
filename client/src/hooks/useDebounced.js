import { useEffect, useState } from "react";

/** Değerin, `delay` ms boyunca değişmeden kalan son hâlini döndürür. */
export function useDebounced(value, delay) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
