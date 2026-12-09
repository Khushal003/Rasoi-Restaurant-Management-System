import { Link } from 'react-router-dom';
import { ChevronRight, ChefHat, ConciergeBell, Store, UtensilsCrossed } from 'lucide-react';

// The public entry point lists only restaurant roles. Platform admin access is intentionally not linked here.
const ROLES = [
  { key: 'owner', title: 'Owner', text: 'Floors, menu, staff and today’s numbers', icon: Store, tone: 'owner' },
  { key: 'waiter', title: 'Waiter', text: 'Seat guests, take orders, serve and bill', icon: ConciergeBell, tone: 'waiter' },
  { key: 'kitchen', title: 'Kitchen Staff', text: 'New orders, dishes preparing and ready', icon: ChefHat, tone: 'kitchen' },
];

export default function Landing() {
  return (
    <div className="landing">
      <section className="landing__hero">
        <div className="landing__brand">
          <span className="brand__mark brand__mark--lg">
            <UtensilsCrossed size={26} />
          </span>
          <div>
            <h1>Rasoi</h1>
            <p>Every table, order and bill, in one flow.</p>
          </div>
        </div>
      </section>

      <section className="landing__panel">
        <h2>Who are you signing in as?</h2>
        <div className="role-grid">
          {ROLES.map(({ key, title, text, icon: Icon, tone }) => (
            <Link key={key} to={`/login/${key}`} className={`role-card role-card--${tone}`}>
              <span className="role-card__icon">
                <Icon size={26} />
              </span>
              <span className="role-card__body">
                <strong>{title}</strong>
                <span>{text}</span>
              </span>
              <ChevronRight size={20} className="role-card__chev" />
            </Link>
          ))}
        </div>
        <p className="landing__foot">New to Rasoi? Ask your restaurant owner to create your account.</p>
      </section>
    </div>
  );
}
