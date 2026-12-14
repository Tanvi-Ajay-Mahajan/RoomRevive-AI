import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Hammer } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button, Input, Spinner } from '@/components/ui';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-700 text-white">
            <Hammer className="h-5 w-5" />
          </span>
          <span className="font-display text-xl font-semibold text-charcoal-900">
            RoomRevive AI
          </span>
        </Link>
        <div className="rounded-2xl border border-neutral-100 bg-white p-8 shadow-soft">
          <h1 className="font-display text-2xl font-semibold text-charcoal-900">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
        <div className="mt-6 text-center text-sm text-neutral-500">{footer}</div>
      </div>
    </div>
  );
}

function AuthError({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
      {message}
    </div>
  );
}

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { signIn, session } = useAuth();
  const navigate = useNavigate();

  // After a successful sign-in the session appears here; go to the dashboard.
  useEffect(() => {
    if (session) navigate('/dashboard', { replace: true });
  }, [session, navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error: err } = await signIn(email.trim(), password);
    setLoading(false);
    if (err) setError(err);
  }

  if (session) return <Spinner label="Signing you in..." />;

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue planning your renovation."
      footer={
        <>
          New to RoomRevive?{' '}
          <Link to="/register" className="font-medium text-primary-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthError message={error} />}
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          required
        />
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          placeholder="Your password"
          required
        />
        <Button type="submit" loading={loading} className="w-full">
          Sign In
        </Button>
      </form>
    </AuthShell>
  );
}

export function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { signUp, session } = useAuth();
  const navigate = useNavigate();

  // If sign-up signs the user in immediately, go straight to the dashboard.
  useEffect(() => {
    if (session) navigate('/dashboard', { replace: true });
  }, [session, navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setLoading(true);
    const { error: err } = await signUp(email.trim(), password);
    setLoading(false);
    if (err) setError(err);
    else setSuccess(true);
  }

  if (success) {
    return (
      <AuthShell
        title="Account created"
        subtitle="You can sign in right away."
        footer={
          <Link to="/login" className="font-medium text-primary-700 hover:underline">
            Go to sign in
          </Link>
        }
      >
        <div className="rounded-xl bg-success-50 px-4 py-3 text-sm text-success-700">
          Your account has been created. Please sign in to start your first project.
        </div>
      </AuthShell>
    );
  }

  if (session) return <Spinner label="Setting up your workspace..." />;

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start planning an affordable room makeover today."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthError message={error} />}
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          required
        />
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          placeholder="At least 6 characters"
          required
        />
        <Input
          label="Confirm password"
          type="password"
          value={confirm}
          onChange={setConfirm}
          placeholder="Repeat your password"
          required
        />
        <Button type="submit" loading={loading} className="w-full">
          Create Account
        </Button>
      </form>
    </AuthShell>
  );
}

