// Optional: fills an EMPTY database with sample products, repairs and 30 days of sales so the dashboard has data.
import 'dotenv/config';
import { pool, withTransaction } from '../db.js';

// [name, brand, description, type, optionNames, variants: [[optionValues, barcode, stock, price, cost]]]
const PRODUCTS = [
  ['iPhone 16 Pro', 'Apple', 'Titanium design, A18 Pro chip', 'New sealed', ['Storage', 'Colour'], [
    [['128GB', 'Black Titanium'], '359482109480001', 4, 299700, 255000], [['256GB', 'Natural Titanium'], '359482109480002', 6, 329700, 280000],
    [['256GB', 'Desert Titanium'], '359482109480003', 3, 329700, 280000], [['512GB', 'Desert Titanium'], '359482109480004', 2, 389700, 330000]]],
  ['Galaxy S24 Ultra', 'Samsung', 'Titanium frame, built-in S Pen', 'New sealed', ['Storage', 'Colour'], [
    [['256GB', 'Titanium Black'], '357712118540001', 4, 324000, 275000], [['512GB', 'Titanium Black'], '357712118540002', 2, 354000, 300000], [['512GB', 'Titanium Gray'], '357712118540003', 1, 354000, 300000]]],
  ['AirPods Pro 2', 'Apple', 'USB-C charging case', 'Accessory', [], [[[], 'ACC-APP2-USB-C', 24, 71700, 55000]]],
  ['MagSafe Charger', 'Apple', 'Wireless charging pad', 'Accessory', ['Power'], [[['15W'], 'ACC-MAG-15W', 3, 14700, 9000], [['25W'], 'ACC-MAG-25W', 8, 19700, 12000]]],
  ['iPhone 15 Pro Max', 'Apple', 'Pre-owned, checked and boxed', 'Grade A+', ['Storage', 'Colour'], [[['256GB', 'Blue Titanium'], '354019885420501', 1, 260700, 220000]]],
  ['Google Pixel 9 Pro', 'Google', 'Tensor G4, 7 years of updates', 'New sealed', ['Storage', 'Colour'], [[['256GB', 'Obsidian'], '358940118522410', 4, 299700, 250000], [['256GB', 'Porcelain'], '358940118522411', 2, 299700, 250000]]],
  ['USB-C Fast Charger', 'Other', 'Fast charging wall adapter', 'Accessory', ['Power', 'Colour'], [[['30W', 'White'], 'ACC-USBC-30W', 18, 11700, 6000], [['65W', 'Black'], 'ACC-USBC-65B', 9, 17700, 10000]]],
  ['Silicone Case', 'Other', 'Soft-touch protective case', 'Accessory', ['Model', 'Colour'], [
    [['iPhone 16 Pro', 'Black'], 'ACC-CASE-16P-BLK', 14, 6700, 2500], [['iPhone 16 Pro', 'Pink'], 'ACC-CASE-16P-PNK', 9, 6700, 2500], [['iPhone 15', 'Black'], 'ACC-CASE-15-BLK', 11, 5700, 2200]]],
];
const REPAIRS = [
  ['Ahmed Perera', '+94 75 234 1180', 'iPhone 15 Pro', 'OLED screen replacement', '354982109483214', 'Ready for pickup', 'High', 'Yousef', 0, 65700],
  ['Sara Fernando', '+94 70 881 2940', 'iPhone 14', 'Battery replacement', '351772118542215', 'In repair', 'Normal', 'Omar', 1, 23700],
  ['Mohammed Ali', '+94 74 610 8321', 'Galaxy S24 Ultra', 'Charging port repair', '357712098345216', 'Awaiting parts', 'Normal', 'Yousef', 3, 43500],
  ['Lina George', '+94 76 944 7032', 'iPhone 13 Pro Max', 'Camera module replacement', '352099108814217', 'Diagnosing', 'High', 'Omar', 2, 56700],
  ['Fahad Salem', '+94 73 324 9901', 'Google Pixel 9 Pro', 'Water damage inspection', '358940118522218', 'Received', 'Urgent', 'Unassigned', 0, 14700],
  ['Noor Ibrahim', '+94 79 101 6674', 'iPhone 16 Pro', 'Rear glass replacement', '359482109483219', 'Completed', 'Normal', 'Yousef', -1, 50700],
  ['Khalid Hassan', '+94 75 408 1207', 'Galaxy Z Fold 6', 'Inner display inspection', '357712118542220', 'In repair', 'Urgent', 'Omar', 1, 89700],
];
const toDb = label => label.toLowerCase().replaceAll(' ', '_');
const mulberry32 = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const round = value => Math.round(value * 100) / 100;

