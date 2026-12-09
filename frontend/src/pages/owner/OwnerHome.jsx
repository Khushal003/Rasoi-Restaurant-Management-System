import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Armchair,
  CircleDollarSign,
  ClipboardList,
  MapPin,
  Receipt,
  Sparkles,
  CheckCircle2,
  ChefHat,
} from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useRealtime } from '../../hooks/useRealtime.js';
import { formatMoney } from '../../services/format.js';
import { PageHead, Loading, ErrorState } from '../../components/ui.jsx';

// Operational counts (right now) are kept separate from historical totals (today).
export default function OwnerHome() {
  const { restaurant } = useAuth();
  const [data, setData] = useState(null);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [summary, details] = await Promise.all([api.dashboard(), api.restaurant()]);
      setData(summary);
      setInfo(details);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useRealtime(['floor:changed', 'session:changed', 'bills:changed', 'kitchen:changed'], load);

  const t = data?.tables;
  const totalTables = t ? t.available + t.occupied + t.reserved + t.cleaning : 0;
  const dishesInProgress = data ? data.items.accepted + data.items.preparing : 0;
  const dishesReady = data ? data.items.ready : 0;

  return (
    <>
      <PageHead title={`Hello, ${restaurant.user.name.split(' ')[0]}`} subtitle="Here is what is happening in your restaurant" />

      {error && <ErrorState message={error} onRetry={load} />}
      {!data && !error && <Loading />}

      {data && (
        <>
          <section className="restaurant-card">
            <div className="restaurant-card__thumb">
              <ChefHat size={26} />
            </div>
            <div className="restaurant-card__main">
              <strong>{info?.name || restaurant.user.name}</strong>
              {info?.address ? (
                <span>
                  <MapPin size={14} /> {info.address}
                </span>
              ) : (
                <span>Add your address in restaurant settings</span>
              )}
            </div>
            <span className="pill pill--green">Open</span>
          </section>

          <h2 className="section-title">Overview</h2>
          <div className="stat-grid">
            <Link to="/owner/floor" className="stat stat--green">
              <span className="stat__icon">
                <Armchair size={18} />
              </span>
              <span className="stat__label">Total tables</span>
              <strong>{totalTables}</strong>
              <span className="stat__sub">
                {t.available} available · {t.occupied} occupied · {t.cleaning} cleaning
              </span>
            </Link>

            <div className="stat stat--green">
              <span className="stat__icon">
                <CircleDollarSign size={18} />
              </span>
              <span className="stat__label">Today’s sales</span>
              <strong>{formatMoney(data.salesTodayPaise)}</strong>
              <span className="stat__sub">Paid bills today</span>
            </div>

            <Link to="/kitchen" className="stat stat--orange">
              <span className="stat__icon">
                <ClipboardList size={18} />
              </span>
              <span className="stat__label">Active sessions</span>
              <strong>{data.activeSessions}</strong>
              <span className="stat__sub">
                {dishesInProgress} preparing · {dishesReady} ready
              </span>
            </Link>

            <Link to="/waiter" className="stat stat--orange">
              <span className="stat__icon">
                <Receipt size={18} />
              </span>
              <span className="stat__label">Bills awaiting payment</span>
              <strong>{data.pendingBills}</strong>
              <span className="stat__sub">{formatMoney(data.unpaidAmountPaise)} to collect</span>
            </Link>

            <Link to="/waiter/cleaning" className="stat stat--amber">
              <span className="stat__icon">
                <Sparkles size={18} />
              </span>
              <span className="stat__label">Tables cleaning</span>
              <strong>{t.cleaning}</strong>
              <span className="stat__sub">Waiting to be cleaned</span>
            </Link>

            <div className="stat stat--blue">
              <span className="stat__icon">
                <CheckCircle2 size={18} />
              </span>
              <span className="stat__label">Completed today</span>
              <strong>{data.completedSessionsToday}</strong>
              <span className="stat__sub">Tables closed today</span>
            </div>
          </div>

          <h2 className="section-title">Live overview</h2>
          <div className="card">
            <div className="overview">
              <div className="overview__cell overview__cell--green">
                <span>
                  <i className="dot-legend l-green" style={{ background: 'var(--brand)' }} /> Available
                </span>
                <strong>{t.available}</strong>
              </div>
              <div className="overview__cell overview__cell--orange">
                <span>
                  <i className="dot-legend" style={{ background: 'var(--orange)' }} /> Occupied
                </span>
                <strong>{t.occupied}</strong>
              </div>
              <div className="overview__cell overview__cell--amber">
                <span>
                  <i className="dot-legend" style={{ background: 'var(--amber)' }} /> Cleaning
                </span>
                <strong>{t.cleaning}</strong>
              </div>
            </div>
            <p className="muted small" style={{ marginTop: 10 }}>
              <ClipboardList size={13} style={{ verticalAlign: '-2px' }} /> Dishes: {data.items.submitted} new · {dishesInProgress} in progress · {dishesReady} ready
            </p>
          </div>
        </>
      )}
    </>
  );
}
