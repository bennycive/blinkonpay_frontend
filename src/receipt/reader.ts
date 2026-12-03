// Reads the QR code out of a receipt picture or downloaded PDF, inside the browser.
// The file is never sent anywhere.
import jsQR from 'jsqr';

export type ReadResult = { code: string } | { error: string };

const MAX = 15 * 1024 * 1024;
const NO_CODE = 'No receipt code was found in this file. The picture may be too small or blurry.';

/** The picture inside a BlinqOn Pay receipt PDF, or null. */
function jpegInPdf(bytes: Uint8Array<ArrayBuffer>): Blob | null {
  const text = new TextDecoder('latin1').decode(bytes);
  const filter = text.indexOf('/DCTDecode');
  const marker = filter < 0 ? -1 : text.indexOf('stream\n', filter);
  if (marker < 0) return null;
  const start = marker + 'stream\n'.length;
  const end = text.indexOf('\nendstream', start);
  // latin1 gives one character for each byte, so positions in the text are positions in the file
  const jpeg = bytes.slice(start, end);
  return end > 0 && jpeg[0] === 0xff && jpeg[1] === 0xd8 ? new Blob([jpeg], { type: 'image/jpeg' }) : null;
}

function scan(bitmap: ImageBitmap): string | null {
  // a code in a screenshot may be small or large: try a few sizes
  for (const scale of [1, 0.6, 1.6, 0.35]) {
    const width = Math.max(80, Math.round(bitmap.width * scale));
    const height = Math.max(80, Math.round(bitmap.height * scale));
    if (width > 4200 || height > 8000) continue;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d', { willReadFrequently: true })!;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, width, height);
    c.drawImage(bitmap, 0, 0, width, height);
    const found = jsQR(c.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: 'attemptBoth' });
    if (found?.data) return found.data;
  }
  return null;
}

export async function readReceiptCode(file: File): Promise<ReadResult> {
  if (file.size > MAX) return { error: 'This file is too large (the limit is 15 MB).' };
  const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!pdf && !file.type.startsWith('image/')) return { error: 'Choose a picture or a PDF file.' };
  const blob = pdf ? jpegInPdf(new Uint8Array(await file.arrayBuffer())) : file;
  if (!blob) return { error: 'Upload the PDF downloaded from BlinqOn Pay, or a picture of the receipt.' };
  const bitmap = await createImageBitmap(blob).catch(() => null);
  if (!bitmap) return { error: NO_CODE };
  const code = scan(bitmap);
  bitmap.close();
  return code ? { code } : { error: NO_CODE };
}
