import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import TopBar from '../components/TopBar.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { Loader, Notice, Empty, Tabs } from '../components/ui.jsx';
import { ORDER_STATUS, BILL_STATUS, time } from '../utils/format.js';
import { money } from '../utils/format.js';

export default function OrdersPage() {
  const [tab, setTab] = useState('active');
  const nav = useNavigate();
  const path =
    tab === 'billing' ? '/bills?status=unpaid,pending' : tab === 'ready' ? '/orders?status=ready' : '/orders?status=new,preparing';
  const { data, loading, error, reload } = useFetch(path);
  const [err, setErr] = useState('');

  async function serve(id) {
    setErr('');
    try {
      await api(`/orders/${id}/status`, { method: 'PATCH', body: { status: 'served' } });
    } catch (e) {
      setErr(e.message);
    }
    reload();
  }

  const list = tab === 'billing' ? data?.bills : data?.orders;

  return (
    <>
      <TopBar title="Orders" />
      <main className="page">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'active', label: 'Active' },
            { value: 'ready', label: 'Ready' },
            { value: 'billing', label: 'Billing' },
          ]}
        />
        {err && <Notice type="error">{err}</Notice>}
        {error && <Notice type="error">{error}</Notice>}
        {loading && !data && <Loader />}
        {data && list?.length === 0 && (
          <Empty title={tab === 'billing' ? 'No bills waiting' : 'Nothing here right now'} text="Updates appear here live." />
        )}

        {tab !== 'billing' &&
          list?.map((o) => (
            <section className="card tappable" key={o._id} onClick={() => nav(`/table/${o.table}`)}>
              <div className="round-head">
                <b>Table {o.tableName}</b>
                <span className="muted small">Round {o.roundNo} · {time(o.createdAt)}</span>
                <StatusPill map={ORDER_STATUS} status={o.status} />
              </div>
              <p className="muted small">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</p>
              {o.status === 'ready' && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={(e) => { e.stopPropagation(); serve(o._id); }}
                >
                  <Check size={16} /> Mark as Served
                </button>
              )}
            </section>
          ))}

        {tab === 'billing' &&
          list?.map((b) => (
            <section className="card tappable" key={b._id} onClick={() => nav(`/table/${b.table}/bill`)}>
              <div className="round-head">
                <b>Table {b.tableName}</b>
                <StatusPill map={BILL_STATUS} status={b.status} />
              </div>
              <div className="session-head">
                <span className="muted small">{b.billNo}</span>
                <b className="green">{money(b.total)}</b>
              </div>
            </section>
          ))}
      </main>
    </>
  );
}
