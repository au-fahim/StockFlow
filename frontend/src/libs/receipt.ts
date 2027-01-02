export type ReceiptPaper = 'thermal' | 'a4';

/** Plain CSS, because the downloaded file has to look the same without the app. */
export const receiptCss = `
.receipt,.receipt *{box-sizing:border-box;margin:0;padding:0;border:0 solid #111}
.receipt{width:80mm;max-width:100%;margin:0 auto;padding:5mm 4mm;background:#fff;color:#111;font:12px/1.5 Inter,"Segoe UI",Roboto,Arial,sans-serif;text-align:left}
.receipt.a4{width:180mm;padding:10mm;font-size:14px}
.receipt header{text-align:center;padding-bottom:12px;border-bottom:1px dashed #777}
.receipt img{display:block;width:auto;height:auto;max-width:45mm;max-height:18mm;margin:0 auto 6px;object-fit:contain}
.receipt h2{font-size:1.4em;line-height:1.25;font-weight:700;color:#111;overflow-wrap:anywhere}
.receipt small{display:block;font-size:.86em;color:#333}
.receipt .number{margin-top:8px;font-weight:700;overflow-wrap:anywhere}
.receipt table{width:100%;border-collapse:collapse}
.receipt .items{border-bottom:1px dashed #777}
.receipt td,.receipt th{padding:6px 0;vertical-align:top;font-weight:400;text-align:left;overflow-wrap:anywhere}
.receipt td:last-child{padding-left:10px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.receipt .totals th,.receipt .totals td{padding:2px 0}
.receipt .totals tr:first-child>*{padding-top:10px}
.receipt .totals .total>*{padding:5px 0;font-size:1.2em;font-weight:700}
.receipt footer{margin-top:10px;padding-top:10px;border-top:1px dashed #777;text-align:center}
@media print{.receipt{width:100%!important}.receipt.a4{padding:0}.receipt tr{break-inside:avoid}}
`;

/** Thermal rolls have no fixed length, so the page is made as long as the receipt. */
export const pageRule = (receipt: HTMLElement, paper: ReceiptPaper) =>
  paper === 'a4' ? '@page{size:A4;margin:12mm}' : `@page{size:80mm ${Math.ceil((receipt.offsetHeight * 25.4) / 96) + 4}mm;margin:0}`;

const escapeHtml = (value: string) => value.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char] ?? char);

const toDataUrl = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Image not available');
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
};

/** The receipt as one HTML file that opens and prints without the app. */
const receiptFile = async (receipt: HTMLElement, paper: ReceiptPaper, title: string) => {
  const copy = receipt.cloneNode(true) as HTMLElement;
  const logo = copy.querySelector('img');
  // A logo host that blocks downloads leaves a normal link to the picture.
  if (logo) logo.src = await toDataUrl(logo.src).catch(() => logo.src);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
body{margin:0;padding:24px 12px;background:#eee}
${receiptCss}
@media print{body{padding:0;background:#fff}}
${pageRule(receipt, paper)}
</style>
</head>
<body>
${copy.outerHTML}
</body>
</html>`;
};

/** Prints only the receipt, also when it is open in a popup above another page. */
export async function printReceipt(receipt: HTMLElement, paper: ReceiptPaper, title: string) {
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.srcdoc = await receiptFile(receipt, paper, title);
  await new Promise((resolve) => {
    frame.onload = resolve;
    document.body.append(frame);
  });
  const page = frame.contentWindow;
  if (!page) return;
  page.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 1000));
  // Browsers suggest the title of the main page as the PDF file name.
  const previousTitle = document.title;
  document.title = title;
  page.focus();
  page.print();
  document.title = previousTitle;
}

export async function downloadReceipt(receipt: HTMLElement, paper: ReceiptPaper, title: string) {
  const html = await receiptFile(receipt, paper, title);
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${title.replace(/[^\w.-]+/g, '-')}.html`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
