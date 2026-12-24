import { useEffect, useState } from "react";
import { getNewOrderCount } from "../api/marketplace";

const POLL_MS = 60 * 1000;
export const ORDERS_CHANGED_EVENT = "marketplace-orders-changed";

/** Onay bekleyen pazaryeri siparişi sayısı. Dakikada bir ve sipariş sayfası yenilenince güncellenir. */
export function useNewOrderCount(enabled) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    const load = () =>
      getNewOrderCount()
        .then((res) => active && setCount(res.data.count))
        .catch(() => {}); // Geçici hata: son bilinen sayı kalır
    load();
    const timer = setInterval(load, POLL_MS);
    window.addEventListener(ORDERS_CHANGED_EVENT, load);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener(ORDERS_CHANGED_EVENT, load);
    };
  }, [enabled]);

  return count;
}
