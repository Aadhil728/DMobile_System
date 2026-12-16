import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { PwaProvider } from './utils/pwa';
import './index.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><PwaProvider><App /></PwaProvider></React.StrictMode>
);
