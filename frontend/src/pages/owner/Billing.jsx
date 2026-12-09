import { useState } from 'react';
import { Download, Printer, QrCode, Receipt } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import Sheet from '../../components/Sheet.jsx';
import QrSheet from '../../components/QrSheet.jsx';
import { Empty, Loader, Notice, PageHead, StatusPill, Tabs } from '../../components/ui.jsx';
import { BILL_STATUS, money, dateTime, tableLabel } from '../../utils/format.js';
import { downloadReceipt, printReceipt } from '../../utils/receipt.js';

export default function OwnerBilling() {
  const [tab, setTab] = useState('pending');
  const [range, setRange] = useState('today');
  const bills = useFetch(`/bills?status=${tab === 'pending' ? 'unpaid,pending' : 'paid'}&range=${range}`);
  const rest = useFetch('/restaurant');
  const [open, setOpen] = useState(null);
  const [qr, setQr] = useState(false);
  const list = bills.data?.bills || [];
  const r = rest.data?.restaurant || {};

  return (
    <>
      <PageHead title="Billing" back="/owner/more" right={<button className="btn btn-soft btn-sm" onClick={() => setQr(true)}><QrCode size={14} /> Add QR Code</button>} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'pending', label: 'Awaiting payment' }, { value: 'paid', label: 'Paid' }]} />
      <div className="chips">
        {['today', 'week', 'month'].map((x) => <button key={x} className={`chip ${range === x ? 'on' : ''}`} onClick={() => setRange(x)}>{x === 'today' ? 'Today' : x === 'week' ? 'This week' : 'This month'}</button>)}
      </div>
      {bills.error && <Notice type="error">{bills.error}</Notice>}
      {bills.loading && !bills.data && <Loader />}
      {bills.data && list.length === 0 && <Empty icon={Receipt} title="No bills here" text={tab === 'paid' ? 'Paid bills appear here.' : 'Nothing is waiting for payment.'} />}
      <div className="scrollbox">
        {list.map((b) => (
          <button key={b._id} className="card ocard tap left" onClick={() => setOpen(b)}>
            <div className="ocard-top">
              <span className="ico ico-amber"><Receipt size={17} /></span>
              <div className="grow"><b>{tableLabel(b.tableName)}</b><p className="muted sm">{b.billNo} · {dateTime(b.paidAt || b.createdAt)}</p></div>
              <div className="right"><b>{money(b.total)}</b><StatusPill map={BILL_STATUS} status={b.status} /></div>
            </div>
          </button>
        ))}
      </div>

      {open && (
        <Sheet title={`Bill ${open.billNo}`} onClose={() => setOpen(null)} tall footer={open.status === 'paid' && (
          <>
            <button className="btn btn-outline grow" onClick={() => printReceipt({ restaurant: r, bill: open })}><Printer size={15} /> Print Receipt</button>
            <button className="btn btn-primary grow" onClick={() => downloadReceipt({ restaurant: r, bill: open })}><Download size={15} /> Download Receipt</button>
          </>
        )}>
          <div className="kv"><span>Table</span><b>{tableLabel(open.tableName)}</b></div>
          <div className="kv"><span>Status</span><StatusPill map={BILL_STATUS} status={open.status} /></div>
          {open.paymentMethod && <div className="kv"><span>Paid by</span><b>{open.paymentMethod.toUpperCase()}</b></div>}
          <table className="bill-table">
            <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
            <tbody>{open.items.map((i, k) => <tr key={k}><td>{i.name}</td><td>{i.qty}</td><td>{money(i.price)}</td><td>{money(i.lineTotal)}</td></tr>)}</tbody>
          </table>
          <div className="totals">
            <div><span>Subtotal</span><span>{money(open.subtotal)}</span></div>
            {open.discount > 0 && <div><span>Discount</span><span>- {money(open.discount)}</span></div>}
            {open.cgstRate > 0 && <div><span>CGST ({open.cgstRate}%)</span><span>{money(open.cgst)}</span></div>}
            {open.sgstRate > 0 && <div><span>SGST ({open.sgstRate}%)</span><span>{money(open.sgst)}</span></div>}
            <div className="grand"><span>Total</span><span>{money(open.total)}</span></div>
          </div>
        </Sheet>
      )}
      {qr && <QrSheet onClose={() => setQr(false)} canEdit />}
    </>
  );
}
