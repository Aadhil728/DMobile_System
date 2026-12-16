import React, { useEffect, useRef, useState } from 'react';
import { ArrowsClockwise, Camera, CheckCircle, SpeakerHigh, SpeakerSlash, Warning, X } from '@phosphor-icons/react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Backdrop, Dialog } from './Modal';
import { beep } from '../utils/barcode';
import { btnPrimary, btnSecondary, cx, iconBtn } from '../ui';

const FORMATS = [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.QR_CODE, BarcodeFormat.DATA_MATRIX];

// Beep on/off is remembered on this device. Default is on.
const SOUND_KEY = 'dmobile.scan.sound';
const readSound = () => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } };

function friendly(error) {
  const name = error?.name || '';
  if (!window.isSecureContext) return 'The camera only works on https:// or localhost. Open the app through a secure address.';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Camera permission was denied. Allow it in the browser address bar, then try again.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found on this device.';
  if (name === 'NotReadableError') return 'The camera is busy in another app or tab. Close it and try again.';
  return 'Could not start the camera.';
}

/**
 * Live camera that reads barcodes / QR codes. Calls onScan(code) once per read
 * (the same code is ignored for 1.5s so one barcode is not counted many times).
 */
export function CameraView({ onScan, className = '', paused = false }) {
  const video = useRef(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [flash, setFlash] = useState(0);
  const [sound, setSound] = useState(readSound);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const toggleSound = () => setSound(on => { try { localStorage.setItem(SOUND_KEY, on ? 'off' : 'on'); } catch { /* optional */ } return !on; });

  useEffect(() => {
    if (paused) return undefined;
    let controls; let cancelled = false; let last = { code: '', at: 0 }; let pending = { code: '', hits: 0 };
    setError(''); setReady(false);
    const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, FORMATS], [DecodeHintType.TRY_HARDER, true]]);
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 80 });
    (async () => {
      try {
        // Wait a tick: React dev mode mounts, unmounts and re-mounts at once, and only the last mount may open the camera.
        await Promise.resolve();
        if (cancelled) return;
        // Ask for a sharp picture: the default 640x480 feed blurs the thin bars of a small EAN barcode and causes misreads.
        const constraints = { audio: false, video: { ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }), width: { ideal: 1920 }, height: { ideal: 1080 }, advanced: [{ focusMode: 'continuous' }] } };
        controls = await reader.decodeFromConstraints(constraints, video.current, result => {
          if (!result) return;
          const code = result.getText();
          const now = Date.now();
          // The same code held in view is ignored until it has been out of view for 3 seconds.
          if (code === last.code && now - last.at < 3000) { last.at = now; return; }
          // A code must be read 3 times in a row, so a misread (a thin bar read wrong) never counts.
          if (code !== pending.code) { pending = { code, hits: 1 }; return; }
          if (++pending.hits < 3) return;
          pending = { code: '', hits: 0 };
          last = { code, at: now };
          if (soundRef.current) beep(); else { try { navigator.vibrate?.(40); } catch { /* optional */ } }
          setFlash(value => value + 1);
          onScanRef.current?.(code);
        });
        if (cancelled) { controls.stop(); return; }
        setReady(true);
        // Labels only appear once permission is granted, so list cameras after the stream starts.
        const list = await BrowserMultiFormatReader.listVideoInputDevices().catch(() => []);
        if (!cancelled) setDevices(list);
      } catch (cause) { if (!cancelled) setError(friendly(cause)); }
    })();
    return () => { cancelled = true; controls?.stop(); };
  }, [deviceId, paused]);

  const nextCamera = () => {
    if (devices.length < 2) return;
    const index = devices.findIndex(device => device.deviceId === deviceId);
    setDeviceId(devices[(index + 1) % devices.length].deviceId);
  };

  return (
    <div className={cx('relative overflow-hidden rounded-[9px] bg-black', className)}>
      <video ref={video} muted playsInline className="h-full w-full object-cover" />
      {!error && <>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div key={flash} className={cx('h-[46%] w-[78%] rounded-xl border-2 shadow-[0_0_0_999px_rgba(0,0,0,.35)] transition-colors', flash ? 'animate-pop border-[#4ade80]' : 'border-[#ffba46]')} />
        </div>
        {ready && <span className="pointer-events-none absolute left-1/2 top-[27%] h-0.5 w-[70%] -translate-x-1/2 bg-[#ff5a4d]/80" />}
        {!ready && <div className="absolute inset-0 grid place-items-center text-[12px] text-white/80">Starting camera...</div>}
      </>}
      {error && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#1a1c1e] p-4 text-center text-[12px] text-[#f1f0f3]"><Warning size={26} className="text-[#ffba46]" />{error}</div>}
      {ready && <button type="button" onClick={toggleSound} aria-label={sound ? 'Mute scan sound' : 'Turn scan sound on'} aria-pressed={!sound} className="absolute bottom-2 left-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-black/60 px-3 text-[11px] text-white backdrop-blur transition hover:bg-black/75 active:scale-95">{sound ? <SpeakerHigh size={14} /> : <SpeakerSlash size={14} />} {sound ? 'Sound on' : 'Muted'}</button>}
      {ready && devices.length > 1 && <button type="button" onClick={nextCamera} aria-label="Switch camera" className="absolute bottom-2 right-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-black/60 px-3 text-[11px] text-white backdrop-blur transition hover:bg-black/75 active:scale-95"><ArrowsClockwise size={14} /> Switch camera</button>}
    </div>
  );
}

