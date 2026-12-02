import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { homeFor, ROLE_LABEL, roleOfPath, useAuth } from '../auth.jsx';
import { useAction, useTitle } from '../lib/hooks.js';
import { focusFirstError, hasErrors, validateSignIn } from '../lib/validate.js';
import { Field, FormMessage } from '../components/Field.jsx';

// C2 — sign in with a demo account; back to the page that asked for it.
export default function SignIn() {
  useTitle('Sign in');
  const { user, signIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const from = location.state?.from;
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [formError, setFormError] = useState('');
  const { busy, run } = useAction();

  const change = (k) => (e) => {
    const next = { ...values, [k]: e.target.value };
    setValues(next);
    if (tried) setErrors(validateSignIn(next));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setFormError('');
    const errs = validateSignIn(values);
    setErrors(errs);
    if (hasErrors(errs)) {
      focusFirstError(errs);
      return;
    }
    await run(async () => {
      try {
        const u = await signIn(values.email.trim(), values.password);
        // back to the page that asked for sign-in, unless it belongs to another role
        // (e.g. the page someone else was on when they signed out)
        const fromRole = from ? roleOfPath(from.pathname) : null;
        const back =
          from && (fromRole === null || fromRole === u.role) && from.pathname !== '/signin'
            ? `${from.pathname}${from.search || ''}`
            : homeFor(u.role);
        navigate(back, { replace: true });
      } catch (err) {
        if (err.status === 400) {
          setErrors(err.details);
          focusFirstError(err.details);
        } else setFormError(err.message);
      }
    });
  };

  if (user && !busy) {
    return (
      <section className="page narrow">
        <h1>Sign in</h1>
        <p className="lead">
          You are signed in as {user.name} ({ROLE_LABEL[user.role]}).
        </p>
        <p>
          <Link className="button-link" to={homeFor(user.role)}>
            Go to your home page
          </Link>
        </p>
      </section>
    );
  }

  return (
    <section className="page narrow">
      <h1>Sign in</h1>
      <p className="lead">
        Accounts are created by the club in advance. Use the e-mail and password you were given.
      </p>
      {location.state?.expired ? (
        <FormMessage kind="info">Your session ended. Sign in again to continue.</FormMessage>
      ) : null}
      {from && !location.state?.expired ? (
        <FormMessage kind="info">Sign in to continue to the page you opened.</FormMessage>
      ) : null}
      <form className="panel form" onSubmit={onSubmit} noValidate>
        <FormMessage>{formError}</FormMessage>
        <Field
          id="signin-email"
          name="email"
          label="E-mail"
          type="email"
          autoComplete="username"
          value={values.email}
          onChange={change('email')}
          error={tried ? errors.email : undefined}
        />
        <Field
          id="signin-password"
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          value={values.password}
          onChange={change('password')}
          error={tried ? errors.password : undefined}
        />
        <div className="actions">
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </div>
      </form>
    </section>
  );
}
