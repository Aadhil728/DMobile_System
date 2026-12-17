import { waDigits } from './whatsapp';

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Opens the phone's normal Messages app with the number and text ready to send. */
export function smsLink(phone, text = '') {
  const digits = waDigits(phone);
  if (!digits) return '';
  if (!text) return `sms:+${digits}`;
  const body = `body=${encodeURIComponent(text)}`;
  // iOS uses "&body=", Android uses "?body="
  return `sms:+${digits}${isIos() ? '&' : '?'}${body}`;
}
