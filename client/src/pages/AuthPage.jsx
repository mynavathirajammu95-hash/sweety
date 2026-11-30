import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';

/** Login and sign-up share one page; `mode` decides which. */
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setMessage('');
    setSubmitting(true);
    try {
      if (isRegister) await register(form);
      else await login({ email: form.email, password: form.password });
    } catch (err) {
      setErrors(err.fieldErrors || {});
      setMessage(err.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="auth">
      <h1 className="brand">Sweety</h1>
      <p className="muted">Track your blood glucose, up to 4 readings a day.</p>

      <form className="card" onSubmit={handleSubmit} noValidate>
        <h2>{isRegister ? 'Create an account' : 'Log in'}</h2>

        {isRegister && (
          <label>
            Name
            <input value={form.name} onChange={update('name')} autoComplete="name" />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </label>
        )}

        <label>
          Email
          <input type="email" value={form.email} onChange={update('email')} autoComplete="email" />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </label>

        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={update('password')}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
          {errors.password && <span className="field-error">{errors.password}</span>}
        </label>

        {message && !Object.keys(errors).length && (
          <p className="error" role="alert">
            {message}
          </p>
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Please wait…' : isRegister ? 'Sign up' : 'Log in'}
        </button>

        <p className="muted small">
          {isRegister ? (
            <>
              Already have an account? <Link to="/login">Log in</Link>
            </>
          ) : (
            <>
              New here? <Link to="/register">Create an account</Link>
            </>
          )}
        </p>
      </form>
    </main>
  );
}
