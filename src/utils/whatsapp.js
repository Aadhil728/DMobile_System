/** Sri Lankan numbers -> international digits for wa.me (0771234567 / +94 77 123 4567 / 771234567 all work). */
export function waDigits(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `94${digits.slice(1)}`;
  else if (digits.length === 9) digits = `94${digits}`;
  return digits;
}
export const waLink = (phone, text = '') => `https://wa.me/${waDigits(phone)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

const lines = order => order.items.map(item => `- ${item.qty} x ${item.name}${item.label ? ` (${item.label})` : ''}`).join('\n');
const total = (order, money) => `Total: ${money.format(order.total)}${order.fulfilment === 'delivery' && order.deliveryFee ? ` (includes delivery ${money.format(order.deliveryFee)})` : ''}`;

/** Pre-filled messages for the "Message on WhatsApp" button, by order status. */
export function orderMessage(order, shopName, money) {
  const hello = `Hi ${order.customer.split(' ')[0]}, this is ${shopName}.`;
  const head = `Order #WA-${order.number}`;
  if (order.status === 'ready') {
    return `${hello}\nYour order is ready ${order.fulfilment === 'delivery' ? 'and will be on its way to you shortly' : 'for pickup at the shop'}.\n\n${head}\n${lines(order)}\n${total(order, money)}\n\nThank you!`;
  }
  if (order.status === 'confirmed') {
    return `${hello}\nThanks for your order - it is confirmed and we are keeping your items aside.\n\n${head}\n${lines(order)}\n${total(order, money)}\n${order.fulfilment === 'delivery' ? `Delivery to: ${order.address}` : 'Pickup from the shop'}\n\nWe will message you as soon as it is ready.`;
  }
  if (order.status === 'cancelled') return `${hello}\nWe are sorry - your order ${head} has been cancelled${order.cancelReason ? ` (${order.cancelReason})` : ''}. Please message us if you would like to order something else.`;
  return `${hello}\nWe received your order.\n\n${head}\n${lines(order)}\n${total(order, money)}\n\nWe will confirm it shortly.`;
}
