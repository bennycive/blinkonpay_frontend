// The receipt check pop-up, loaded only when opened: it carries the QR code reader.
import { Suspense, lazy } from 'react';

const Modal = lazy(() => import('./Verify').then((m) => ({ default: m.VerifyModal })));

export const VerifyDialog = (props: { link?: URLSearchParams; onClose: () => void }) => (
  <Suspense fallback={null}><Modal {...props} /></Suspense>
);
