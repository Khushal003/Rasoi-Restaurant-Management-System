import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';
import { getToken, SOCKET_URL } from '../services/api.js';

const LiveContext = createContext({ tick: 0, connected: false, subscribe: () => () => {} });

// The backend sends a "sync" signal whenever restaurant data changes. Bumping `tick` makes every useFetch
// refetch, so screens always show the server's state. Named events (order:ready, order:new, payment:success)
// can be listened to with subscribe().
export function LiveProvider({ children }) {
  const { user } = useAuth();
  const [tick, setTick] = useState(0);
  const [connected, setConnected] = useState(false);
  const handlers = useRef(new Map());
  const timer = useRef(null);

  const bump = useCallback(() => {
    clearTimeout(timer.current); // coalesce bursts of events into one refetch
    timer.current = setTimeout(() => setTick((t) => t + 1), 200);
  }, []);

  const authed = !!user && !user.mustChangePassword;
  useEffect(() => {
    if (!authed) return undefined;
    const socket = io(SOCKET_URL, { auth: { token: getToken() }, transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      setConnected(true);
      bump(); // refresh on (re)connect to recover anything missed while offline
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('sync', bump);
    socket.onAny((event, ...args) => handlers.current.get(event)?.forEach((fn) => fn(...args)));
    return () => {
      clearTimeout(timer.current);
      socket.disconnect();
      setConnected(false);
    };
  }, [authed, bump]);

  const subscribe = useCallback((event, fn) => {
    const set = handlers.current.get(event) || new Set();
    set.add(fn);
    handlers.current.set(event, set);
    return () => set.delete(fn);
  }, []);

  const value = useMemo(() => ({ tick, connected, subscribe }), [tick, connected, subscribe]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export const useLive = () => useContext(LiveContext);
