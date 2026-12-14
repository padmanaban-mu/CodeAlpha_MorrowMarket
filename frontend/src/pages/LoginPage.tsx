import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, ShieldCheck, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ApiErrorResponse } from '../types/api';
import { getSafeRedirectPath } from '../utils/safeRedirect';
import { MorrowLogo } from '../components/brand/MorrowLogo';
import { LoadingScreen } from '../components/common/LoadingScreen';

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Editorial Morrow Market sign-in page with safe return-URL redirection.
 */
export function LoginPage() {
  const { login, isAuthenticated, user, authLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawRedirect = searchParams.get('redirect');
  const safeCustomerRedirect = getSafeRedirectPath(rawRedirect, '/');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const emailId = useId();
  const emailErrId = useId();
  const passwordId = useId();
  const passwordErrId = useId();

  useEffect(() => {
    document.title = 'Sign In — Morrow Market';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Checking your session…" />
      </div>
    );
  }

  if (isAuthenticated && user) {
    const defaultTarget = user.role === 'ADMIN' ? '/admin' : '/';
    const target = getSafeRedirectPath(rawRedirect, defaultTarget);
    return <Navigate to={target} replace />;
  }

  const validateEmail = (value: string): string | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return 'Email address is required.';
    if (!EMAIL_REGEX.test(trimmed)) return 'Enter a valid email address.';
    return undefined;
  };

  const validatePassword = (value: string): string | undefined => {
    if (!value) return 'Password is required.';
    return undefined;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors: LoginFieldErrors = {
      email: validateEmail(email),
      password: validatePassword(password),
    };

    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors);
      setFormError(null);
      if (nextErrors.email) {
        emailRef.current?.focus();
      } else if (nextErrors.password) {
        passwordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      const auth = await login({ email: email.trim(), password });
      const fallback = auth.user.role === 'ADMIN' ? '/admin' : '/';
      const destination = getSafeRedirectPath(rawRedirect, fallback);
      navigate(destination, { replace: true });
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err)) {
        const validation = err.response?.data?.validationErrors;
        if (validation) {
          setFieldErrors({
            email: validation.email,
            password: validation.password,
          });
        }
        setFormError(
          err.response?.data?.message || 'Invalid email or password. Please try again.',
        );
      } else {
        setFormError('Unable to sign in right now. Please check your connection and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const registerLink = rawRedirect
    ? `/register?redirect=${encodeURIComponent(safeCustomerRedirect)}`
    : '/register';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left: Editorial Brand Frame */}
        <aside className="lg:col-span-5 rounded-2xl bg-forest text-linen p-8 sm:p-10 flex flex-col justify-between">
          <div className="space-y-6">
            <MorrowLogo variant="full" tone="light" size="md" showTagline />
            <div className="pt-4 border-t border-linen/15 space-y-4">
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-sage">
                Member Access
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-linen leading-tight">
                Welcome back to unhurried living.
              </h2>
              <p className="text-sm text-sand/85 leading-relaxed max-w-[44ch]">
                Sign in to manage your shopping bag across devices, save delivery addresses, and
                follow every order in real time.
              </p>
            </div>
          </div>

          <ul className="mt-8 pt-6 border-t border-linen/15 space-y-3 text-sm text-sand/90">
            <li className="flex items-center gap-3">
              <ShoppingBag className="h-4 w-4 text-terracotta shrink-0" aria-hidden="true" />
              <span>Persistent bag synced with live stock</span>
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="h-4 w-4 text-sage shrink-0" aria-hidden="true" />
              <span>Protected checkout &amp; order history</span>
            </li>
            <li className="flex items-center gap-3">
              <Lock className="h-4 w-4 text-sand/80 shrink-0" aria-hidden="true" />
              <span>Encrypted session authentication</span>
            </li>
          </ul>
        </aside>

        {/* Right: Sign-In Form */}
        <div className="lg:col-span-7">
          <div className="h-full rounded-2xl border border-forest/15 bg-sand/35 p-6 sm:p-10 shadow-editorial flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-6">
              <div>
                <p className="mm-eyebrow">Account</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-forest mt-1.5">
                  Sign in to Morrow Market
                </h1>
                {rawRedirect && safeCustomerRedirect !== '/' && (
                  <p className="mt-2 text-xs sm:text-sm text-forest/75">
                    Sign in to continue back to your selected item.
                  </p>
                )}
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex items-start gap-2.5 text-sm text-forest"
                >
                  <AlertCircle
                    className="h-4 w-4 text-terracotta shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
                <div>
                  <label htmlFor={emailId} className="block mm-eyebrow mb-2">
                    Email address
                  </label>
                  <input
                    ref={emailRef}
                    id={emailId}
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: undefined }));
                      }
                    }}
                    onBlur={() => {
                      if (email.trim()) {
                        setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }));
                      }
                    }}
                    aria-invalid={fieldErrors.email ? 'true' : undefined}
                    aria-describedby={fieldErrors.email ? emailErrId : undefined}
                    placeholder="you@example.com"
                    className="w-full min-h-[48px] rounded-xl border border-forest/20 bg-linen px-4 py-2.5 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
                  />
                  {fieldErrors.email && (
                    <p id={emailErrId} role="alert" className="mt-1.5 text-xs font-medium text-terracotta">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor={passwordId} className="block mm-eyebrow mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      ref={passwordRef}
                      id={passwordId}
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((prev) => ({ ...prev, password: undefined }));
                        }
                      }}
                      aria-invalid={fieldErrors.password ? 'true' : undefined}
                      aria-describedby={fieldErrors.password ? passwordErrId : undefined}
                      placeholder="Enter your password"
                      className="w-full min-h-[48px] rounded-xl border border-forest/20 bg-linen pl-4 pr-12 py-2.5 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-forest/70 hover:bg-sand/60 hover:text-forest"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p
                      id={passwordErrId}
                      role="alert"
                      className="mt-1.5 text-xs font-medium text-terracotta"
                    >
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mm-btn-terracotta w-full py-3.5 text-sm font-semibold"
                >
                  {isSubmitting ? 'Signing in…' : 'Sign in'}
                  {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </button>
              </form>

              <p className="pt-4 border-t border-forest/15 text-sm text-forest/80 text-center">
                New to Morrow Market?{' '}
                <Link
                  to={registerLink}
                  className="font-semibold text-forest underline decoration-terracotta decoration-2 underline-offset-4 hover:text-terracotta"
                >
                  Create an account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
