import { useState } from 'react';
import { Sparkles, SprayCan, LayoutGrid, Brush } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import TopBar from '../components/TopBar.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { Notice, Empty, Tabs } from '../components/ui.jsx';
import { TABLE_STATUS, time } from '../utils/format.js';

export default function CleaningPage() {
  const { user } = useAuth();
  const { data, reload } = useFetch('/tables');
  const [tab, setTab] = useState('required');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const tables = data?.tables || [];
  const count = (s) => tables.filter((t) => t.status === s).length;
  const list = tables.filter((t) => (tab === 'required' ? t.status === 'cleaning' : t.status === 'available'));

  async function clean(t) {
    setBusy(t._id);
    setErr('');
    try {
      await api(`/tables/${t._id}/cleaned`, { method: 'POST' });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
      reload();
    }
  }

  return (
    <>
      <TopBar back={user.role === 'owner'} title="Table Cleaning" />
      <main className="page">
        <Tabs
          tone="orange"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'required', label: 'Cleaning Required', count: count('cleaning') },
            { value: 'available', label: 'Available', count: count('available') },
          ]}
        />
        {err && <Notice type="error">{err}</Notice>}
        {list.length === 0 ? (
          <Empty
            icon={Sparkles}
            title={tab === 'required' ? 'All tables are clean' : 'No available tables'}
            text={tab === 'required' ? 'Tables appear here after a bill is paid.' : ''}
          />
        ) : (
          list.map((t) => (
            <section className="card clean-card" key={t._id}>
              <span className="clean-ico"><LayoutGrid size={19} /></span>
              <div className="grow">
                <b>Table {t.name} · {t.capacity} seats</b>
                {/* The table record changes when the bill is paid, so its update time is when the party left. */}
                <p className="sub">{tab === 'required' ? `Last used: ${time(t.updatedAt)}` : t.section}</p>
              </div>
              {tab === 'required' ? (
                <div className="clean-side">
                  <SprayCan size={18} className="spark" />
                  <button className="btn btn-orange btn-sm" disabled={busy === t._id} onClick={() => clean(t)}>Mark Cleaned</button>
                </div>
              ) : (
                <StatusPill map={TABLE_STATUS} status={t.status} />
              )}
            </section>
          ))
        )}
        {tab === 'required' && (
          <div className="clean-help">
            <Brush size={30} />
            <span>Tap on a table to mark cleaning complete<br />and make it available again.</span>
          </div>
        )}
      </main>
    </>
  );
}