try {
  const { rows: [admin] } = await pool.query(`SELECT id FROM users WHERE role='admin' AND is_active ORDER BY created_at LIMIT 1`);
  if (!admin) throw new Error('Run npm run db:seed first to create the administrator.');
  const { rows: [{ count }] } = await pool.query('SELECT COUNT(*)::int AS count FROM products');
  if (count > 0) throw new Error('Products already exist. The demo seed only runs on an empty catalogue.');

  await withTransaction(async client => {
    const random = mulberry32(20261216);
    const variants = [];
    for (const [name, brand, description, type, optionNames, list] of PRODUCTS) {
      const { rows: [product] } = await client.query(`INSERT INTO products(name,brand,description,type,imei_tracked,option_names,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [name, brand, description, type, false, optionNames, admin.id]);
      for (const [index, [values, barcode, stock, price, cost]] of list.entries()) {
        const options = Object.fromEntries(optionNames.map((optionName, i) => [optionName, values[i]]));
        const { rows: [variant] } = await client.query(`INSERT INTO product_variants(product_id,label,options,barcode,cost_price,selling_price,position) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [product.id, values.join(' · '), options, barcode, cost, price, index]);
        variants.push({ id: variant.id, productId: product.id, price, stock, sold: 0 });
      }
    }
    const now = new Date();
    const sales = [];
    for (let back = 29; back >= 0; back--) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
      const count = Math.round(([5, 6].includes(day.getDay()) ? 8 : 6) + random() * 6 + (29 - back) / 12);
      for (let i = 0; i < count; i++) {
        const time = new Date(day); time.setHours(9 + Math.floor(random() * 11), Math.floor(random() * 60));
        if (time > now) time.setTime(now.getTime() - Math.floor(random() * 3 + 1) * 3600_000);
        const items = new Map();
        for (let line = 0; line < 1 + Math.floor(random() * 2.2); line++) {
          const product = variants[Math.floor(Math.pow(random(), 1.2) * variants.length)];
          items.set(product, (items.get(product) || 0) + (product.price > 200000 ? 1 : 1 + Math.floor(random() * 2)));
        }
        const roll = random();
        sales.push({ time, items, method: roll < .55 ? 'card' : roll < .9 ? 'cash' : 'split' });
      }
    }
    sales.sort((a, b) => a.time - b.time);
    for (const sale of sales) {
      const subtotal = round([...sale.items].reduce((sum, [product, qty]) => sum + product.price * qty, 0));
      const tax = 0, total = round(subtotal + tax);
      const { rows: [created] } = await client.query(`INSERT INTO sales(status,subtotal,tax_amount,total,created_by,completed_at,created_at) VALUES('completed',$1,$2,$3,$4,$5,$5) RETURNING id`, [subtotal, tax, total, admin.id, sale.time]);
      for (const [product, qty] of sale.items) {
        product.sold += qty;
        await client.query(`INSERT INTO sale_items(sale_id,product_id,variant_id,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6)`, [created.id, product.productId, product.id, qty, product.price, round(product.price * qty)]);
        await client.query(`INSERT INTO stock_movements(product_id,variant_id,quantity,movement_type,reference_type,reference_id,created_by,created_at) VALUES($1,$2,$3,'sale','sale',$4,$5,$6)`, [product.productId, product.id, -qty, created.id, admin.id, sale.time]);
      }
      const cash = sale.method === 'cash' ? total : sale.method === 'split' ? round(total * 0.4) : 0;
      if (cash > 0) await client.query(`INSERT INTO payments(sale_id,method,amount,created_by,created_at) VALUES($1,'cash',$2,$3,$4)`, [created.id, cash, admin.id, sale.time]);
      if (total - cash > 0) await client.query(`INSERT INTO payments(sale_id,method,amount,created_by,created_at) VALUES($1,'card',$2,$3,$4)`, [created.id, round(total - cash), admin.id, sale.time]);
    }
    // Opening stock is large enough that, after the sales above, each product ends at its intended level.
    const opened = new Date(now.getTime() - 31 * 86400_000);
    for (const product of variants) await client.query(`INSERT INTO stock_movements(product_id,variant_id,quantity,movement_type,reference_type,notes,created_by,created_at) VALUES($1,$2,$3,'opening','product','Opening stock',$4,$5)`, [product.productId, product.id, product.stock + product.sold, admin.id, opened]);

    for (const [customer, phone, device, issue, imei, status, priority, technician, dueIn, fee] of REPAIRS) {
      const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dueIn + 1);
      const { rows: [ticket] } = await client.query(`INSERT INTO repair_tickets(customer_name,customer_phone,device_model,imei_or_serial,reported_issue,priority,technician_name,status,promised_at,estimated_fee,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [customer, phone, device, imei, issue, toDb(priority), technician, toDb(status), due, fee, admin.id]);
      await client.query(`INSERT INTO repair_status_history(repair_ticket_id,to_status,note,changed_by) VALUES($1,$2,'Demo data',$3)`, [ticket.id, toDb(status), admin.id]);
    }
    console.log(`Demo data created: ${PRODUCTS.length} products (${variants.length} variants), ${sales.length} sales, ${REPAIRS.length} repair tickets.`);
  });
} finally { await pool.end(); }
