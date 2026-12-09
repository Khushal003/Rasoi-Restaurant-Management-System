import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { Empty, Loader, PageHead, Tabs } from '../../components/ui.jsx';
import { agoLabel, money, tableLabel, time } from '../../utils/format.js';

// Recent activity lists successful bill payments only.
export default function OwnerActivity() {
  const [tab, setTab] = useState('all');
  const { data, loading } = useFetch(tab === 'all' ? '/activity' : `/activity?method=${tab}`);
  const items = data?.activity || [];
  return (
    <>
      <PageHead title="Recent activity" back="/owner/more" />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'all', label: 'All payments' }, { value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }]} />
      {loading && !data && <Loader />}
      {data && items.length === 0 && <Empty title="No payments yet" text="Successful bill payments appear here." />}
      <div className="scrollbox">
        {items.length > 0 && (
          <section className="card timeline">
            {items.map((a) => (
              <div className="tl-row" key={a._id}>
                <span className="ico ico-green"><CheckCircle2 size={16} /></span>
                <div className="grow">
                  <b>{tableLabel(a.tableName)} · {money(a.amount)}</b>
                  <p className="green sm">Payment successful{a.method ? ` · ${a.method.toUpperCase()}` : ''}</p>
                  <p className="muted sm">{time(a.createdAt)} · {agoLabel(a.createdAt)}</p>
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    </>
  );
}
