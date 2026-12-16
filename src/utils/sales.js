const pad = n => String(n).padStart(2, '0');
export const dayKey = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Units still sold on a sale, after returns. */
export const netUnits = sale => sale.items.reduce((sum, item) => sum + item.qty - (item.returned || 0), 0);
/** What the shop actually kept from a sale. */
export const netTotal = sale => sale.total - (sale.refunded || 0);
/** For the dashboard: totals and lines with refunds already taken off. */
export const netSales = list => list.map(sale => sale.refunded
  ? { ...sale, total: netTotal(sale), items: sale.items.map(item => ({ ...item, qty: item.qty - (item.returned || 0) })).filter(item => item.qty > 0) }
  : sale);
