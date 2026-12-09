import { Link } from 'react-router-dom';
import { Activity, ChevronRight, Users } from 'lucide-react';
import { PageHead } from '../../components/ui.jsx';

// The "More" tab collects the owner screens that are not in the main tab bar.
export default function OwnerMore() {
  return (
    <>
      <PageHead title="More" subtitle="Staff and activity" />
      <div className="more-list">
        <Link to="/owner/staff" className="more-link">
          <Users size={20} />
          <span>Staff accounts</span>
          <ChevronRight size={18} className="muted" />
        </Link>
        <Link to="/owner/activity" className="more-link">
          <Activity size={20} />
          <span>Recent activity</span>
          <ChevronRight size={18} className="muted" />
        </Link>
      </div>
    </>
  );
}
