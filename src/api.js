// Thin client for the DMobile API (same-origin via the Vite proxy, session in an httpOnly cookie).
async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch only throws when the server cannot be reached (offline, server down)
    const offline = new Error(navigator.onLine === false ? 'You are offline. Reconnect and try again.' : 'Cannot reach the server. Check the connection and try again.');
    offline.status = 0; offline.network = true;
    throw offline;
  }
  if (response.status === 204) return null;
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(response.status === 400 && json.details ? 'Please check the highlighted details and try again.' : json.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return json.data ?? json;
}

export const api = {
  login: (email, password, remember) => request('/api/auth/login', { method: 'POST', body: { email, password, remember } }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me'),
  products: {
    list: () => request('/api/products'),
    create: body => request('/api/products', { method: 'POST', body }),
    update: (id, body) => request(`/api/products/${id}`, { method: 'PUT', body }),
    remove: id => request(`/api/products/${id}`, { method: 'DELETE' }),
  },
  repairs: {
    list: () => request('/api/repairs'),
    create: body => request('/api/repairs', { method: 'POST', body }),
    update: (id, body) => request(`/api/repairs/${id}`, { method: 'PUT', body }),
    setStatus: (id, status) => request(`/api/repairs/${id}/status`, { method: 'PATCH', body: { status } }),
    remove: id => request(`/api/repairs/${id}`, { method: 'DELETE' }),
  },
  notifications: {
    list: () => request('/api/notifications?limit=40'),
    read: id => request(`/api/notifications/${id}/read`, { method: 'POST' }),
    readAll: () => request('/api/notifications/read-all', { method: 'POST' }),
    settings: () => request('/api/notifications/settings'),
    saveSettings: body => request('/api/notifications/settings', { method: 'PUT', body }),
  },
  settings: {
    shop: () => request('/api/settings/shop'),
    saveShop: body => request('/api/settings/shop', { method: 'PUT', body }),
  },
  orders: {
    list: () => request('/api/orders'),
    create: body => request('/api/orders', { method: 'POST', body }),
    update: (id, body) => request(`/api/orders/${id}`, { method: 'PUT', body }),
    setStatus: (id, status, reason) => request(`/api/orders/${id}/status`, { method: 'PATCH', body: { status, reason } }),
  },
  public: {
    catalogue: () => request('/api/public/catalogue'),
    order: body => request('/api/public/orders', { method: 'POST', body }),
    track: (number, phone) => request(`/api/public/orders/track?${new URLSearchParams({ number, phone })}`),
    trackRepair: (number, phone) => request(`/api/public/repairs/track?${new URLSearchParams({ number, phone })}`),
    repair: body => request('/api/public/repairs', { method: 'POST', body }),
    receipt: token => request(`/api/public/receipts/${encodeURIComponent(token)}`),
  },
  units: {
    lookup: imei => request(`/api/units/lookup?${new URLSearchParams({ imei })}`),
  },
  sales: {
    list: (params = { days: 30 }) => request(`/api/sales?${new URLSearchParams(params)}`),
    create: body => request('/api/sales', { method: 'POST', body }),
    refund: (number, body) => request(`/api/sales/${number}/refunds`, { method: 'POST', body }),
  },
};

// Frontend product form state -> API payload. A data: URL means a new image was chosen.
const imageFields = url => ({ imageData: url?.startsWith('data:') ? url : undefined, removeImage: !url });
export const productPayload = product => ({
  name: product.name,
  brand: product.brand || '',
  category: product.category || '',
  description: product.detail || '',
  type: product.condition,
  imeiTracked: Boolean(product.imeiTracked),
  publish: product.publish !== false,
  optionNames: product.optionNames,
  ...imageFields(product.imageUrl),
  variants: product.variants.map(variant => ({
    id: variant.id,
    options: Object.fromEntries(product.optionNames.map(name => [name, (variant.options?.[name] || '').trim()])),
    barcode: variant.code,
    costPrice: Number(variant.cost) || 0,
    sellingPrice: Number(variant.price) || 0,
    stock: Math.max(0, Math.floor(Number(variant.stock) || 0)),
    imeis: product.imeiTracked ? (variant.imeis || []) : undefined,
    ...imageFields(variant.imageUrl),
  })),
});
