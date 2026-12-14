import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Loader2,
  LogOut,
  Package,
  Save,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type { CustomerProfile, OrderRecord } from '../types.ts';

interface CustomerAuthModalProps {
  open: boolean;
  onClose: () => void;
  token: string | null;
  customer: CustomerProfile | null;
  orders: OrderRecord[];
  onAuthenticated: (
    token: string,
    customer: CustomerProfile,
    orders: OrderRecord[]
  ) => void;
  onProfileUpdated: (customer: CustomerProfile, orders: OrderRecord[]) => void;
  onSignOut: () => void;
}

export default function CustomerAuthModal({
  open,
  onClose,
  token,
  customer,
  orders,
  onAuthenticated,
  onProfileUpdated,
  onSignOut,
}: CustomerAuthModalProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [accountTab, setAccountTab] = useState<'orders' | 'profile'>('orders');

  // Login / Register state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  // Editable Profile state
  const [editProfile, setEditProfile] = useState({
    fullName: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
    hairGoal: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (customer) {
      setEditProfile({
        fullName: customer.fullName || '',
        phone: customer.phone || '',
        address: customer.address || '',
        city: customer.city || '',
        state: customer.state || '',
        postalCode: customer.postalCode || '',
        hairGoal: customer.hairGoal || '',
      });
    }
  }, [customer]);

  useEffect(() => {
    if (open) {
      setError(null);
      setFeedback(null);
    }
  }, [open]);

  if (!open) return null;

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSubmitting(true);

    try {
      const endpoint =
        authMode === 'login'
          ? '/api/auth/customer/login'
          : '/api/auth/customer/register';
      const payload =
        authMode === 'login'
          ? { email, password }
          : { fullName, email, phone, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed.');
      }

      setPassword('');
      onAuthenticated(data.token, data.customer, data.orders || []);
      setFeedback(
        authMode === 'login'
          ? `Welcome back, ${data.customer.fullName}.`
          : `Account created for ${data.customer.fullName}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setFeedback(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/customer/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editProfile),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not update your profile.');
      }
      onProfileUpdated(data.customer, data.orders || orders);
      setFeedback('Delivery details saved for faster checkout.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profile update failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        key="customer-auth-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 md:p-6 overflow-y-auto"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-2xl rounded-2xl border border-[var(--vh-border)] bg-[var(--vh-bg)] text-[var(--vh-text)] shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--vh-border)] bg-[var(--vh-surface)]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[var(--vh-surface-elevated)] border border-[var(--vh-gold)] flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-[var(--vh-gold)]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--vh-gold)] font-semibold">
                  Vassu&apos;s Herbal Member Sanctuary
                </p>
                <h3 className="font-display text-2xl font-semibold truncate">
                  {customer ? `Welcome, ${customer.fullName}` : 'Customer Account'}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close customer modal"
              className="p-2 rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] hover:opacity-80 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {!customer || !token ? (
              <div className="space-y-5">
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--vh-surface)] w-fit border border-[var(--vh-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                        : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      authMode === 'register'
                        ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                        : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Create Account
                  </button>
                </div>

                <p className="text-sm text-[var(--vh-muted)] leading-relaxed">
                  {authMode === 'login'
                    ? 'Sign in with your email to view your herbal orders, track delivery status, and prefill your address at checkout.'
                    : 'Create your customer account to track Vassu’s Herbal orders and save your delivery address.'}
                </p>

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  {authMode === 'register' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <label className="block">
                        <span className="text-xs font-medium">Full Name *</span>
                        <input
                          required
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g., Ananya Deshmukh"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">Phone Number *</span>
                        <input
                          required
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98XXXXXXXX"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                    </div>
                  )}

                  <label className="block">
                    <span className="text-xs font-medium">Email Address *</span>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium">
                      Password * {authMode === 'register' && '(min 8 characters)'}
                    </span>
                    <input
                      required
                      type="password"
                      minLength={authMode === 'register' ? 8 : 1}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                    />
                  </label>

                  {error && (
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {authMode === 'login' ? 'Signing In...' : 'Creating Account...'}
                      </>
                    ) : authMode === 'login' ? (
                      'Sign In to Customer Account'
                    ) : (
                      'Create Customer Account'
                    )}
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--vh-border)]">
                  <div>
                    <p className="text-xs text-[var(--vh-muted)]">{customer.email}</p>
                    <p className="text-xs text-[var(--vh-muted)]">{customer.phone}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--vh-surface)] border border-[var(--vh-border)]">
                      <button
                        type="button"
                        onClick={() => setAccountTab('orders')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          accountTab === 'orders'
                            ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                            : 'text-[var(--vh-muted)]'
                        }`}
                      >
                        Orders ({orders.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAccountTab('profile')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          accountTab === 'profile'
                            ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                            : 'text-[var(--vh-muted)]'
                        }`}
                      >
                        Saved Address
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] px-3 py-2 text-xs font-semibold hover:border-red-400 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>

                {feedback && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--vh-gold)]/40 bg-[var(--vh-surface)] px-4 py-2.5 text-xs font-medium">
                    <CheckCircle2 className="w-4 h-4 text-[var(--vh-gold)] shrink-0" />
                    <span>{feedback}</span>
                  </div>
                )}

                {accountTab === 'orders' ? (
                  <div className="space-y-3">
                    {orders.length === 0 ? (
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-6 text-center space-y-2">
                        <Package className="w-7 h-7 mx-auto text-[var(--vh-gold)]" />
                        <p className="font-display text-xl font-semibold">
                          No orders placed under this email yet
                        </p>
                        <p className="text-xs text-[var(--vh-muted)] max-w-sm mx-auto">
                          Any order you place using {customer.email} will automatically
                          appear here for tracking and verified review unlocking.
                        </p>
                      </div>
                    ) : (
                      orders.map((order) => (
                        <div
                          key={order.orderId}
                          className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--vh-border)]">
                            <div>
                              <p className="text-xs uppercase tracking-[0.14em] text-[var(--vh-gold)] font-semibold">
                                Order #{order.orderId}
                              </p>
                              <p className="text-xs text-[var(--vh-muted)]">
                                {new Date(order.createdAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </p>
                            </div>
                            <span className="text-xs font-semibold text-[var(--vh-accent)]">
                              {order.status}
                            </span>
                          </div>
                          <div className="space-y-1 text-xs">
                            {order.items.map((item) => (
                              <div
                                key={`${order.orderId}-${item.productId}`}
                                className="flex justify-between tabular-nums"
                              >
                                <span>
                                  {item.name} × {item.quantity}
                                </span>
                                <span>₹{item.unitPrice * item.quantity}</span>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--vh-border)] text-xs">
                            <span className="text-[var(--vh-muted)]">
                              {order.paymentReference}
                            </span>
                            <span className="font-semibold text-sm tabular-nums">
                              Total ₹{order.total}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <label className="block">
                        <span className="text-xs font-medium">Full Name</span>
                        <input
                          required
                          type="text"
                          value={editProfile.fullName}
                          onChange={(e) =>
                            setEditProfile({ ...editProfile, fullName: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">Phone</span>
                        <input
                          required
                          type="tel"
                          value={editProfile.phone}
                          onChange={(e) =>
                            setEditProfile({ ...editProfile, phone: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="text-xs font-medium">Street Address</span>
                        <input
                          type="text"
                          value={editProfile.address}
                          onChange={(e) =>
                            setEditProfile({ ...editProfile, address: e.target.value })
                          }
                          placeholder="House / Flat No., Street, Landmark"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">City</span>
                        <input
                          type="text"
                          value={editProfile.city}
                          onChange={(e) =>
                            setEditProfile({ ...editProfile, city: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">State</span>
                        <input
                          type="text"
                          value={editProfile.state}
                          onChange={(e) =>
                            setEditProfile({ ...editProfile, state: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">Postal PIN</span>
                        <input
                          type="text"
                          value={editProfile.postalCode}
                          onChange={(e) =>
                            setEditProfile({ ...editProfile, postalCode: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">Hair Goal</span>
                        <input
                          type="text"
                          value={editProfile.hairGoal}
                          onChange={(e) =>
                            setEditProfile({ ...editProfile, hairGoal: e.target.value })
                          }
                          placeholder="Dryness / Shine / Scalp Balance"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                    </div>

                    {error && (
                      <p className="text-xs font-medium text-red-600 dark:text-red-400">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-xl bg-[var(--vh-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      Save Delivery Details
                    </button>
                  </form>
                )}

                <div className="flex items-center gap-2 text-[11px] text-[var(--vh-muted)] pt-2 border-t border-[var(--vh-border)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--vh-gold)] shrink-0" />
                  <span>
                    Signed session kept securely in memory while you browse Vassu&apos;s Herbal.
                  </span>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
