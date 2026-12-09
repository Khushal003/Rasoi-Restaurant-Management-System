import { useState } from 'react';
import { Wallet, Sparkles } from 'lucide-react';
import useFetch from '../hooks/useFetch.js';
import TopBar from '../components/TopBar.jsx';
import { Loader, Empty, Tabs } from '../components/ui.jsx';
import { money, time } from '../utils/format.js';

export default function ActivityPage() {
  const [tab, setTab] = useState('all');
  const { data, loading } = useFetch(tab === 'all' ? '/activity' : `/activity?type=${tab}`);
  const items = data?.activity || [];

  return (
    <>
      <TopBar back title="Recent Activity" />
      <main className="page">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'all', label: 'All' },
            { value: 'payment', label: 'Payments' },
            { value: 'table_available', label: 'Table Available' },
          ]}
        />
        {loading && !data && <Loader />}
        {data && items.length === 0 && <Empty title="No activity yet" text="Payments and cleaned tables appear here." />}
        {items.length > 0 && (
          <section className="card">
            {items.map((a) => (
              <div className="act-row" key={a._id}>
                <span className={`dish-ico ${a.type === 'payment' ? 'ico-green' : 'ico-blue'}`}>
                  {a.type === 'payment' ? <Wallet size={17} /> : <Sparkles size={17} />}
                </span>
                <div className="grow">
                  <b>{a.tableName ? `Table ${a.tableName}` : 'Table'}{a.type === 'payment' ? ` · ${money(a.amount)}` : ''}</b>
                  <p className="sub">{a.message}</p>
                  <p className="when">{time(a.createdAt)}</p>
                </div>
              </div>
            ))}
          </section>
        )}
      </main>
    </>
  );
}
