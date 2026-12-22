import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Veri çekme kancası. `fetcher` bir axios cevabı döndüren fonksiyondur.
 * Bileşen kapanırsa ya da `deps` değişirse eski cevap yok sayılır (yarış durumu yok).
 */
export function useApi(fetcher, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    Promise.resolve(fetcherRef.current())
      .then((res) => active && setState({ data: res.data, error: null, loading: false }))
      .catch((error) => active && setState({ data: null, error, loading: false }));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
