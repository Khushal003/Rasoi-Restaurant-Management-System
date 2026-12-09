import { useState } from 'react';
import { ChefHat, Utensils } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import TopBar from '../components/TopBar.jsx';
import { Loader, Notice, Empty, Tabs } from '../components/ui.jsx';
import { time, shortId } from '../utils/format.js';

const NEXT = {
  new: { to: 'preparing', label: 'Accept', cls: 'orange' },
  preparing: { to: 'ready', label: 'Mark Ready', cls: 'green' },
};
const TONE = { new: 'amber', preparing: 'green', ready: 'blue' };

export default function KitchenPage() {
  const [tab, setTab] = useState('new');
  // One fetch for all three columns so the tab counts are real.
  const { data, loading, error, reload } = useFetch('/orders?status=new,preparing,ready');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const all = data?.orders || [];
  const countOf = (s) => all.filter((o) => o.status === s).length;
  const orders = all.filter((o) => o.status === tab);

  async function advance(o) {
    setBusy(o._id);
    setErr('');
    try {
      await api(`/orders/${o._id}/status`, { method: 'PATCH', body: { status: NEXT[o.status].to } });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
      reload();
    }
  }

  return (
    <>
      <TopBar title="Kitchen Orders" />
      <main className="page">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'new', label: `New Orders (${countOf('new')})` },
            { value: 'preparing', label: `Preparing (${countOf('preparing')})` },
            { value: 'ready', label: `Ready (${countOf('ready')})` },
          ]}
        />
        {err && <Notice type="error">{err}</Notice>}
        {error && <Notice type="error">{error}</Notice>}
        {loading && !data && <Loader />}
        {data && orders.length === 0 && <Empty icon={ChefHat} title={`No ${tab} orders`} text="New orders appear here instantly." />}

        {orders.map((o) => (
          <section className={`card kcard ${o.status}`} key={o._id}>
            <span className={`dish-ico ico-${TONE[o.status] === 'amber' ? 'orange' : TONE[o.status]}`}><Utensils size={17} /></span>
            <div className="grow">
              <h4>Table {o.tableName} - Order #{shortId(o._id)}</h4>
              <p className="sub">{time(o.createdAt)} · {o.items.reduce((s, i) => s + i.qty, 0)} items · Round {o.roundNo}</p>
              <ul>
                {o.items.map((i) => <li key={i._id}>{i.name} ({i.qty})</li>)}
              </ul>
              {o.notes && <p className="note">Note: {o.notes}</p>}
            </div>
            <div className="kact">
              {NEXT[o.status] ? (
                <button className={`kbtn ${NEXT[o.status].cls}`} disabled={busy === o._id} onClick={() => advance(o)}>
                  {NEXT[o.status].label}
                </button>
              ) : (
                <span className="kbtn blue" style={{ display: 'grid', placeItems: 'center' }}>Ready</span>
              )}
            </div>
          </section>
        ))}
      </main>
    </>
  );
}