/**
 * Full-screen scan dialog. continuous keeps the camera open and reports every scan
 * (POS); otherwise it closes after the first code (single IMEI field).
 */
export default function ScannerDialog({ title = 'Scan barcode', hint = 'Hold the barcode inside the frame', continuous = false, onScan, onClose }) {
  const [last, setLast] = useState(null);
  const [count, setCount] = useState(0);
  const handle = code => {
    const outcome = onScan(code);                     // may return { ok, message }
    const result = outcome && typeof outcome === 'object' ? outcome : { ok: true, message: code };
    setLast({ ...result, code }); setCount(value => value + 1);
    if (!continuous && result.ok !== false) onClose();
  };
  useEffect(() => { const key = event => event.key === 'Escape' && onClose(); window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [onClose]);

  return (
    <Backdrop z="z-[60]" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <Dialog role="dialog" aria-label={title} className="w-[min(460px,100%)] overflow-hidden">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div><h2 className="flex items-center gap-2 text-[15px] font-bold"><Camera size={18} className="text-gold" /> {title}</h2><p className="text-[12px] text-muted">{hint}</p></div>
          <button type="button" className={iconBtn} onClick={onClose} aria-label="Close"><X /></button>
        </header>
        <div className="p-4">
          <CameraView onScan={handle} className="aspect-[4/3] w-full" />
          <div aria-live="polite" className={cx('mt-3 flex min-h-[44px] items-center gap-2.5 rounded-lg border px-3 py-2 text-[12px]', !last ? 'border-line bg-soft text-muted' : last.ok === false ? 'border-[#ffdcc3] bg-[#fff4ec] text-[#633000]' : 'border-[#bfe8c4] bg-[#f0fbf1] text-[#004418]')}>
            {!last ? 'Waiting for a barcode...' : <>{last.ok === false ? <Warning size={18} className="shrink-0" /> : <CheckCircle size={18} weight="fill" className="shrink-0" />}<span className="min-w-0 flex-1 truncate">{last.message}</span></>}
          </div>
        </div>
        <footer className="flex items-center justify-between gap-2 border-t border-line bg-soft px-4 py-3">
          <span className="text-[12px] text-muted">{continuous ? `${count} scanned` : 'Closes after one scan'}</span>
          <button type="button" className={continuous ? btnPrimary : btnSecondary} onClick={onClose}>{continuous ? 'Done' : 'Cancel'}</button>
        </footer>
      </Dialog>
    </Backdrop>
  );
}
