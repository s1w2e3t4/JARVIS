import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import NeuralCore from './NeuralCore';
import './AuthPage.css';

export default function AuthPage({
  onAuthenticated,
  existingAccount = null,
  onLogout
}) {
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const [remember, setRemember] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [assistantName, setAssistantName] = useState('');

  const namingOnly = Boolean(existingAccount);
  const needsName = register || namingOnly;

  async function submit(event) {
    event.preventDefault();

    const data = Object.fromEntries(
      new FormData(event.currentTarget)
    );

    setPending(true);
    setError('');

    try {
      const endpoint = namingOnly
        ? 'assistant-name'
        : register ? 'register' : 'login';

      const payload = namingOnly
        ? { assistant_name: assistantName.trim() }
        : {
            ...data,
            remember_me: remember,
            ...(register
              ? { assistant_name: assistantName.trim() }
              : {})
          };

      const response = await fetch(
        `/api/account/${endpoint}`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Jarvis-Account': '1'
          },
          body: JSON.stringify(payload)
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.detail === 'string'
            ? result.detail
            : 'Please check your details.'
        );
      }

      onAuthenticated(result);

    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'Unable to connect to JARVIS. Please try again.'
          : err.message
      );
    } finally {
      setPending(false);
    }
  }

  async function leaveAccount() {
    setPending(true);
    setError('');

    try {
      await onLogout();
    } catch {
      setError('Unable to sign out. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-shell">

      <section className="auth-brand">

        <div className="auth-logo">
          <img src="/jarvis.svg" alt="" />
          <span>JARVIS</span>
        </div>

        <div className="auth-visual">
          <NeuralCore mode="idle" />
        </div>

        <div className="auth-brand-copy">
          <span className="auth-eyebrow">
            PERSONAL INTELLIGENCE SYSTEM
          </span>

          <h1>Intelligence,<br />made personal.</h1>

          <p>
            A more natural way to interact
            with technology.
          </p>
        </div>

        <footer>© 2026 JARVIS</footer>
      </section>

      <section className="auth-content">
        <div className="auth-form-container">

          <span className="auth-eyebrow">
            YOUR WORKSPACE
          </span>

          <h2>
            {namingOnly
              ? 'Meet your intelligence.'
              : register
                ? 'Create your account.'
                : 'Welcome back.'}
          </h2>

          <p className="auth-subtitle">
            {namingOnly
              ? 'Give your personal AI an identity of its own.'
              : register
                ? 'Create your own personalized AI experience.'
                : 'Sign in to your JARVIS account.'}
          </p>

          <form onSubmit={submit}>

            {!namingOnly && (
              <>
                <label htmlFor="auth-email">
                  Email address
                </label>

                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="username"
                  required
                />

                <label htmlFor="auth-password">
                  Password
                </label>

                <div className="auth-password">
                  <input
                    id="auth-password"
                    name="password"
                    type={visible ? 'text' : 'password'}
                    placeholder="Enter your password"
                    autoComplete={
                      register
                        ? 'new-password'
                        : 'current-password'
                    }
                    minLength={register ? 15 : undefined}
                    maxLength={128}
                    required
                  />

                  <button
                    type="button"
                    aria-label={
                      visible
                        ? 'Hide password'
                        : 'Show password'
                    }
                    onClick={() => setVisible(!visible)}
                  >
                    {visible
                      ? <EyeOff size={18} />
                      : <Eye size={18} />}
                  </button>
                </div>

                {register && (
                  <p className="auth-hint">
                    Use at least 15 characters.
                  </p>
                )}
              </>
            )}

            {needsName && (
              <>
                <label htmlFor="assistant-name">
                  Name your AI assistant
                </label>

                <input
                  id="assistant-name"
                  name="assistant_name"
                  type="text"
                  placeholder="e.g. Nova, Friday, Jarvis"
                  value={assistantName}
                  onChange={e =>
                    setAssistantName(e.target.value)
                  }
                  minLength={2}
                  maxLength={32}
                  autoComplete="off"
                  required
                />

                <p className="auth-hint">
                  Use 2–32 characters.
                  Letters, spaces and hyphens only.
                </p>

                <div style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: 12,
                  margin: '8px 0 16px',
                  border: '1px solid rgba(120,150,190,0.18)',
                  borderRadius: 8,
                  background: 'rgba(100,140,200,0.05)',
                  color: '#9aaac0',
                  fontSize: 12,
                  lineHeight: 1.6
                }}>
                  <Lock
                    size={16}
                    style={{
                      flexShrink: 0,
                      marginTop: 2
                    }}
                  />

                  <span>
                    Choose carefully. Once confirmed,
                    your assistant's name can only
                    be changed through a request
                    approved by the administrator.
                  </span>
                </div>

                {assistantName.trim() && (
                  <div style={{
                    textAlign: 'center',
                    padding: '16px 10px',
                    marginBottom: 16,
                    borderRadius: 10,
                    background: 'rgba(80,130,210,0.05)'
                  }}>
                    <div style={{
                      fontSize: 10,
                      letterSpacing: 2,
                      color: '#8294ae',
                      marginBottom: 10
                    }}>
                      YOUR PERSONAL INTELLIGENCE
                    </div>

                    <div style={{
                      fontSize: 23,
                      letterSpacing: 4,
                      color: '#dce7f8',
                      overflowWrap: 'anywhere'
                    }}>
                      {assistantName.trim().toUpperCase()}
                    </div>

                    <p style={{
                      fontSize: 12,
                      color: '#8294ae',
                      marginTop: 10
                    }}>
                      Hey {assistantName.trim()},
                      how are you?
                    </p>
                  </div>
                )}
              </>
            )}

            {!namingOnly && (
              <label className="auth-remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={e =>
                    setRemember(e.target.checked)
                  }
                />
                Keep me signed in
              </label>
            )}

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <button
              className="auth-submit"
              type="submit"
              disabled={pending}
            >
              {pending
                ? 'Please wait...'
                : namingOnly
                  ? 'Confirm assistant identity'
                  : register
                    ? 'Create account'
                    : 'Sign in'}

              {!pending && <ArrowRight size={18} />}
            </button>

          </form>

          <div className="auth-switch">

            {namingOnly ? (
              <button
                type="button"
                disabled={pending}
                onClick={leaveAccount}
              >
                Sign out
              </button>
            ) : (
              <>
                {register
                  ? 'Already have an account?'
                  : 'New to JARVIS?'}

                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setRegister(!register);
                    setError('');
                    setVisible(false);
                    setAssistantName('');
                  }}
                >
                  {register
                    ? 'Sign in'
                    : 'Create account'}
                </button>
              </>
            )}

          </div>
        </div>
      </section>
    </main>
  );
}
