import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle, Warning } from '@phosphor-icons/react';
import Login from './components/Login';
import Sidebar from './components/Sidebar';
import ProductModal from './components/ProductModal';
import PosRegister from './components/PosRegister';
import { StockLimitProvider } from './utils/stockLimit';
import { NotificationsProvider } from './utils/notifications';
import { ShopProvider } from './utils/shop';
import { AccountProvider } from './utils/account';
import { netSales } from './utils/sales';
import { shop as shopDefaults } from './shop';
import SettingsPage from './components/SettingsPage';
import DashboardOverview from './components/DashboardOverview';
import SalesPage from './components/SalesPage';
import ProductManagement from './components/ProductManagement';
import RepairTickets from './components/RepairTickets';
import RepairModal from './components/RepairModal';
import { Page } from './components/Page';
import { btnPrimary } from './ui';
import { api, productPayload } from './api';
import PwaBar from './components/PwaBar';
import OrdersPage from './components/OrdersPage';
import OrderForm from './components/OrderForm';
import { navigate, useLocation } from './router';
import StoreApp from './store/StoreApp';
import { isAccessory } from './components/Thumb';

const PAGES = ['dashboard', 'pos', 'sales', 'orders', 'products', 'repairs', 'settings'];

// The staff app lives under /admin/<page> (for example /admin/pos), so a refresh or the back button stays where you were.
function usePageFromPath() {
  const { pathname } = useLocation();
  const name = pathname.replace(/^\/admin\/?/, '').split('/')[0];
  const page = PAGES.includes(name) ? name : 'dashboard';
  useEffect(() => { if (pathname !== `/admin/${page}`) navigate(`/admin/${page}`, { replace: true }); }, [pathname, page]);
  const setPage = next => navigate(`/admin/${next}`);
  return [page, setPage];
}

const Spinner = () => <span className="inline-block size-7 animate-spin-slow rounded-full border-[3px] border-[#e4e0de] border-t-ink" aria-hidden="true" />;

