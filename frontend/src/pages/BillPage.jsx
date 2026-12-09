import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { QrCode, Printer, Download, CheckCircle2, Receipt } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import TopBar from '../components/TopBar.jsx';
import Sheet from '../components/Sheet.jsx';
import { Loader, Notice, Field } from '../components/ui.jsx';
import { ChefHatMark } from '../components/Logo.jsx';
import { money, minutesSince, durationLabel, shortId } from '../utils/format.js';
import { downloadReceipt } from '../utils/receipt.js';

export default function BillPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const t = useFetch(`/tables/${id}`);
  const rest = useFetch('/restaurant');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [discount, setDiscount] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [qrOpen, setQrOpen] = useState(false);

  if (!t.data) {
    return (
      <>
        <TopBar back title="Generate Bill" />
        <main className="page">{t.loading ? <Loader /> : <Notice type="error">{t.error}</Notice>}</main>
      </>
    );
  }

  const { table, session, orders } = t.data;
  const current = t.data.bill || t.data.lastBill;
  const r = rest.data?.restaurant || {};
  const isOwner = user.role === 'owner';

  async function run(action) {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await action();
      if (res?.message) setMsg(res.message);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
      t.reload();
    }
  }

  const generate = (disc) =>
    run(() => api(`/sessions/${session._id}/bill`, { method: 'POST', body: { discount: Number(disc) || 0 } }));
  const pay = () => run(() => api(`/bills/${current._id}/pay`, { method: 'POST', body: { method, reference } }));
  const confirm = () => run(() => api(`/bills/${current._id}/confirm-upi`, { method: 'POST' }));

  return (
    <>
      <TopBar back title="Generate Bill" />
      <main className="page">
        <section className="card bill-hero">
          <div className="table-badge"><Receipt size={18} /></div>
          <div>
            <h3>Table {table.name}</h3>
            <p>{session ? `Session #S${shortId(session._id)} · ${durationLabel(minutesSince(session.startedAt))}` : `Bill ${current?.billNo || ''}`}</p>
          </div>
        </section>
        {err && <Notice type="error">{err}</Notice>}
        {msg && <Notice type="success">{msg}</Notice>}

        {!current && session && (
          <section className="card">
            <p className="muted small">The bill covers every round ordered in this session.</p>
            {isOwner && (
              <Field label="Discount (₹, optional)">
                <input className="input" type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
              </Field>
            )}
            <button className="btn btn-primary" disabled={busy || !orders.length} onClick={() => generate(discount)}>
              <Receipt size={18} /> Generate Bill
            </button>
          </section>
        )}

        {!current && !session && <Notice type="error">No bill found for this table.</Notice>}

        {current && (
          <>
            <section className="card print-area bill">
              <div className="bill-brand" style={{ borderTop: 0, paddingTop: 0 }}>
                <ChefHatMark size={34} />
                <div>
                  <b>{r.name}</b>
                  {r.address && <p className="muted small" style={{ margin: 0 }}>{r.address}</p>}
                  {r.phone && <p className="muted small" style={{ margin: 0 }}>{r.phone}</p>}
                </div>
              </div>
              <div className="bill-meta">
                <span>Bill no.</span><b>{current.billNo}</b>
                <span>Table</span><b>{current.tableName}</b>
                <span>Date</span><b>{new Date(current.createdAt).toLocaleString('en-IN')}</b>
              </div>
              <table className="bill-table">
                <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
                <tbody>
                  {current.items.map((it, i) => (
                    <tr key={i}><td>{it.name}</td><td>{it.qty}</td><td>{money(it.price)}</td><td>{money(it.lineTotal)}</td></tr>
                  ))}
                </tbody>
              </table>
              <div className="totals">
                <div><span>Subtotal</span><span>{money(current.subtotal)}</span></div>
                {current.discount > 0 && <div><span>Discount</span><span>- {money(current.discount)}</span></div>}
                {current.cgstRate > 0 && <div><span>Tax ({current.cgstRate + (current.sgstRate || 0)}%)</span><span>{money((current.cgst || 0) + (current.sgst || 0))}</span></div>}
                <div className="grand"><span>Total Amount</span><span>{money(current.total)}</span></div>
              </div>
              {current.status === 'paid' && <p className="paid-stamp">PAID · {current.paymentMethod?.toUpperCase()}</p>}
            </section>

            {current.status === 'unpaid' && (
              <section className="card">
                {isOwner && session && (
                  <div className="row discount-row">
                    <input className="input" type="number" min="0" placeholder="Discount ₹" value={discount} onChange={(e) => setDiscount(e.target.value)} />
                    <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => generate(discount)}>Apply</button>
                  </div>
                )}
                <div className="pay-line">
                  <button className={`radio ${method === 'cash' ? 'on' : ''}`} onClick={() => setMethod('cash')} aria-pressed={method === 'cash'}><i />Cash</button>
                  <button className={`radio ${method === 'upi' ? 'on' : ''}`} onClick={() => setMethod('upi')} aria-pressed={method === 'upi'}><i />UPI</button>
                  {method === 'upi' && (
                    <button className="btn btn-primary" onClick={() => setQrOpen(true)}>
                      <QrCode size={16} /> Add QR Code
                    </button>
                  )}
                </div>
                {method === 'upi' && (
                  <Field label="UPI reference (optional)">
                    <input className="input" maxLength={60} value={reference} onChange={(e) => setReference(e.target.value)} />
                  </Field>
                )}
                <button className="btn btn-primary" disabled={busy} onClick={pay}>
                  Proceed to Payment
                </button>
              </section>
            )}

            {current.status === 'pending' && (
              <section className="card">
                <Notice type="info">
                  UPI payment of ₹{current.total} is awaiting confirmation. Confirm once the money has arrived.
                </Notice>
                <button className="btn btn-primary" disabled={busy} onClick={confirm}>
                  <CheckCircle2 size={18} /> Confirm UPI Received
                </button>
              </section>
            )}

            {current.status === 'paid' && (
              <section className="card">
                <Notice type="success">Payment of ₹{current.total} recorded successfully.</Notice>
                <div className="row">
                  <button className="btn btn-outline" onClick={() => window.print()}><Printer size={16} /> Print</button>
                  <button className="btn btn-outline" onClick={() => downloadReceipt({ restaurant: r, bill: current, tableName: current.tableName })}>
                    <Download size={16} /> Download
                  </button>
                </div>
                <button className="btn btn-primary back-floor" onClick={() => nav('/floor', { replace: true })}>Back to Floor</button>
              </section>
            )}
          </>
        )}
      </main>

      {qrOpen && (
        <Sheet title="UPI QR code" onClose={() => setQrOpen(false)}>
          {r.upiQrImage ? (
            <img className="qr" src={r.upiQrImage} alt="UPI QR code" />
          ) : (
            <Notice type="info">No QR code yet. The owner can upload one in Settings.</Notice>
          )}
          {r.upiId && <p className="center muted small">UPI ID: {r.upiId}</p>}
        </Sheet>
      )}
    </>
  );
}
