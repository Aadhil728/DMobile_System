import React, { createContext, useContext } from 'react';
import { shop as defaults } from '../shop';

// Shop details (name, logo, address, receipt text). Starts from src/shop.js, then the server's saved settings replace it.
const ShopContext = createContext(defaults);
export const ShopProvider = ({ value, children }) => <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
export const useShop = () => useContext(ShopContext);
