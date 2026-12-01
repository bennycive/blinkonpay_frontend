import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import '@fontsource/poppins/latin-300.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource-variable/figtree';
import './console.css';
import './auth.css';
import './pay.css';
import { AdminApp } from './admin/Admin';
import { Checkout } from './Checkout';
import { ConsoleApp } from './console/App';
import { Landing } from './Landing';
import { NetworkStatus } from './NetworkStatus';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/checkout/:token" element={<Checkout />} />
        <Route path="/app/*" element={<ConsoleApp />} />
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="*" element={<Landing />} />
      </Routes>
    </BrowserRouter>
    <NetworkStatus />
  </StrictMode>,
);
