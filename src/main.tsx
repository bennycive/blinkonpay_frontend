import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource/poppins/latin-300.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource-variable/figtree';
import './console.css';
import './auth.css';
import './pay.css';
import './overview.css';
import { AdminApp } from './admin/Admin';
import { Checkout } from './Checkout';
import { Docs } from './docs/Docs';
import { ConsoleApp } from './console/App';
import { Landing } from './Landing';
import { NetworkStatus } from './NetworkStatus';
import { ReceiptPage } from './receipt/Page';

// loaded only when opened: it carries the QR code reader
const VerifyReceipt = lazy(() => import('./receipt/Verify').then((m) => ({ default: m.VerifyReceipt })));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/checkout/:token" element={<Checkout />} />
        <Route path="/receipt/:token" element={<ReceiptPage />} />
        <Route path="/verify-receipt" element={<Suspense fallback={null}><VerifyReceipt /></Suspense>} />
        <Route path="/docs" element={<Navigate to="/docs/start/overview" replace />} />
        <Route path="/docs/:section/:page" element={<Docs />} />
        <Route path="/app/*" element={<ConsoleApp />} />
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="*" element={<Landing />} />
      </Routes>
    </BrowserRouter>
    <NetworkStatus />
  </StrictMode>,
);
