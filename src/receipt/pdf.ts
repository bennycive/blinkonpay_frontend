// The receipt as a PDF, 80 mm wide, as long as its content. It is drawn on a canvas and
// placed in a one-page PDF as a picture, so it downloads at once with no print window.
import QRCode from 'qrcode';
import type { Pair, Slip } from './model';

const WIDTH = 302;   // 80 mm at 96 dpi
const SCALE = 3;     // sharp when printed or zoomed
const PAD = 20;
const TALL = 1800;
const MONO = '"Courier New", ui-monospace, Menlo, Consolas, monospace';

const image = (src: string) => new Promise<HTMLImageElement | null>((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

async function draw(slip: Slip, verifyUrl: string): Promise<HTMLCanvasElement> {
  await document.fonts?.ready;
  const logo = await image('/blinqon-wordmark.svg');
  const sheet = document.createElement('canvas');
  sheet.width = WIDTH * SCALE;
  sheet.height = TALL * SCALE;
  const c = sheet.getContext('2d')!;
  c.scale(SCALE, SCALE);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, WIDTH, TALL);

  let y = 24;
  const inner = WIDTH - 2 * PAD;
  const font = (px: number, bold = false) => { c.font = `${bold ? 'bold ' : ''}${px}px ${MONO}`; c.fillStyle = '#000'; };

  /** breaks between letters, so long numbers and words always fit */
  const wrap = (text: string, width: number) => {
    const lines: string[] = [];
    let line = '';
    for (const ch of Array.from(text)) {
      if (line && c.measureText(line + ch).width > width) { lines.push(line); line = ch; } else line += ch;
    }
    return [...lines, line];
  };
  const center = (text: string, px: number, bold = false) => {
    font(px, bold);
    c.textAlign = 'center';
    for (const line of wrap(text, inner)) { c.fillText(line, WIDTH / 2, y); y += px * 1.55; }
  };
  const pair = ([key, value]: Pair, px = 12, bold = false) => {
    font(px, bold);
    c.textAlign = 'left';
    c.fillText(key, PAD, y);
    const lines = wrap(value, Math.max(90, inner - c.measureText(key).width - 10));
    c.textAlign = 'right';
    for (const line of lines) { c.fillText(line, WIDTH - PAD, y); y += px * 1.5; }
  };
  const rule = () => {
    y += 3;
    c.save();
    c.strokeStyle = 'rgba(0,0,0,.6)';
    c.setLineDash([3, 3]);
    c.beginPath(); c.moveTo(PAD, y); c.lineTo(WIDTH - PAD, y); c.stroke();
    c.restore();
    y += 17;
  };

  // BlinqOn Pay
  const height = 22;
  const logoWidth = logo ? (height * logo.naturalWidth) / logo.naturalHeight : 0;
  c.font = 'bold 18px Poppins, "Segoe UI", sans-serif';
  const left = (WIDTH - logoWidth - (logo ? 6 : 0) - c.measureText(logo ? 'Pay' : 'BlinqOn Pay').width) / 2;
  if (logo) c.drawImage(logo, left, y - 4, logoWidth, height);
  c.fillStyle = '#000'; c.textAlign = 'left';
  c.fillText(logo ? 'Pay' : 'BlinqOn Pay', logo ? left + logoWidth + 6 : left, y + 13);
  y += 42;
  center(slip.title, 13, true);
  center(slip.subtitle, 11);

  rule();
  slip.head.forEach((p) => pair(p));
  rule();
  pair(['ITEM', 'AMOUNT'], 12, true);
  pair(slip.item);
  rule();
  pair(slip.total, 14, true);
  slip.details.forEach((p) => pair(p));
  rule();

  const code = QRCode.create(verifyUrl, { errorCorrectionLevel: 'M' });
  const size = code.modules.size;
  const box = 132;
  const cell = box / size;
  c.fillStyle = '#000';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (code.modules.data[row * size + col]) c.fillRect((WIDTH - box) / 2 + col * cell, y + row * cell, cell + 0.35, cell + 0.35);
    }
  }
  y += box + 18;
  center(slip.scan, 11);
  rule();
  center(slip.thanks, 12, true);
  center(slip.end, 11);
  y += 8;

  // cut the paper to its content
  const out = document.createElement('canvas');
  out.width = WIDTH * SCALE;
  out.height = Math.ceil(y) * SCALE;
  out.getContext('2d')!.drawImage(sheet, 0, 0);
  return out;
}

/** A one-page PDF whose page is the receipt picture (JPEG). */
async function pdfOf(canvas: HTMLCanvasElement): Promise<Blob> {
  const jpeg = await new Promise<Uint8Array>((resolve, reject) => canvas.toBlob((blob) => {
    if (!blob) reject(new Error('The receipt could not be drawn.'));
    else void blob.arrayBuffer().then((b) => resolve(new Uint8Array(b)));
  }, 'image/jpeg', 0.95));
  const width = (80 * 72) / 25.4;
  const height = (width * canvas.height) / canvas.width;
  const text = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? text.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, ...parts: (string | Uint8Array)[]) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
    parts.forEach(push);
    push('\nendobj\n');
  };
  const content = `q ${width.toFixed(2)} 0 0 ${height.toFixed(2)} 0 0 cm /Im0 Do Q`;
  push('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width.toFixed(2)} ${height.toFixed(2)}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
  object(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  object(5, `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream');
  const xref = length;
  push(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((i) => `${String(offsets[i]).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

export async function downloadReceiptPdf(slip: Slip, verifyUrl: string) {
  const url = URL.createObjectURL(await pdfOf(await draw(slip, verifyUrl)));
  const link = document.createElement('a');
  link.href = url;
  link.download = `receipt-${slip.head[0][1]}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
