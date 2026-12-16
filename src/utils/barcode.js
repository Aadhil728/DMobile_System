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
export function beep() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator(); const gain = audio.createGain();
    osc.type = 'sine'; osc.frequency.value = 1040; gain.gain.value = 0.08;
    osc.connect(gain); gain.connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + 0.09);
  } catch { /* audio is optional */ }
  try { navigator.vibrate?.(40); } catch { /* optional */ }
}
