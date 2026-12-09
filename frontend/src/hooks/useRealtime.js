import { useEffect, useRef } from 'react';
import { getRealtimeSocket } from '../services/socket.js';

// Calls `refetch` when any named event arrives, when the socket (re)connects, and on a slow timer.
// The timer is a REST fallback. Screens always reload authoritative data from the server, never from event payloads.
export function useRealtime(eventNames, refetch, { fallbackMs = 30000 } = {}) {
  const latest = useRef(refetch);
  latest.current = refetch;
  const key = eventNames.join('|');

  useEffect(() => {
    const run = () => latest.current?.();
    const names = key.split('|');
    const socket = getRealtimeSocket();

    names.forEach((name) => socket?.on(name, run));
    socket?.on('connect', run);
    const timer = setInterval(run, fallbackMs);

    return () => {
      names.forEach((name) => socket?.off(name, run));
      socket?.off('connect', run);
      clearInterval(timer);
    };
  }, [key, fallbackMs]);
}
