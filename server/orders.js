// Shared by the staff and public order routes: pricing, availability and reservation maths.
const RESERVING = `('confirmed','ready')`;

/** SQL fragment: units of variant `v` already promised to other WhatsApp orders. $N is the order to ignore (or NULL). */
export const reservedSql = (variantRef, ignoreParam) =>
  `COALESCE((SELECT SUM(oi.quantity) FROM whatsapp_order_items oi JOIN whatsapp_orders o ON o.id=oi.order_id
     WHERE oi.variant_id=${variantRef} AND o.status IN ${RESERVING} AND o.id IS DISTINCT FROM ${ignoreParam}::uuid),0)::int`;

export const bad = (message, status = 400) => Object.assign(new Error(message), { status });

/**
 * Load the variants for an order, with live prices and what is still sellable (on hand minus reserved for
 * other orders). Locks the variant rows so two orders cannot grab the last unit together.
 */
export async function loadVariants(client, items, ignoreOrderId = null, { lock = true } = {}) {
  const ids = [...new Set(items.map(item => item.variantId))];
  const { rows } = await client.query(
    `SELECT v.id,v.product_id,p.name,v.label,v.selling_price::float8 AS price,p.publish,
       COALESCE((SELECT SUM(quantity) FROM stock_movements WHERE variant_id=v.id),0)::int AS on_hand,
       ${reservedSql('v.id', '$2')} AS reserved
     FROM product_variants v JOIN products p ON p.id=v.product_id
     WHERE v.id = ANY($1::uuid[]) AND v.is_active AND p.is_active ORDER BY v.id ${lock ? 'FOR UPDATE OF v' : ''}`, [ids, ignoreOrderId]);
  return new Map(rows.map(row => [row.id, row]));
}

/** Throws a 409 naming the first item that cannot be covered. */
export function assertAvailable(items, byId) {
  const wanted = new Map();
  for (const item of items) wanted.set(item.variantId, (wanted.get(item.variantId) || 0) + item.qty);
  for (const [id, qty] of wanted) {
    const variant = byId.get(id);
    if (!variant) throw bad('A product in this order no longer exists', 409);
    const free = Math.max(0, variant.on_hand - variant.reserved);
    if (free < qty) throw bad(`Only ${free} of ${variant.name}${variant.label ? ` (${variant.label})` : ''} available${variant.reserved ? ` (${variant.reserved} reserved for other orders)` : ''}`, 409);
  }
}

export const priceItems = (items, byId) => {
  const missing = items.find(item => !byId.has(item.variantId));
  if (missing) throw bad('A product in this order no longer exists', 409);
  const lines = items.map(item => ({ ...item, variant: byId.get(item.variantId), price: byId.get(item.variantId).price }));
  const subtotal = Math.round(lines.reduce((sum, line) => sum + line.price * line.qty, 0) * 100) / 100;
  return { lines, subtotal };
};
