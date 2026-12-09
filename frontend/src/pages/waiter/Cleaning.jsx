import { useState } from 'react';
import { Brush, Sparkles } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Empty, Notice, PageHead, StatusPill, Tabs } from '../../components/ui.jsx';
import { TABLE_STATUS, tableLabel, time } from '../../utils/format.js';

export default function WaiterCleaning() {
  const toast = useToast();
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
      toast(`${tableLabel(t.name)} is available again`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
      reload();
    }
  }

  return (
    <>
      <PageHead title="Table cleaning" />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'required', label: 'Cleaning required', count: count('cleaning') }, { value: 'available', label: 'Available', count: count('available') }]} />
      {err && <Notice type="error">{err}</Notice>}
      {list.length === 0 && <Empty icon={Sparkles} title={tab === 'required' ? 'All tables are clean' : 'No available tables'} text={tab === 'required' ? 'Tables appear here after a bill is paid.' : ''} />}
      <div className="scrollbox">
        {list.map((t) => (
          <section className="card clean" key={t._id}>
            <span className="ico ico-amber"><Brush size={17} /></span>
            <div className="grow"><b>{tableLabel(t.name)} · {t.capacity} seats</b><p className="muted sm">{tab === 'required' ? `Left at ${time(t.updatedAt)}` : `${t.floor} · ${t.section}`}</p></div>
            {tab === 'required'
              ? <button className="btn btn-orange btn-sm" disabled={busy === t._id} onClick={() => clean(t)}>Mark cleaned</button>
              : <StatusPill map={TABLE_STATUS} status={t.status} />}
          </section>
        ))}
      </div>
    </>
  );
}
