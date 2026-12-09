import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { useLive } from '../context/LiveContext.jsx';

// Loads `path` and reloads whenever the server signals a change. Old data stays on screen while refreshing.
// Pass { scope: 'master', live: false } for Master Admin screens.
export default function useFetch(path, { scope = 'staff', live = true } = {}) {
  const { tick } = useLive();
  const [state, setState] = useState({ data: null, error: '', loading: !!path });
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!path) return;
    const mine = ++seq.current;
    try {
      const data = await api(path, { scope });
      if (mine === seq.current) setState({ data, error: '', loading: false });
    } catch (e) {
      if (mine === seq.current) setState((s) => ({ ...s, error: e.message, loading: false }));
    }
  }, [path, scope]);

  useEffect(() => {
    if (path) setState((s) => (s.loading ? s : { ...s, loading: true }));
  }, [path]);

  useEffect(() => {
    load();
  }, [load, live ? tick : 0]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...state, reload: load };
}
