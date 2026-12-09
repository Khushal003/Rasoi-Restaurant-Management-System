import { useCallback, useEffect, useMemo, useState } from 'react';
import { Armchair, Banknote, BadgeCheck, CreditCard } from 'lucide-react';
import { api } from '../../services/api.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { formatMoney, clockTime } from '../../services/format.js';
import { PageHead, Loading, ErrorState, EmptyState, Segmented } from '../../components/ui.jsx';

// Recent Activity lists only confirmed payments and tables that became available after cleaning.
export default function Activity() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');

  const load = useCallback(async () => {
    try {
      setItems(await api.recentActivity());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useRealtime(['bills:changed', 'floor:changed'], load);

  const payments = useMemo(() => (items || []).filter((i) => i.kind === 'payment_success'), [items]);
  const available = useMemo(() => (items || []).filter((i) => i.kind === 'table_available'), [items]);
  const shown = tab === 'payments' ? payments : tab === 'available' ? available : items || [];

  return (
    <>
      <PageHead title="Recent activity" subtitle="Confirmed payments and tables back in service" />

      <div className="chip-row chip-row--scroll" style={{ marginBottom: 14 }}>
        <Segmented
          label="Activity type"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: 'All' },
            { value: 'payments', label: 'Payments' },
            { value: 'available', label: 'Table available' },
          ]}
        />
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!items && !error && <Loading />}
      {items && shown.length === 0 && (
        <EmptyState icon={BadgeCheck} title="Nothing yet" text="Confirmed payments and reopened tables will appear here." />
      )}

      {shown.length > 0 && (
        <ul className="activity-list">
          {shown.map((item) =>
            item.kind === 'payment_success' ? (
              <li key={item._id} className="activity activity--green">
                <span className="activity__icon">{item.method === 'upi' ? <CreditCard size={19} /> : <Banknote size={19} />}</span>
                <div className="activity__body">
                  <strong>
                    {item.tableName} · {formatMoney(item.amountPaise)}
                  </strong>
                  <span>{item.method === 'upi' ? 'UPI' : 'Cash'} payment successful</span>
                </div>
                <time>{clockTime(item.at)}</time>
              </li>
            ) : (
              <li key={item._id} className="activity activity--blue">
                <span className="activity__icon">
                  <Armchair size={19} />
                </span>
                <div className="activity__body">
                  <strong>{item.tableName}</strong>
                  <span>Cleaning completed · table available</span>
                </div>
                <time>{clockTime(item.at)}</time>
              </li>
            )
          )}
        </ul>
      )}
    </>
  );
}
