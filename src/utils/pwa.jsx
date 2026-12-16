import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

const PwaContext = createContext({ online: true, canInstall: false, installed: false, ios: false, updateReady: false, install: async () => {}, applyUpdate: () => {} });
export const usePwa = () => useContext(PwaContext);

const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Online state, the install prompt, and "a new version is ready" for the installed app. */
export function PwaProvider({ children }) {
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const [installed, setInstalled] = useState(standalone);
  const [prompt, setPrompt] = useState(null);
  const [updateReady, setUpdateReady] = useState(false);
  const update = useRef(null);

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
    update.current = registerSW({
      onNeedRefresh: () => setUpdateReady(true),
      onRegisteredSW: (_url, registration) => { if (registration) window.setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000); },
    });
    return undefined;
  }, []);

  const install = useCallback(async () => {
    if (!prompt) return;
    prompt.prompt();
    await prompt.userChoice.catch(() => {});
    setPrompt(null);
  }, [prompt]);
  const applyUpdate = useCallback(() => update.current?.(true), []);

  const value = useMemo(() => ({ online, installed, canInstall: Boolean(prompt) && !installed, ios: isIos() && !installed, updateReady, install, applyUpdate }), [online, installed, prompt, updateReady, install, applyUpdate]);
  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}
