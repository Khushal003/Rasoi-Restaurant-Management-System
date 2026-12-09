const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

// Receipt built only from saved bill data: original dish names and the prices charged at the time of ordering.
export function receiptHtml({ restaurant = {}, bill, session }) {
  const rows = bill.items
    .map((i) => `<tr><td>${esc(i.name)}</td><td class="n">${i.qty}</td><td class="n">${inr(i.price)}</td><td class="n">${inr(i.lineTotal)}</td></tr>`)
    .join('');
  const method = bill.paymentMethod ? bill.paymentMethod.toUpperCase() : '';
  const paid = bill.status === 'paid';
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(bill.billNo)}</title>
<style>
*{box-sizing:border-box}body{font-family:'Segoe UI',Arial,sans-serif;max-width:340px;margin:20px auto;padding:0 12px;color:#17261e;font-size:13px}
h1{font-size:18px;margin:0;text-align:center}.c{text-align:center;color:#5d6b64;font-size:12px;margin:2px 0}
hr{border:0;border-top:1px dashed #b9c4bd;margin:10px 0}table{width:100%;border-collapse:collapse}th{font-size:11px;color:#5d6b64;text-align:left;padding:4px 0;border-bottom:1px solid #dfe7e2}
td{padding:4px 0;vertical-align:top}.n{text-align:right;white-space:nowrap}th.n{text-align:right}.meta td{padding:2px 0}.tot td{padding:3px 0}
.grand td{border-top:1px solid #17261e;font-weight:700;font-size:15px;padding-top:6px}.stamp{text-align:center;margin:12px 0 4px;font-weight:700;color:#0f8556;letter-spacing:.5px}
</style></head><body>
<h1>${esc(restaurant.name || 'Rasoi')}</h1>
${restaurant.address ? `<p class="c">${esc(restaurant.address)}</p>` : ''}${restaurant.phone ? `<p class="c">Tel: ${esc(restaurant.phone)}</p>` : ''}
<hr>
<table class="meta">
<tr><td>Bill no.</td><td class="n">${esc(bill.billNo)}</td></tr>
<tr><td>Table</td><td class="n">${esc(bill.tableName)}</td></tr>
${session?.guests ? `<tr><td>Guests</td><td class="n">${session.guests}</td></tr>` : ''}
${session?.startedAt ? `<tr><td>Seated</td><td class="n">${esc(when(session.startedAt))}</td></tr>` : ''}
<tr><td>${paid ? 'Paid on' : 'Generated'}</td><td class="n">${esc(when(paid ? bill.paidAt : bill.createdAt))}</td></tr>
</table>
<hr>
<table><tr><th>Item</th><th class="n">Qty</th><th class="n">Price</th><th class="n">Amount</th></tr>${rows}</table>
<hr>
<table class="tot">
<tr><td>Subtotal</td><td class="n">${inr(bill.subtotal)}</td></tr>
${bill.discount ? `<tr><td>Discount</td><td class="n">- ${inr(bill.discount)}</td></tr>` : ''}
${bill.cgstRate ? `<tr><td>CGST (${bill.cgstRate}%)</td><td class="n">${inr(bill.cgst)}</td></tr>` : ''}
${bill.sgstRate ? `<tr><td>SGST (${bill.sgstRate}%)</td><td class="n">${inr(bill.sgst)}</td></tr>` : ''}
<tr class="grand"><td>Total</td><td class="n">${inr(bill.total)}</td></tr>
</table>
<hr>
<p class="stamp">${paid ? `PAID${method ? ` · ${esc(method)}` : ''}` : 'PAYMENT PENDING'}</p>
<p class="c">Thank you for dining with us!</p>
</body></html>`;
}

export function downloadReceipt(args) {
  const blob = new Blob([receiptHtml(args)], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `receipt-${args.bill.billNo}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// Prints the receipt alone (not the whole app) through a hidden frame.
export function printReceipt(args) {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(receiptHtml(args));
  doc.close();
  setTimeout(() => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 1500);
  }, 250);
}
