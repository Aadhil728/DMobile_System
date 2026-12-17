import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

const PwaContext = createContext({ online: true, canInstall: false, installed: false, ios: false, updateReady: false, install: async () => {}, applyUpdate: () => {}, refresh: async () => {} });
export const usePwa = () => useContext(PwaContext);

const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Online state, the install prompt, "a new version is ready", and a hard reload that fetches the latest build. */
export function PwaProvider({ children }) {
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const [installed, setInstalled] = useState(standalone);
  const [prompt, setPrompt] = useState(null);
  const [updateReady, setUpdateReady] = useState(false);
  const update = useRef(null);
  const stopWatching = useRef(null);

  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    const before = event => { event.preventDefault(); setPrompt(event); };
    const done = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener('online', on); window.addEventListener('offline', off);
    window.addEventListener('beforeinstallprompt', before); window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('beforeinstallprompt', before); window.removeEventListener('appinstalled', done); };
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return undefined;
    const checkForUpdate = registration => { if (registration && navigator.onLine !== false) registration.update().catch(() => {}); };
    update.current = registerSW({
      onNeedRefresh: () => setUpdateReady(true),
      onRegisteredSW: (_url, registration) => {
        if (!registration) return;
        checkForUpdate(registration);
        const timer = window.setInterval(() => checkForUpdate(registration), 15 * 60 * 1000);
        // Installed apps stay open for days - look for a new build whenever the app comes back to the front.
        const wake = () => { if (document.visibilityState === 'visible') checkForUpdate(registration); };
        document.addEventListener('visibilitychange', wake);
        window.addEventListener('focus', wake);
        window.addEventListener('online', wake);
        stopWatching.current = () => {
          window.clearInterval(timer);
          document.removeEventListener('visibilitychange', wake);
          window.removeEventListener('focus', wake);
          window.removeEventListener('online', wake);
        };
      },
    });
    return () => { stopWatching.current?.(); stopWatching.current = null; update.current = null; };
  }, []);

  const install = useCallback(async () => {
    if (!prompt) return;
    prompt.prompt();
    await prompt.userChoice.catch(() => {});
    setPrompt(null);
  }, [prompt]);

  // Manual refresh (works in the installed app where there is no browser reload button):
  // when the server is reachable, drop the old service worker + caches first so the very latest build loads.
  const refresh = useCallback(async () => {
    let reachable = false;
    try {
      const response = await fetch(`/index.html?refresh=${Date.now()}`, { cache: 'no-store' });
      reachable = response.ok;
    } catch { reachable = false; }
    if (reachable) {
      try {
        if ('serviceWorker' in navigator) {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations.map(registration => registration.unregister().catch(() => false)));
        }
      } catch { /* reload still works without clearing the worker */ }
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map(key => caches.delete(key).catch(() => false)));
        }
      } catch { /* ignore storage errors */ }
    }
    try { window.location.reload(); } catch { /* fall through to the href reload below */ }
    window.setTimeout(() => { window.location.href = window.location.href; }, 400);
  }, []);

  const applyUpdate = useCallback(() => {
    try { update.current?.(true); } catch { /* ignore and use the hard refresh below */ }
    // If the waiting worker does not take over quickly, force a fresh load anyway.
    window.setTimeout(() => { refresh(); }, 1800);
  }, [refresh]);

  const value = useMemo(() => ({ online, installed, canInstall: Boolean(prompt) && !installed, ios: isIos() && !installed, updateReady, install, applyUpdate, refresh }), [online, installed, prompt, updateReady, install, applyUpdate, refresh]);
  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}
