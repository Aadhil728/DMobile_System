import React, { createContext, useContext } from 'react';

// Signed-in person, so the top bar can show the avatar menu on every page.
const AccountContext = createContext({ user: null, roleName: '', onLogout: () => {} });
export const AccountProvider = ({ value, children }) => <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
export const useAccount = () => useContext(AccountContext);