function Dashboard({ user, onLogout }) {
  const [products, setProducts] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [sales, setSales] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [cart, setCart] = useState([]);
  const [notice, setNotice] = useState('');
  const [page, setPage] = usePageFromPath();
  // Sidebar is open on every page except the POS register; the toggle overrides that until the page changes.
  const [sidebarChoice, setSidebarChoice] = useState(null);
  useEffect(() => { setSidebarChoice(null); }, [page]);
  const expanded = sidebarChoice ?? page !== 'pos';
  const setExpanded = setSidebarChoice;
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [repairModalOpen, setRepairModalOpen] = useState(false);
  const [editingRepair, setEditingRepair] = useState(null);
  const [held, setHeld] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderForm, setOrderForm] = useState(null);       // null | { order } (order undefined = new)
  const [cartOrder, setCartOrder] = useState(null);       // the WhatsApp order the current POS sale is paying for
  useEffect(() => { if (!cart.length && cartOrder) setCartOrder(null); }, [cart]);

  const flash = message => { setNotice(message); window.setTimeout(() => setNotice(''), 2500); };
  const fail = error => { if (error.status === 401) onLogout(); else flash(error.message); };

  const load = async () => {
    setLoadState('loading');
    try {
      const [productList, repairList, saleList, orderList] = await Promise.all([api.products.list(), api.repairs.list(), api.sales.list({ days: 30 }), api.orders.list().catch(() => [])]);   // orders are not available to technicians
      setProducts(productList); setRepairs(repairList); setSales(netSales(saleList)); setOrders(orderList); setLoadState('ready');
    } catch (error) { if (error.status === 401) onLogout(); else setLoadState('error'); }
  };
  useEffect(() => { load(); }, []);

  // ---- notifications: poll the server, toast what other people did, keep data fresh ----
  const [notes, setNotes] = useState({ items: [], unread: 0 });
  const [lowLimit, setLowLimit] = useState(3);
  const [shop, setShop] = useState(shopDefaults);
  const lastSeen = useRef(null);
  const refreshData = () => Promise.all([api.products.list(), api.repairs.list(), api.sales.list({ days: 30 }), api.orders.list().catch(() => null)])
    .then(([productList, repairList, saleList, orderList]) => { setProducts(productList); setRepairs(repairList); setSales(netSales(saleList)); if (orderList) setOrders(orderList); }, () => {});
  const pollNotes = async () => {
    try {
      const data = await api.notifications.list();
      setNotes(data);
      const newest = data.items.reduce((max, item) => Math.max(max, item.id), 0);
      if (lastSeen.current !== null) {
        const fresh = data.items.filter(item => item.id > lastSeen.current && !item.mine);
        if (fresh.length) { flash(fresh.length === 1 ? fresh[0].title : `${fresh.length} new notifications · ${fresh[0].title}`); refreshData(); }
      }
      lastSeen.current = Math.max(lastSeen.current ?? 0, newest);
    } catch (error) { if (error.status === 401) onLogout(); }
  };
  useEffect(() => {
    api.notifications.settings().then(settings => setLowLimit(settings.lowStockThreshold), () => {});
    api.settings.shop().then(setShop, () => {});
    pollNotes();
    const timer = window.setInterval(() => { if (!document.hidden) pollNotes(); }, 15000);
    const wake = () => { if (!document.hidden) pollNotes(); };
    document.addEventListener('visibilitychange', wake);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', wake); };
  }, []);
  const markRead = id => { setNotes(current => ({ items: current.items.map(item => item.id === id ? { ...item, read: true } : item), unread: Math.max(0, current.unread - (current.items.find(item => item.id === id && !item.read) ? 1 : 0)) })); api.notifications.read(id).catch(() => {}); };
  const markAllRead = () => { setNotes(current => ({ items: current.items.map(item => ({ ...item, read: true })), unread: 0 })); api.notifications.readAll().catch(() => {}); };
  const saveLowLimit = async value => {
    try { const saved = await api.notifications.saveSettings({ lowStockThreshold: value }); setLowLimit(saved.lowStockThreshold); flash(`Low-stock alert level set to ${saved.lowStockThreshold}`); }
    catch (error) { fail(error); }
  };
  const saveShop = async data => {
    try { const saved = await api.settings.saveShop(data); setShop(saved); flash('Settings saved'); }
    catch (error) { fail(error); throw error; }
  };
  const canEditSettings = user.role === 'admin' || user.role === 'manager';
  const notifications = { ...notes, lowLimit, onSaveLimit: saveLowLimit, onReadAll: markAllRead,
    onOpenItem: item => { markRead(item.id); if (item.page) setPage(item.page); } };

  // ---- WhatsApp orders ----
  const orderSaved = (saved, wasEdit) => {
    setOrders(list => wasEdit ? list.map(item => item.id === saved.id ? saved : item) : [saved, ...list]);
    setOrderForm(null);
    api.products.list().then(setProducts, () => {});   // reservations change what is sellable
    flash(`Order #WA-${saved.number} ${wasEdit ? 'updated' : saved.status === 'confirmed' ? 'saved - stock reserved' : 'saved'}`);
  };
  const changeOrderStatus = async (order, status, reason) => {
    try {
      const saved = await api.orders.setStatus(order.id, status, reason);
      setOrders(list => list.map(item => item.id === saved.id ? saved : item));
      api.products.list().then(setProducts, () => {});
      flash(status === 'confirmed' ? `#WA-${order.number} confirmed - stock reserved` : status === 'ready' ? `#WA-${order.number} is ready` : status === 'cancelled' ? `#WA-${order.number} cancelled - stock released` : `#WA-${order.number} reopened`);
    } catch (error) { fail(error); }
  };
  // Load a WhatsApp order into the POS so it can be paid. IMEI-tracked phones get the oldest units in stock; swap them in the cart if needed.
  const takeOrderPayment = order => {
    if (cart.length && !window.confirm('Replace the sale in progress with this WhatsApp order?')) return;
    const lines = []; const qty = {}; const problems = [];
    for (const item of order.items) {
      const product = products.find(entry => entry.id === item.productId);
      const variant = product?.variants.find(entry => entry.id === item.variantId);
      if (!variant) { problems.push(`${item.name} is no longer sold`); continue; }
      qty[variant.id] = (qty[variant.id] || 0) + item.qty;
      const base = { id: variant.id, productId: product.id, name: product.name, label: variant.label, code: variant.code, price: variant.price, imageUrl: variant.imageUrl || product.imageUrl, accessory: isAccessory(product) };
      if (product.imeiTracked) {
        const units = (variant.imeis || []).slice(0, item.qty);
        if (units.length < item.qty) problems.push(`Only ${units.length} of ${item.qty} ${product.name} have an IMEI in stock`);
        units.forEach(imei => lines.push({ ...base, key: `${variant.id}:${imei}`, imei, qty: 1, tracked: true }));
      } else lines.push({ ...base, key: variant.id, qty: item.qty });
    }
    if (!lines.length) { flash(problems[0] || 'Nothing in this order can be sold'); return; }
    setCart(lines); setCartOrder({ id: order.id, number: order.number, customer: order.customer, phone: order.phone, qty });
    setPage('pos');
    if (problems.length) flash(problems[0]);
  };

  const saveProduct = async (product, scanNext = false) => {
    try {
      const saved = editingProduct ? await api.products.update(editingProduct.id, productPayload(product)) : await api.products.create(productPayload(product));
      setProducts(list => editingProduct ? list.map(item => item.id === saved.id ? saved : item) : [saved, ...list]);
      if (!scanNext) { setProductModalOpen(false); setEditingProduct(null); }
      flash(editingProduct ? 'Product updated successfully' : scanNext ? 'Product saved. Ready for next scan.' : 'Product added successfully');
      return true;
    } catch (error) { fail(error); return false; }
  };
  const removeProduct = async product => {
    try { await api.products.remove(product.id); setProducts(list => list.filter(item => item.id !== product.id)); flash('Product removed'); }
    catch (error) { fail(error); }
  };
  const saveRepair = async data => {
    try {
      const saved = editingRepair ? await api.repairs.update(editingRepair.id, data) : await api.repairs.create(data);
      setRepairs(list => editingRepair ? list.map(item => item.id === saved.id ? saved : item) : [saved, ...list]);
      setRepairModalOpen(false); setEditingRepair(null);
      flash(`Repair #REP-${saved.id} ${editingRepair ? 'updated' : 'created'}`);
    } catch (error) { fail(error); }
  };
  const changeRepairStatus = async (repair, status) => {
    try { const saved = await api.repairs.setStatus(repair.id, status); setRepairs(list => list.map(item => item.id === saved.id ? saved : item)); flash(`#REP-${repair.id} moved to ${status}`); }
    catch (error) { fail(error); }
  };
  const removeRepair = async repair => {
    try { await api.repairs.remove(repair.id); setRepairs(list => list.filter(item => item.id !== repair.id)); flash(`Repair #REP-${repair.id} deleted`); }
    catch (error) { fail(error); }
  };
  const checkout = async payload => {
    const saved = await api.sales.create({ ...payload, ...(cartOrder ? { orderId: cartOrder.id } : {}) });
    const lines = cart.map(line => ({ id: line.productId, variantId: line.id, name: line.name, label: line.label, imei: line.imei, qty: line.qty, price: line.price }));
    setSales(list => [...list, { id: saved.id, time: saved.time, total: saved.total, method: saved.method, publicToken: saved.publicToken, customer: saved.customer || payload.customerPhone || '', customerName: saved.customerName || payload.customerName || '', items: lines }]);
    setCart([]);
    if (cartOrder) { flash(`WhatsApp order #WA-${cartOrder.number} completed`); setCartOrder(null); }
    api.orders.list().then(setOrders, () => {});
    api.products.list().then(setProducts, () => {});   // stock per variant, straight from the server
    return saved;
  };
  return <StockLimitProvider value={lowLimit}><ShopProvider value={shop}><AccountProvider value={{ user, onLogout, roleName: { admin: 'Store administrator', manager: 'Manager', cashier: 'Cashier', technician: 'Technician' }[user.role] || user.role }}><NotificationsProvider value={{ ...notifications, canEdit: user.role === 'admin' || user.role === 'manager' }}><div className="flex min-h-dvh">
    <Sidebar user={user} page={page} setPage={setPage} expanded={expanded} setExpanded={setExpanded} onLogout={onLogout} newOrders={orders.filter(order => order.status === 'new').length} />
    {loadState !== 'ready' ? <Page className="min-h-dvh items-center justify-center gap-2.5 text-center text-muted">{loadState === 'loading' ? <><Spinner /><p>Loading your store data…</p></> : <><Warning size={30} /><b className="text-ink">Could not load data</b><p className="text-[12px]">Check that the API server is running, then try again.</p><button className={btnPrimary} onClick={load}>Retry</button></>}</Page>
    : page === 'dashboard' || (page === 'settings' && !canEditSettings) ? <DashboardOverview products={products} repairs={repairs} sales={sales} user={user} onLogout={onLogout} onNavigate={setPage} />
    : page === 'pos' ? <PosRegister products={products} cart={cart} setCart={setCart} held={held} setHeld={setHeld} cashier={user.name} onCheckout={checkout} onNotice={flash} cartOrder={cartOrder} onDetachOrder={() => setCartOrder(null)} />
    : page === 'orders' && user.role !== 'technician' ? <OrdersPage orders={orders} shop={shop} canEdit onNew={() => setOrderForm({})} onEdit={order => setOrderForm({ order })} onStatus={changeOrderStatus} onPay={takeOrderPayment} onNotice={flash} />
    : page === 'sales' ? <SalesPage onNotice={flash} canRefund={canEditSettings} onChanged={refreshData} />
    : page === 'settings' && canEditSettings ? <SettingsPage shop={shop} lowLimit={lowLimit} canEdit={canEditSettings} onSaveShop={saveShop} onSaveLimit={saveLowLimit} />
    : page === 'products' ? <ProductManagement products={products} onAdd={() => { setEditingProduct(null); setProductModalOpen(true); }} onEdit={product => { setEditingProduct(product); setProductModalOpen(true); }} onRemove={removeProduct} />
    : <RepairTickets repairs={repairs} onAdd={() => { setEditingRepair(null); setRepairModalOpen(true); }} onEdit={repair => { setEditingRepair(repair); setRepairModalOpen(true); }} onStatus={changeRepairStatus} onRemove={removeRepair} />}
    {productModalOpen && <ProductModal initialData={editingProduct} products={products} onClose={() => { setProductModalOpen(false); setEditingProduct(null); }} onSave={saveProduct} />}
    {orderForm && <OrderForm order={orderForm.order} products={products} onClose={() => setOrderForm(null)} onSaved={orderSaved} />}
    {repairModalOpen && <RepairModal initialData={editingRepair} onClose={() => { setRepairModalOpen(false); setEditingRepair(null); }} onSave={saveRepair} />}
    {notice && <div className="fixed bottom-[22px] left-1/2 z-[70] flex animate-toast items-center gap-2 rounded-lg border border-white/10 bg-ink/90 px-4 py-3 text-[12px] text-white shadow-[0_14px_40px_rgba(0,0,0,.28)] backdrop-blur-2xl backdrop-saturate-[1.6]"><CheckCircle weight="fill" className="size-[18px] text-[#62df7d]" />{notice}</div>}
  </div></NotificationsProvider></AccountProvider></ShopProvider></StockLimitProvider>;
}

