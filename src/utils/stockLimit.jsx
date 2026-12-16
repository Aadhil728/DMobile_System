import React, { createContext, useContext } from 'react';

// One shop-wide "low stock" line. A variant with this many units or fewer counts as low.
const StockLimitContext = createContext(3);
export const StockLimitProvider = ({ value, children }) => <StockLimitContext.Provider value={value}>{children}</StockLimitContext.Provider>;
export const useStockLimit = () => useContext(StockLimitContext);
