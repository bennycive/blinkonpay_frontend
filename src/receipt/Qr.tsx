import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

export function Qr({ value, label }: { value: string; label: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toString(value, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })
      .then((svg) => setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
      .catch(() => setSrc(''));
  }, [value]);
  return <div className="qr">{src && <img src={src} alt={label} />}</div>;
}
