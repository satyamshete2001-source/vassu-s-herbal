import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
  Trash2,
  Truck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../data/products.ts';
import type {
  CartItem,
  CustomerOrderInfo,
  CustomerProfile,
  OrderRecord,
} from '../types.ts';

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  image?: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpayHandlerResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderCompleted: (order: OrderRecord) => void;
  customerProfile?: CustomerProfile | null;
  onOpenCustomerAuth?: () => void;
}

type TestRazorpayChannel = 'UPI / GPay' | 'Card' | 'Netbanking' | 'Wallet';

interface PendingTestSession {
  razorpayOrderId: string;
  testAuthToken: string;
  amountPaise: number;
  total: number;
}

export default function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onOrderCompleted,
  customerProfile,
  onOpenCustomerAuth,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'razorpay_test' | 'receipt'>(
    'cart'
  );
  const [customer, setCustomer] = useState<CustomerOrderInfo>({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
    hairGoal: '',
  });

  const [paymentChoice, setPaymentChoice] = useState<'razorpay' | 'cod'>('razorpay');
  const [pendingTestSession, setPendingTestSession] =
    useState<PendingTestSession | null>(null);
  const [testChannel, setTestChannel] = useState<TestRazorpayChannel>('UPI / GPay');
  const [upiVpa, setUpiVpa] = useState('success@razorpay');
  const [testBank, setTestBank] = useState('HDFC Bank');
  const [testWallet, setTestWallet] = useState('PhonePe Wallet');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!customerProfile) return;
    setCustomer((prev) => ({
      fullName: prev.fullName || customerProfile.fullName || '',
      email: prev.email || customerProfile.email || '',
      phone: prev.phone || customerProfile.phone || '',
      address: prev.address || customerProfile.address || '',
      city: prev.city || customerProfile.city || '',
      state: prev.state || customerProfile.state || '',
      postalCode: prev.postalCode || customerProfile.postalCode || '',
      hairGoal: prev.hairGoal || customerProfile.hairGoal || '',
    }));
  }, [customerProfile]);

  const subtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const shipping = subtotal >= 799 || subtotal === 0 ? 0 : 60;
  const total = subtotal + shipping;

  const verifyRazorpayWithBackend = async (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature?: string;
    testAuthToken?: string;
    channelLabel?: string;
  }) => {
    const verifyRes = await fetch('/api/payments/razorpay/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const verifyData = await verifyRes.json();
    if (!verifyRes.ok) {
      throw new Error(verifyData.error || 'Payment verification failed.');
    }
    setConfirmedOrder(verifyData.order);
    onOrderCompleted(verifyData.order);
    setPendingTestSession(null);
    setStep('receipt');
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const linePayload = items.map((i) => ({
        productId: i.product.id,
        quantity: i.quantity,
      }));

      if (paymentChoice === 'cod') {
        const response = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer,
            paymentMethod: 'cod',
            paymentReference: 'Cash on Delivery',
            items: linePayload,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Could not place order.');
        }
        setConfirmedOrder(data.order);
        onOrderCompleted(data.order);
        setStep('receipt');
        return;
      }

      // Razorpay Order Creation (live or test fallback)
      const orderRes = await fetch('/api/payments/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer, items: linePayload }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || 'Unable to initialize Razorpay.');
      }

      if (orderData.mode === 'live') {
        const scriptLoaded = await loadRazorpayScript();
        if (!scriptLoaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay Checkout script. Please check network.');
        }

        const rzp = new window.Razorpay({
          key: orderData.keyId,
          amount: orderData.amountPaise,
          currency: orderData.currency || 'INR',
          name: "Vassu's Herbal",
          description: '100% Natural Ayurvedic Hair Care',
          image: MEDIA_ASSETS.logo,
          order_id: orderData.razorpayOrderId,
          prefill: {
            name: customer.fullName,
            email: customer.email,
            contact: customer.phone,
          },
          theme: {
            color: '#c9984c',
          },
          handler: async (rzpResponse) => {
            setSubmitting(true);
            setError(null);
            try {
              await verifyRazorpayWithBackend({
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
                channelLabel: 'Online',
              });
            } catch (verifyErr) {
              setError(
                verifyErr instanceof Error
                  ? verifyErr.message
                  : 'Razorpay verification failed.'
              );
            } finally {
              setSubmitting(false);
            }
          },
          modal: {
            ondismiss: () => {
              setSubmitting(false);
            },
          },
        });
        rzp.open();
        return;
      }

      // Built-in Test Checkout Fallback Sheet
      setPendingTestSession({
        razorpayOrderId: orderData.razorpayOrderId,
        testAuthToken: orderData.testAuthToken,
        amountPaise: orderData.amountPaise,
        total: orderData.total,
      });
      setStep('razorpay_test');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmTestPayment = async () => {
    if (!pendingTestSession) return;
    if (testChannel === 'UPI / GPay' && !upiVpa.includes('@')) {
      setError('Enter a valid UPI ID (e.g., success@razorpay).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const generatedPayId = `pay_test_${Date.now().toString(36)}`;
      const channelDetail =
        testChannel === 'UPI / GPay'
          ? `UPI · ${upiVpa}`
          : testChannel === 'Netbanking'
            ? `Netbanking · ${testBank}`
            : testChannel === 'Wallet'
              ? testWallet
              : 'Card •••• 4242';

      await verifyRazorpayWithBackend({
        razorpay_order_id: pendingTestSession.razorpayOrderId,
        razorpay_payment_id: generatedPayId,
        testAuthToken: pendingTestSession.testAuthToken,
        channelLabel: channelDetail,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not authorize Razorpay payment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    if (step === 'receipt') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    setError(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="cart-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/60 flex justify-end"
          onClick={resetAndClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-[var(--vh-bg)] text-[var(--vh-text)] border-l border-[var(--vh-border)] flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--vh-border)] bg-[var(--vh-surface)]">
              <div>
                <h3 className="font-display text-2xl font-semibold">
                  {step === 'cart'
                    ? 'Your Apothecary Bag'
                    : step === 'checkout'
                      ? 'Delivery & Razorpay Setup'
                      : step === 'razorpay_test'
                        ? 'Razorpay Secure Checkout'
                        : 'Order Confirmed'}
                </h3>
                <p className="text-xs text-[var(--vh-muted)]">
                  {step === 'cart'
                    ? `${items.reduce((s, i) => s + i.quantity, 0)} items · Free delivery above ₹799`
                    : step === 'checkout'
                      ? 'Fast Indian checkout via Razorpay or Cash on Delivery'
                      : step === 'razorpay_test'
                        ? `Test Mode · Order ${pendingTestSession?.razorpayOrderId ?? ''}`
                        : 'Verified purchase unlocks customer reviews'}
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Close bag"
                className="p-2 rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {step === 'cart' && (
                <>
                  {items.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-16">
                      <p className="font-display text-2xl font-semibold">
                        Your bag is empty
                      </p>
                      <p className="text-sm text-[var(--vh-muted)] mt-2 max-w-xs">
                        Select any Vassu&apos;s Herbal shampoo, hair oil, or ritual set from
                        the 3D showcase to begin.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {items.map((item) => (
                        <div
                          key={item.product.id}
                          className="flex gap-4 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-3.5"
                        >
                          <img
                            src={item.product.image}
                            alt={item.product.name}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 rounded-lg object-cover shrink-0 border border-[var(--vh-border)]"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-semibold text-sm truncate">
                                  {item.product.name}
                                </h4>
                                <p className="text-xs text-[var(--vh-muted)]">
                                  {item.product.volume}
                                </p>
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove ${item.product.name}`}
                                onClick={() => onRemoveItem(item.product.id)}
                                className="text-[var(--vh-muted)] hover:text-red-500 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="mt-3 flex items-center justify-between">
                              <div className="inline-flex items-center rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)]">
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(item.product.id, -1)}
                                  className="p-1.5 cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-7 text-center text-xs font-semibold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(item.product.id, 1)}
                                  className="p-1.5 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <span className="text-sm font-semibold tabular-nums">
                                ₹{item.product.price * item.quantity}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {step === 'checkout' && (
                <form
                  id="vh-checkout-form"
                  onSubmit={handleCheckoutSubmit}
                  className="space-y-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h4 className="text-xs uppercase tracking-[0.16em] text-[var(--vh-muted)]">
                        1. Customer Delivery Details
                      </h4>
                      {customerProfile ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--vh-accent)]">
                          <User className="w-3.5 h-3.5" />
                          Signed in · {customerProfile.fullName}
                        </span>
                      ) : (
                        onOpenCustomerAuth && (
                          <button
                            type="button"
                            onClick={onOpenCustomerAuth}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vh-gold)] hover:underline cursor-pointer"
                          >
                            <User className="w-3.5 h-3.5" />
                            Sign in to prefill &amp; track order
                          </button>
                        )
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block sm:col-span-2">
                        <span className="text-xs font-medium">Full Name *</span>
                        <input
                          required
                          type="text"
                          value={customer.fullName}
                          onChange={(e) =>
                            setCustomer({ ...customer, fullName: e.target.value })
                          }
                          placeholder="e.g., Priya Kulkarni"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">Email Address *</span>
                        <input
                          required
                          type="email"
                          value={customer.email}
                          onChange={(e) =>
                            setCustomer({ ...customer, email: e.target.value })
                          }
                          placeholder="priya@example.com"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">Phone Number *</span>
                        <input
                          required
                          type="tel"
                          value={customer.phone}
                          onChange={(e) =>
                            setCustomer({ ...customer, phone: e.target.value })
                          }
                          placeholder="+91 98XXXXXXXX"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="text-xs font-medium">Street Address *</span>
                        <input
                          required
                          type="text"
                          value={customer.address}
                          onChange={(e) =>
                            setCustomer({ ...customer, address: e.target.value })
                          }
                          placeholder="House / Flat No., Street, Landmark"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">City *</span>
                        <input
                          required
                          type="text"
                          value={customer.city}
                          onChange={(e) =>
                            setCustomer({ ...customer, city: e.target.value })
                          }
                          placeholder="Pune"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">State *</span>
                        <input
                          required
                          type="text"
                          value={customer.state}
                          onChange={(e) =>
                            setCustomer({ ...customer, state: e.target.value })
                          }
                          placeholder="Maharashtra"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">Postal PIN Code *</span>
                        <input
                          required
                          type="text"
                          value={customer.postalCode}
                          onChange={(e) =>
                            setCustomer({ ...customer, postalCode: e.target.value })
                          }
                          placeholder="411001"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium">
                          Hair Concern (Optional)
                        </span>
                        <input
                          type="text"
                          value={customer.hairGoal}
                          onChange={(e) =>
                            setCustomer({ ...customer, hairGoal: e.target.value })
                          }
                          placeholder="Dryness / Shine"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                      </label>
                    </div>
                  </div>

                  {/* 2. Payment Mode */}
                  <div>
                    <h4 className="text-xs uppercase tracking-[0.16em] text-[var(--vh-muted)] mb-3">
                      2. Select Payment Option
                    </h4>
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentChoice('razorpay')}
                        className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                          paymentChoice === 'razorpay'
                            ? 'border-[var(--vh-accent)] bg-[var(--vh-surface-elevated)] ring-1 ring-[var(--vh-accent)]'
                            : 'border-[var(--vh-border)] bg-[var(--vh-surface)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <ShieldCheck className="w-5 h-5 text-[var(--vh-accent)] shrink-0" />
                            <div>
                              <p className="text-sm font-semibold">
                                Pay Online with Razorpay
                              </p>
                              <p className="text-xs text-[var(--vh-muted)] mt-0.5">
                                UPI (GPay / PhonePe) · Cards · Netbanking · Wallets
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-[var(--vh-accent)] whitespace-nowrap">
                            Instant
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentChoice('cod')}
                        className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                          paymentChoice === 'cod'
                            ? 'border-[var(--vh-accent)] bg-[var(--vh-surface-elevated)] ring-1 ring-[var(--vh-accent)]'
                            : 'border-[var(--vh-border)] bg-[var(--vh-surface)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <Truck className="w-5 h-5 text-[var(--vh-muted)] shrink-0" />
                            <div>
                              <p className="text-sm font-semibold">
                                Cash / UPI on Delivery
                              </p>
                              <p className="text-xs text-[var(--vh-muted)] mt-0.5">
                                Pay ₹{total} at your doorstep ({customer.postalCode || 'PIN'})
                              </p>
                            </div>
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                      {error}
                    </p>
                  )}
                </form>
              )}

              {/* Built-in Interactive Razorpay Test Express Sheet */}
              {step === 'razorpay_test' && pendingTestSession && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[var(--vh-border)]">
                      <div className="flex items-center gap-3">
                        <img
                          src={MEDIA_ASSETS.logo}
                          alt="Vassu's Herbal"
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full bg-white p-0.5 object-contain border border-[var(--vh-gold)] shrink-0"
                        />
                        <div>
                          <p className="text-sm font-semibold">Vassu&apos;s Herbal</p>
                          <p className="text-xs text-[var(--vh-muted)]">
                            Razorpay Trusted Business · Test Checkout
                          </p>
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-xs text-[var(--vh-muted)]">Amount</p>
                        <p className="font-display text-2xl font-semibold">
                          ₹{pendingTestSession.total}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'UPI / GPay', icon: Smartphone },
                          { id: 'Card', icon: CreditCard },
                          { id: 'Netbanking', icon: Landmark },
                          { id: 'Wallet', icon: Wallet },
                        ] as const
                      ).map((channel) => {
                        const Icon = channel.icon;
                        const active = testChannel === channel.id;
                        return (
                          <button
                            key={channel.id}
                            type="button"
                            onClick={() => setTestChannel(channel.id)}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)] border-transparent'
                                : 'border-[var(--vh-border)] bg-[var(--vh-surface)]'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{channel.id}</span>
                          </button>
                        );
                      })}
                    </div>

                    {testChannel === 'UPI / GPay' && (
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-4 space-y-2.5">
                        <p className="text-xs font-medium text-[var(--vh-muted)]">
                          Instant UPI / Google Pay / PhonePe ID
                        </p>
                        <input
                          type="text"
                          value={upiVpa}
                          onChange={(e) => setUpiVpa(e.target.value)}
                          placeholder="yourname@okicici"
                          className="w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                        />
                        <div className="flex flex-wrap gap-2">
                          {['success@razorpay', 'gpay@okaxis', 'phonepe@ybl'].map(
                            (preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setUpiVpa(preset)}
                                className="px-2.5 py-1 rounded-md border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] text-xs cursor-pointer hover:opacity-80"
                              >
                                {preset}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    )}

                    {testChannel === 'Card' && (
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-4 space-y-2 text-xs">
                        <p className="font-medium">Visa / Mastercard / RuPay Test Card</p>
                        <p className="text-[var(--vh-muted)] tabular-nums">
                          Card Ending •••• 4242 · Exp 12/29 · Secure 256-bit Token
                        </p>
                      </div>
                    )}

                    {testChannel === 'Netbanking' && (
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-4">
                        <label className="block">
                          <span className="text-xs font-medium">Choose Bank</span>
                          <select
                            value={testBank}
                            onChange={(e) => setTestBank(e.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          >
                            <option>HDFC Bank</option>
                            <option>State Bank of India</option>
                            <option>ICICI Bank</option>
                            <option>Axis Bank</option>
                            <option>Kotak Mahindra Bank</option>
                          </select>
                        </label>
                      </div>
                    )}

                    {testChannel === 'Wallet' && (
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-4">
                        <label className="block">
                          <span className="text-xs font-medium">Select Wallet</span>
                          <select
                            value={testWallet}
                            onChange={(e) => setTestWallet(e.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          >
                            <option>PhonePe Wallet</option>
                            <option>Amazon Pay</option>
                            <option>Mobikwik</option>
                            <option>Freecharge</option>
                          </select>
                        </label>
                      </div>
                    )}

                    <div className="flex items-center gap-2 text-xs text-[var(--vh-muted)] pt-1">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Secured by Razorpay · Signed server-side verification
                      </span>
                    </div>
                  </div>

                  {error && (
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                      {error}
                    </p>
                  )}
                </div>
              )}

              {step === 'receipt' && confirmedOrder && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-5">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-7 h-7 text-emerald-500 shrink-0" />
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-[var(--vh-muted)]">
                          Order #{confirmedOrder.orderId}
                        </p>
                        <h4 className="font-display text-2xl font-semibold">
                          {confirmedOrder.status}
                        </h4>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-[var(--vh-border)] space-y-2 text-sm">
                      <p>
                        <span className="text-[var(--vh-muted)]">Customer: </span>
                        <span className="font-medium">
                          {confirmedOrder.customer.fullName}
                        </span>
                      </p>
                      <p>
                        <span className="text-[var(--vh-muted)]">Email: </span>
                        <span className="font-medium">
                          {confirmedOrder.customer.email}
                        </span>
                      </p>
                      <p>
                        <span className="text-[var(--vh-muted)]">Delivery: </span>
                        <span>
                          {confirmedOrder.customer.address},{' '}
                          {confirmedOrder.customer.city},{' '}
                          {confirmedOrder.customer.state} -{' '}
                          {confirmedOrder.customer.postalCode}
                        </span>
                      </p>
                      <p>
                        <span className="text-[var(--vh-muted)]">Payment: </span>
                        <span className="font-medium">
                          {confirmedOrder.paymentReference}
                        </span>
                      </p>
                    </div>

                    <div className="mt-4 pt-4 border-t border-[var(--vh-border)] space-y-1.5 text-sm">
                      {confirmedOrder.items.map((item) => (
                        <div
                          key={item.productId}
                          className="flex justify-between tabular-nums"
                        >
                          <span>
                            {item.name} × {item.quantity}
                          </span>
                          <span>₹{item.unitPrice * item.quantity}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-semibold pt-2 border-t border-[var(--vh-border)] tabular-nums">
                        <span>Total Paid / Payable</span>
                        <span>₹{confirmedOrder.total}</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-4 flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-[var(--vh-accent)] shrink-0 mt-0.5" />
                    <p className="text-xs leading-relaxed text-[var(--vh-muted)]">
                      Your verified Order ID <strong>{confirmedOrder.orderId}</strong>{' '}
                      has been unlocked in the Customer Reviews section so you can share
                      your experience once you try your products.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            {step !== 'receipt' && items.length > 0 && (
              <div className="px-6 py-4 border-t border-[var(--vh-border)] bg-[var(--vh-surface)] space-y-3">
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between text-[var(--vh-muted)] tabular-nums">
                    <span>Subtotal</span>
                    <span>₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between text-[var(--vh-muted)] tabular-nums">
                    <span>Shipping</span>
                    <span>{shipping === 0 ? 'Complimentary' : `₹${shipping}`}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-base pt-1.5 border-t border-[var(--vh-border)] tabular-nums">
                    <span>Total</span>
                    <span>₹{total}</span>
                  </div>
                </div>

                {step === 'cart' ? (
                  <button
                    type="button"
                    onClick={() => setStep('checkout')}
                    className="w-full rounded-xl bg-[var(--vh-accent)] py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Proceed to Delivery &amp; Razorpay
                  </button>
                ) : step === 'checkout' ? (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setStep('cart')}
                      className="px-4 py-3 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] text-sm font-medium cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      form="vh-checkout-form"
                      disabled={submitting}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Initializing Razorpay...
                        </>
                      ) : paymentChoice === 'razorpay' ? (
                        `Pay ₹${total} with Razorpay`
                      ) : (
                        `Place COD Order · ₹${total}`
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setStep('checkout');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] text-sm font-medium cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmTestPayment}
                      disabled={submitting}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Verifying Payment...
                        </>
                      ) : (
                        `Authorize ₹${pendingTestSession?.total ?? total}`
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
