export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// All money math happens on the server. The client never supplies totals.
export function calculateBill(items, cfg, discount = 0) {
  const subtotal = round2(items.reduce((sum, i) => sum + i.lineTotal, 0));
  const disc = round2(Math.min(Math.max(Number(discount) || 0, 0), subtotal));
  const taxable = round2(subtotal - disc);
  const cgstRate = cfg.taxEnabled ? Number(cfg.cgstRate) || 0 : 0;
  const sgstRate = cfg.taxEnabled ? Number(cfg.sgstRate) || 0 : 0;
  const cgst = round2((taxable * cgstRate) / 100);
  const sgst = round2((taxable * sgstRate) / 100);
  const total = round2(taxable + cgst + sgst);
  return { subtotal, discount: disc, cgstRate, sgstRate, cgst, sgst, total };
}
