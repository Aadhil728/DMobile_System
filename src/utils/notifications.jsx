import React, { createContext, useContext } from 'react';

// Notification state lives in App; the bell in each page header reads it from here.
const NotificationsContext = createContext(null);
export const NotificationsProvider = ({ value, children }) => <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
export const useNotifications = () => useContext(NotificationsContext);
