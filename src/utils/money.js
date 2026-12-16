// Sri Lankan Rupees, e.g. "LKR 329,700.00"
export const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'LKR', currencyDisplay: 'code', minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const CURRENCY = 'LKR';
