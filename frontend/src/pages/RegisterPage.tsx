import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ApiErrorResponse } from '../types/api';
import { getSafeRedirectPath } from '../utils/safeRedirect';
import { MorrowLogo } from '../components/brand/MorrowLogo';
import { LoadingScreen } from '../components/common/LoadingScreen';

interface RegisterFieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;

/**
 * Editorial Morrow Market customer registration page matching backend RegisterRequest validation.
 */
export function RegisterPage() {
  const { register, isAuthenticated, user, authLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawRedirect = searchParams.get('redirect');
  const safeRedirect = getSafeRedirectPath(rawRedirect, '/');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [registeredAwaitingLogin, setRegisteredAwaitingLogin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fullNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  const fullNameId = useId();
  const fullNameErrId = useId();
  const emailId = useId();
  const emailErrId = useId();
  const passwordId = useId();
  const passwordHelpId = useId();
  const passwordErrId = useId();
  const confirmId = useId();
  const confirmErrId = useId();

  useEffect(() => {
    document.title = 'Create Account — Morrow Market';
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
    return <Navigate to={getSafeRedirectPath(rawRedirect, defaultTarget)} replace />;
  }

  const validateFullName = (value: string): string | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return 'Full name is required.';
    if (trimmed.length < 2 || trimmed.length > 120) {
      return 'Full name must be between 2 and 120 characters.';
    }
    return undefined;
  };

  const validateEmail = (value: string): string | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return 'Email address is required.';
    if (!EMAIL_REGEX.test(trimmed)) return 'Must be a valid email address.';
    if (trimmed.length > 255) return 'Email must not exceed 255 characters.';
    return undefined;
  };

  const validatePassword = (value: string): string | undefined => {
    if (!value) return 'Password is required.';
    if (value.length < 8 || value.length > 100) {
      return 'Password must be between 8 and 100 characters.';
    }
    if (!PASSWORD_COMPLEXITY_REGEX.test(value)) {
      return 'Password must include uppercase, lowercase, and a number.';
    }
    return undefined;
  };

  const validateConfirm = (value: string, pwd: string): string | undefined => {
    if (!value) return 'Please confirm your password.';
    if (value !== pwd) return 'Passwords do not match.';
    return undefined;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors: RegisterFieldErrors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      password: validatePassword(password),
      confirmPassword: validateConfirm(confirmPassword, password),
    };

    if (
      nextErrors.fullName ||
      nextErrors.email ||
      nextErrors.password ||
      nextErrors.confirmPassword
    ) {
      setFieldErrors(nextErrors);
      setFormError(null);
      if (nextErrors.fullName) fullNameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      else if (nextErrors.confirmPassword) confirmRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      const authResponse = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });

      if (authResponse.accessToken) {
        navigate(safeRedirect, { replace: true });
      } else {
        setRegisteredAwaitingLogin(true);
      }
    } catch (err) {
      if (axios.isAxiosError<ApiErrorResponse>(err)) {
        const validation = err.response?.data?.validationErrors;
        if (validation) {
          setFieldErrors({
            fullName: validation.fullName,
            email: validation.email,
            password: validation.password,
          });
        }
        setFormError(
          err.response?.data?.message ||
            'Registration could not be completed. Please review your details.',
        );
      } else {
        setFormError('Unable to create your account right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const loginLink = rawRedirect
    ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
    : '/login';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left: Editorial Welcome */}
        <aside className="lg:col-span-5 rounded-2xl bg-forest text-linen p-8 sm:p-10 flex flex-col justify-between">
          <div className="space-y-6">
            <MorrowLogo variant="full" tone="light" size="md" showTagline />
            <div className="pt-4 border-t border-linen/15 space-y-4">
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-sage">
                New Customer
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-linen leading-tight">
                Join the Morrow Market table.
              </h2>
              <p className="text-sm text-sand/85 leading-relaxed max-w-[44ch]">
                Create a personal account to curate your everyday shopping bag, store delivery
                addresses, and review every receipt in Indian Rupees.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-linen/15 flex items-start gap-3 text-sm text-sand/90">
            <Sparkles className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Complimentary pan-India shipping unlocks automatically on every order of ₹999 or more.
            </p>
          </div>
        </aside>

        {/* Right: Registration Form */}
        <div className="lg:col-span-7">
          <div className="h-full rounded-2xl border border-forest/15 bg-sand/35 p-6 sm:p-10 shadow-editorial flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-6">
              <div>
                <p className="mm-eyebrow">Membership</p>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-forest mt-1.5">
                  Create your account
                </h1>
              </div>

              {registeredAwaitingLogin ? (
                <div
                  role="status"
                  className="rounded-xl border border-sage/50 bg-sage/15 p-5 space-y-3 text-sm text-forest"
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-5 w-5 text-forest shrink-0" aria-hidden="true" />
                    <span>Account created successfully</span>
                  </div>
                  <p className="text-forest/80">
                    Your Morrow Market customer account is ready. Please sign in to continue.
                  </p>
                  <Link to={loginLink} className="mm-btn-primary">
                    Proceed to Sign In
                  </Link>
                </div>
              ) : (
                <>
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

                  <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
                    <div>
                      <label htmlFor={fullNameId} className="block mm-eyebrow mb-2">
                        Full name
                      </label>
                      <input
                        ref={fullNameRef}
                        id={fullNameId}
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        required
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (fieldErrors.fullName) {
                            setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                          }
                        }}
                        onBlur={() => {
                          if (fullName.trim()) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              fullName: validateFullName(fullName),
                            }));
                          }
                        }}
                        aria-invalid={fieldErrors.fullName ? 'true' : undefined}
                        aria-describedby={fieldErrors.fullName ? fullNameErrId : undefined}
                        placeholder="Ananya Sharma"
                        className="w-full min-h-[48px] rounded-xl border border-forest/20 bg-linen px-4 py-2.5 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
                      />
                      {fieldErrors.fullName && (
                        <p
                          id={fullNameErrId}
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-terracotta"
                        >
                          {fieldErrors.fullName}
                        </p>
                      )}
                    </div>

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
                        placeholder="ananya@example.com"
                        className="w-full min-h-[48px] rounded-xl border border-forest/20 bg-linen px-4 py-2.5 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
                      />
                      {fieldErrors.email && (
                        <p
                          id={emailErrId}
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-terracotta"
                        >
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
                          autoComplete="new-password"
                          required
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (fieldErrors.password) {
                              setFieldErrors((prev) => ({ ...prev, password: undefined }));
                            }
                          }}
                          onBlur={() => {
                            if (password) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                password: validatePassword(password),
                              }));
                            }
                          }}
                          aria-invalid={fieldErrors.password ? 'true' : undefined}
                          aria-describedby={
                            fieldErrors.password
                              ? `${passwordHelpId} ${passwordErrId}`
                              : passwordHelpId
                          }
                          placeholder="Create a strong password"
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
                      <p id={passwordHelpId} className="mt-1.5 text-xs text-forest/70">
                        Minimum 8 characters with uppercase, lowercase, and at least one number.
                      </p>
                      {fieldErrors.password && (
                        <p
                          id={passwordErrId}
                          role="alert"
                          className="mt-1 text-xs font-medium text-terracotta"
                        >
                          {fieldErrors.password}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor={confirmId} className="block mm-eyebrow mb-2">
                        Confirm password
                      </label>
                      <input
                        ref={confirmRef}
                        id={confirmId}
                        name="confirmPassword"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (fieldErrors.confirmPassword) {
                            setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                          }
                        }}
                        onBlur={() => {
                          if (confirmPassword) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              confirmPassword: validateConfirm(confirmPassword, password),
                            }));
                          }
                        }}
                        aria-invalid={fieldErrors.confirmPassword ? 'true' : undefined}
                        aria-describedby={fieldErrors.confirmPassword ? confirmErrId : undefined}
                        placeholder="Re-enter your password"
                        className="w-full min-h-[48px] rounded-xl border border-forest/20 bg-linen px-4 py-2.5 text-base sm:text-sm text-forest placeholder:text-forest/45 focus:border-forest focus:outline-none"
                      />
                      {fieldErrors.confirmPassword && (
                        <p
                          id={confirmErrId}
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-terracotta"
                        >
                          {fieldErrors.confirmPassword}
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="mm-btn-terracotta w-full py-3.5 text-sm font-semibold mt-2"
                    >
                      {isSubmitting ? 'Creating account…' : 'Create account'}
                      {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </form>
                </>
              )}

              <p className="pt-4 border-t border-forest/15 text-sm text-forest/80 text-center">
                Already have an account?{' '}
                <Link
                  to={loginLink}
                  className="font-semibold text-forest underline decoration-terracotta decoration-2 underline-offset-4 hover:text-terracotta"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