// Everything except /admin/... is the public website (no login). Staff use /admin/dashboard and the other pages.
const isPublicRoute = pathname => !/^\/admin(\/|$)/.test(pathname);

export default function App() {
  const { pathname } = useLocation();
  const publicRoute = isPublicRoute(pathname);
  const [user, setUser] = useState(undefined);   // undefined = still checking the session
  useEffect(() => { const check = () => api.me().then(result => setUser(result.user ? { ...result.user, id: result.user.sub } : null), error => setUser(error.status === 401 ? null : 'unreachable')); check(); }, []);
  const logout = async () => { try { await api.logout(); } catch { /* the cookie is cleared server-side; ignore network errors */ } setUser(null); };
  const retry = () => { setUser(undefined); api.me().then(result => setUser(result.user ? { ...result.user, id: result.user.sub } : null), error => setUser(error.status === 401 ? null : 'unreachable')); };
  let screen;
  if (publicRoute) screen = <StoreApp />;      // the public website: no login
  else if (user === undefined) screen = <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
  else if (user === 'unreachable') screen = <div className="grid min-h-dvh place-items-center p-6 text-center"><div className="flex max-w-[320px] flex-col items-center gap-2.5 text-muted"><Warning size={30} /><b className="text-ink">Cannot reach the server</b><p className="text-[12px]">You may be offline, or the DMobile server is not running. Your session is kept - try again when the connection is back.</p><button className={btnPrimary} onClick={retry}>Try again</button></div></div>;
  else screen = user ? <Dashboard user={user} onLogout={logout} /> : <Login onLogin={setUser} />;
  return <><PwaBar />{screen}</>;
}
