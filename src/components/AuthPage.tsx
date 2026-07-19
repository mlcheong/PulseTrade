import { useState } from 'react';
import { LineChart, Mail, Lock, User as UserIcon, ArrowRight, AlertCircle, CheckCircle2, Loader2, Sun, Moon } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="18" height="18">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

export default function AuthPage() {
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    if (mode === 'signin') {
      const { error } = await signIn(email, password);
      setLoading(false);
      if (error) setError(error);
    } else {
      const { error, needsLogin } = await signUp(email, password);
      setLoading(false);
      if (error) setError(error);
      else if (needsLogin) {
        setInfo('Account created. Please sign in with your credentials.');
        setMode('signin');
      }
    }
  };

  const google = async () => {
    setError(null);
    const { error } = await signInWithGoogle();
    if (error) {
      setError(
        error.toLowerCase().includes('not enabled') || error.toLowerCase().includes('provider')
          ? 'Google sign-in is not enabled on this Supabase project. Open Supabase Dashboard → Authentication → Providers → Google and add your Google Client ID and Secret, then try again.'
          : error
      );
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-app px-4 relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: 'linear-gradient(var(--color-primary) 1px, transparent 1px), linear-gradient(90deg, var(--color-primary) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
      }} />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full blur-3xl" style={{ background: 'var(--glow-blue)' }} />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full blur-3xl" style={{ background: 'var(--glow-cyan)' }} />

      {/* Theme toggle */}
      <button
        onClick={toggleTheme}
        className="absolute top-5 right-5 z-10 flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-border-subtle bg-panel/60 backdrop-blur hover:bg-hover transition"
        style={{ color: 'var(--text-secondary)' }}
      >
        {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        {theme === 'dark' ? 'Light' : 'Dark'}
      </button>

      <div className="relative w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl shadow-lg mb-4" style={{ background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))', boxShadow: '0 10px 30px -10px var(--color-primary)' }}>
            <LineChart className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>PulseTrade Pro</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Multi-asset trading & analytics platform</p>
        </div>

        <div className="backdrop-blur-xl border border-border-subtle rounded-2xl p-7 shadow-2xl" style={{ background: 'color-mix(in srgb, var(--color-panel) 80%, transparent)' }}>
          <div className="flex gap-1 p-1 rounded-lg mb-6" style={{ background: 'var(--color-input)' }}>
            <button
              onClick={() => { setMode('signin'); setError(null); setInfo(null); }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition ${mode === 'signin' ? 'text-white' : 'hover:opacity-80'}`}
              style={mode === 'signin' ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' } : { color: 'var(--text-secondary)' }}
            >
              Sign In
            </button>
            <button
              onClick={() => { setMode('signup'); setError(null); setInfo(null); }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition ${mode === 'signup' ? 'text-white' : 'hover:opacity-80'}`}
              style={mode === 'signup' ? { background: 'var(--btn-secondary-bg)', color: 'var(--btn-secondary-text)' } : { color: 'var(--text-secondary)' }}
            >
              Create Account
            </button>
          </div>

          {/* Google OAuth */}
          <button
            onClick={google}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 text-sm font-medium border border-border-base rounded-lg transition hover:bg-hover mb-4"
            style={{ color: 'var(--text-primary)', background: 'var(--color-elevated)' }}
          >
            <GoogleIcon />
            Continue with Google
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px" style={{ background: 'var(--color-border)' }} />
            <span className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>or</span>
            <div className="flex-1 h-px" style={{ background: 'var(--color-border)' }} />
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="text-xs font-medium mb-1.5 block" style={{ color: 'var(--text-secondary)' }}>Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-tertiary)' }} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3 py-2.5 text-sm bg-input border border-border-base rounded-lg focus:outline-none focus:border-primary transition"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium mb-1.5 block" style={{ color: 'var(--text-secondary)' }}>Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-tertiary)' }} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3 py-2.5 text-sm bg-input border border-border-base rounded-lg focus:outline-none focus:border-primary transition"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg text-xs slide-in" style={{ background: 'color-mix(in srgb, var(--color-danger) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--color-danger) 35%, transparent)', color: 'var(--color-danger)' }}>
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg text-xs slide-in" style={{ background: 'color-mix(in srgb, var(--color-success) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--color-success) 35%, transparent)', color: 'var(--color-success)' }}>
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white rounded-lg transition disabled:opacity-60 shadow-lg"
              style={{ background: 'linear-gradient(to right, var(--color-primary), var(--color-secondary))', boxShadow: '0 10px 30px -10px var(--color-primary)' }}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                <>
                  {mode === 'signin' ? 'Sign In' : 'Create Account'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 pt-5" style={{ borderTop: '1px solid var(--color-border)' }}>
            <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              <UserIcon className="w-3.5 h-3.5" />
              <span>
                {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(null); setInfo(null); }}
                  className="font-medium transition hover:opacity-80"
                  style={{ color: 'var(--btn-secondary-text)' }}
                >
                  {mode === 'signin' ? 'Sign up' : 'Sign in'}
                </button>
              </span>
            </div>
          </div>
        </div>

        <p className="text-center text-[11px] mt-6" style={{ color: 'var(--text-tertiary)' }}>
          Secured with JWT session management · Google OAuth supported
        </p>
      </div>
    </div>
  );
}
