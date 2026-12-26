import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';

type Mode = 'login' | 'register' | 'setup-admin';

export function LoginPage() {
  const { user, isWorkspaceUser, requiresAdminSetup, loadingSetupStatus, login, register, setupAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from || '/admin';

  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const effectiveMode: Mode = requiresAdminSetup && mode === 'login' ? 'setup-admin' : mode;

  if (user && isWorkspaceUser) {
    return <Navigate to={fromPath.startsWith('/admin') ? fromPath : '/admin'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      if (effectiveMode === 'setup-admin') {
        await setupAdmin({ name: name.trim(), email: email.trim(), password });
        navigate('/admin', { replace: true });
      } else if (effectiveMode === 'register') {
        await register({ name: name.trim(), email: email.trim(), password, phone: phone.trim() });
        navigate('/explore', { replace: true });
      } else {
        const signedIn = await login(email.trim(), password);
        if (signedIn.role !== 'customer') {
          navigate(fromPath.startsWith('/admin') ? fromPath : '/admin', { replace: true });
        } else {
          navigate('/explore', { replace: true });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (user && !isWorkspaceUser) {
    return (
      <div className="mx-auto max-w-md px-5 py-20">
        <div className="border border-[#E5DFD3] bg-white p-8">
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">Signed In</h1>
          <p className="mt-2 text-sm text-[#5F594F]">
            You are signed in as <span className="font-medium text-[#141311]">{user.name}</span> ({user.email}).
          </p>
          <p className="mt-3 text-xs text-[#5F594F]">
            Customer accounts can explore designs and save references. Inventory management requires administrator access.
          </p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => navigate('/explore')}
              className="flex-1 bg-[#141311] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] cursor-pointer"
            >
              Explore Jewellery
            </button>
            <button
              type="button"
              onClick={logout}
              className="border border-[#D8D0C0] px-4 py-2.5 text-xs font-medium text-[#141311] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-5 py-16 sm:py-24">
      <div className="border border-[#E5DFD3] bg-white p-8">
        <div className="text-center">
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">
            {effectiveMode === 'setup-admin'
              ? 'Initial Admin Setup'
              : effectiveMode === 'register'
                ? 'Create Customer Account'
                : 'Sign In to Aurelia'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#5F594F]">
            {effectiveMode === 'setup-admin'
              ? 'No administrator account is configured yet. Create the first administrator login to manage inventory, metal rates, and analytics.'
              : effectiveMode === 'register'
                ? 'Optional customer profile for saving preferred Design IDs.'
                : 'Administrators sign in here to manage inventory, metal rates, and AI insights.'}
          </p>
        </div>

        {/* Mode switch */}
        <div className="mt-6 grid grid-cols-2 border border-[#E5DFD3] bg-[#FAF9F6] p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode(requiresAdminSetup ? 'setup-admin' : 'login');
              setError('');
            }}
            className={`py-2 font-medium transition-colors cursor-pointer ${
              effectiveMode === 'login' || effectiveMode === 'setup-admin'
                ? 'bg-white text-[#141311] shadow-xs'
                : 'text-[#5F594F]'
            }`}
          >
            {requiresAdminSetup ? 'Admin Setup' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 font-medium transition-colors cursor-pointer ${
              effectiveMode === 'register' ? 'bg-white text-[#141311] shadow-xs' : 'text-[#5F594F]'
            }`}
          >
            Customer Register
          </button>
        </div>

        {loadingSetupStatus ? (
          <div className="py-12 text-center text-sm text-[#5F594F]">Checking account status…</div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {(effectiveMode === 'register' || effectiveMode === 'setup-admin') && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#141311]">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Mehta"
                  className="mt-1.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141311] focus:border-[#7E6028] focus:bg-white"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#141311]">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141311] focus:border-[#7E6028] focus:bg-white"
              />
            </div>

            {effectiveMode === 'register' && (
              <div>
                <label htmlFor="auth-phone" className="block text-xs font-medium text-[#141311]">
                  Phone (optional)
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98200 00000"
                  className="mt-1.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141311] focus:border-[#7E6028] focus:bg-white"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#141311]">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={effectiveMode === 'setup-admin' ? 8 : effectiveMode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={effectiveMode === 'setup-admin' ? 'At least 8 characters' : 'Enter password'}
                className="mt-1.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141311] focus:border-[#7E6028] focus:bg-white"
              />
            </div>

            {error && (
              <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-3.5 py-2.5 text-xs text-[#8C3B2B]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#141311] px-4 py-3 text-sm font-medium text-[#FAF9F6] transition-colors hover:bg-[#2A2722] disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? 'Please wait…'
                : effectiveMode === 'setup-admin'
                  ? 'Claim Administrator Account'
                  : effectiveMode === 'register'
                    ? 'Create Account'
                    : 'Sign In'}
            </button>
          </form>
        )}

        {requiresAdminSetup && effectiveMode === 'setup-admin' && (
          <p className="mt-4 text-center text-[11px] leading-relaxed text-[#7E6028]">
            This one-time setup locks automatically once the first administrator account is saved.
          </p>
        )}
      </div>
    </div>
  );
}
