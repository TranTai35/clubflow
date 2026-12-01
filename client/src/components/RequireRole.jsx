import { Navigate, Outlet, useLocation, Link } from 'react-router-dom';
import { homeFor, ROLE_LABEL, useAuth } from '../auth.jsx';
import { useTitle } from '../lib/hooks.js';

/** Layout route: signed out → sign-in (and back); another role → turned away. */
export default function RequireRole({ role }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/signin" replace state={{ from: location }} />;
  if (user.role !== role) return <WrongRole needed={role} user={user} />;
  return <Outlet />;
}

function WrongRole({ needed, user }) {
  useTitle('Not available for your role');
  return (
    <section className="page narrow">
      <h1>Not available for your role</h1>
      <p className="lead">
        This page is for the {ROLE_LABEL[needed]}. You are signed in as {user.name} (
        {ROLE_LABEL[user.role]}).
      </p>
      <p>
        <Link className="button-link" to={homeFor(user.role)}>
          Go to your home page
        </Link>
      </p>
    </section>
  );
}
