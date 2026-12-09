// All money is stored as integer paise on the server. Convert only for display or input.
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export const formatMoney = (paise = 0) => inr.format(paise / 100);
export const toPaise = (rupees) => Math.round(Number(rupees) * 100);
export const clockTime = (value) =>
  new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const minutesSince = (value) =>
  Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
export const durationLabel = (value) => {
  const minutes = minutesSince(value);
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};
export const newRequestId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
