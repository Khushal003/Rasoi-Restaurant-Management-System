import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the browser talks to Vite, which forwards API and realtime traffic to the backend.
// Because the phone only ever talks to Vite (same origin), the app works from any LAN address without
// hardcoding an IP: `host: true` makes Vite listen on all network interfaces, and the proxy target stays on
// localhost because Vite and the API both run on the same laptop.
const proxy = {
  '/api': 'http://localhost:5000',
  '/socket.io': { target: 'http://localhost:5000', ws: true },
};

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // listen on 0.0.0.0 so devices on the same Wi-Fi can open http://<laptop-ip>:5173
    port: 5173,
    proxy,
  },
  preview: { host: true, port: 4173, proxy }, // same behaviour for `npm run preview` (production build)
});
