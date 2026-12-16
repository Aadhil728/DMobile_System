/** Luhn check used by IMEI numbers. */
function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

/** null = not an IMEI-shaped code (fine, e.g. an EAN); otherwise whether the IMEI checks out. */
export function checkImei(code) {
  const value = String(code || '').trim();
  if (!/^\d+$/.test(value)) return null;
  if (value.length !== 15) return value.length >= 14 && value.length <= 16 ? { ok: false, reason: `An IMEI has 15 digits - this has ${value.length}` } : null;
  return luhn(value) ? { ok: true } : { ok: false, reason: 'IMEI checksum is wrong - check for a misread digit' };
}

let audio;
/** Short beep so the cashier knows a scan registered. */
// Phones (iOS especially) keep audio silent until the page has had a tap, so unlock it on the first touch.
function audioContext() { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); return audio; }
if (typeof window !== 'undefined') {
  const unlock = () => { try { audioContext().resume?.(); } catch { /* audio is optional */ } window.removeEventListener('pointerdown', unlock); window.removeEventListener('touchend', unlock); window.removeEventListener('keydown', unlock); };
  window.addEventListener('pointerdown', unlock); window.addEventListener('touchend', unlock); window.addEventListener('keydown', unlock);
}

export function beep() {
  try {
    const ctx = audioContext();
    ctx.resume?.();
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = 1040; gain.gain.value = 0.15;
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.12);
  } catch { /* audio is optional */ }
  try { navigator.vibrate?.(40); } catch { /* optional */ }
}
