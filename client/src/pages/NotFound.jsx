import { Link, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from '../auth.jsx';
import { useTitle } from '../lib/hooks.js';

export default function NotFound() {
  useTitle('Page not found');
  const { user } = useAuth();
  const { pathname } = useLocation();
  return (
    <section className="page narrow">
      <h1>Page not found</h1>
      <p className="lead">
        There is no page at <code>{pathname}</code>.
      </p>
      <p>
        <Link className="button-link" to={user ? homeFor(user.role) : '/'}>
          {user ? 'Go to your home page' : 'See the recruitment campaign'}
        </Link>
      </p>
    </section>
  );
}
