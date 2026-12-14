import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Lock, Loader2, ShieldCheck, Star } from 'lucide-react';
import { PRODUCTS } from '../data/products.ts';
import type { OrderRecord, ReviewRecord } from '../types.ts';

interface VerifiedReviewsProps {
  recentOrder: OrderRecord | null;
}

export default function VerifiedReviews({ recentOrder }: VerifiedReviewsProps) {
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Verification gate state
  const [verifyEmail, setVerifyEmail] = useState('');
  const [verifyOrderId, setVerifyOrderId] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifiedBuyer, setVerifiedBuyer] = useState<{
    email: string;
    orderId: string;
    customerName: string;
    purchasedProductIds: string[];
  } | null>(null);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);

  // Review form state
  const [productId, setProductId] = useState(PRODUCTS[0].id);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/reviews')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.reviews)) {
          setReviews(data.reviews);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Automatically unlock review composer when user completes an order in this session
  useEffect(() => {
    if (recentOrder) {
      setVerifyEmail(recentOrder.customer.email);
      setVerifyOrderId(recentOrder.orderId);
      setVerifiedBuyer({
        email: recentOrder.customer.email,
        orderId: recentOrder.orderId,
        customerName: recentOrder.customer.fullName,
        purchasedProductIds: recentOrder.items.map((i) => i.productId),
      });
      if (recentOrder.items[0]) {
        setProductId(recentOrder.items[0].productId);
      }
      setVerifyMessage(
        `Verified purchase unlocked for ${recentOrder.customer.fullName} (Order #${recentOrder.orderId}).`
      );
    }
  }, [recentOrder]);

  const handleVerifyPurchase = async (e: FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setVerifyMessage(null);
    try {
      const response = await fetch('/api/reviews/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: verifyEmail,
          orderId: verifyOrderId,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.verified) {
        setVerifiedBuyer(null);
        setVerifyMessage(
          'No completed Vassu’s Herbal order matched that Email and Order ID. Only customers who have purchased can publish a review.'
        );
        return;
      }
      setVerifiedBuyer({
        email: verifyEmail.trim().toLowerCase(),
        orderId: data.orderId,
        customerName: data.customerName,
        purchasedProductIds: data.purchasedProductIds || [],
      });
      if (data.purchasedProductIds?.[0]) {
        setProductId(data.purchasedProductIds[0]);
      }
      setVerifyMessage(`Verified buyer ${data.customerName} unlocked.`);
    } catch {
      setVerifyMessage('Unable to verify order right now.');
    } finally {
      setVerifying(false);
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifiedBuyer) return;
    setSubmitting(true);
    setSubmitFeedback(null);
    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: verifiedBuyer.email,
          orderId: verifiedBuyer.orderId,
          productId,
          rating,
          title,
          comment,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Review submission denied.');
      }
      setReviews((prev) => [data.review, ...prev]);
      setTitle('');
      setComment('');
      setSubmitFeedback('Your verified review has been published.');
    } catch (err) {
      setSubmitFeedback(
        err instanceof Error ? err.message : 'Unable to submit review.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : '5.0';

  return (
    <section
      id="reviews"
      className="py-20 border-t border-[var(--vh-border)]"
    >
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--vh-muted)]">
              Verified Buyer Ledger
            </p>
            <h2 className="font-display text-4xl md:text-5xl font-semibold mt-2">
              Trusted by Customers Who Purchased
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-display text-4xl font-semibold tabular-nums">
              {avgRating}
            </span>
            <div className="text-xs text-[var(--vh-muted)]">
              <div className="flex items-center gap-0.5 text-[var(--vh-gold)]">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="w-3.5 h-3.5 fill-current" />
                ))}
              </div>
              <p className="mt-1 tabular-nums">
                {reviews.length} verified buyer reviews
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Verified Reviews List */}
          <div className="lg:col-span-7 space-y-4">
            {loading ? (
              <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-8 text-sm text-[var(--vh-muted)]">
                Loading verified buyer reviews...
              </div>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--vh-muted)]">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--vh-text)]">
                        {rev.customerName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified Buyer ({rev.orderId})
                      </span>
                    </div>
                    <span className="tabular-nums">
                      {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="flex items-center gap-0.5 text-[var(--vh-gold)]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    <span className="text-xs text-[var(--vh-muted)]">
                      {rev.productName}
                    </span>
                  </div>

                  <h3 className="font-semibold text-base mt-2.5">{rev.title}</h3>
                  <p className="text-sm text-[var(--vh-muted)] mt-1.5 leading-relaxed">
                    {rev.comment}
                  </p>
                </article>
              ))
            )}
          </div>

          {/* Right: Strict Purchase-Gated Review Submission */}
          <div className="lg:col-span-5 rounded-2xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-6">
            <div className="flex items-center gap-2.5 mb-2">
              {verifiedBuyer ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <Lock className="w-5 h-5 text-[var(--vh-gold)] shrink-0" />
              )}
              <h3 className="font-display text-2xl font-semibold">
                Write a Verified Review
              </h3>
            </div>
            <p className="text-xs text-[var(--vh-muted)] leading-relaxed mb-5">
              To ensure authentic feedback, only customers who have placed an order
              at Vassu&apos;s Herbal can submit a review. Complete an order or verify
              your Order ID &amp; email below.
            </p>

            {/* Step 1: Verify Order */}
            {!verifiedBuyer ? (
              <form onSubmit={handleVerifyPurchase} className="space-y-3">
                <label className="block">
                  <span className="text-xs font-medium">Order Email *</span>
                  <input
                    required
                    type="email"
                    value={verifyEmail}
                    onChange={(e) => setVerifyEmail(e.target.value)}
                    placeholder="Email used during checkout"
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium">Order ID *</span>
                  <input
                    required
                    type="text"
                    value={verifyOrderId}
                    onChange={(e) => setVerifyOrderId(e.target.value)}
                    placeholder="e.g., VH-1046"
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm uppercase"
                  />
                </label>
                <button
                  type="submit"
                  disabled={verifying}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 cursor-pointer"
                >
                  {verifying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Checking Order...
                    </>
                  ) : (
                    'Verify Purchase to Review'
                  )}
                </button>
                {verifyMessage && (
                  <p className="text-xs text-[var(--vh-muted)] mt-2">
                    {verifyMessage}
                  </p>
                )}
              </form>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-3.5">
                <div className="rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-xs">
                  Verified as <strong>{verifiedBuyer.customerName}</strong> · Order{' '}
                  <strong>{verifiedBuyer.orderId}</strong>
                </div>

                <label className="block">
                  <span className="text-xs font-medium">Product Purchased</span>
                  <select
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                  >
                    {PRODUCTS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div>
                  <span className="text-xs font-medium block mb-1.5">Rating</span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= rating
                              ? 'text-[var(--vh-gold)] fill-current'
                              : 'text-[var(--vh-muted)]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <span className="text-xs font-medium">Review Headline *</span>
                  <input
                    required
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Soft, manageable hair from week one"
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium">Your Experience *</span>
                  <textarea
                    required
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how Vassu's Herbal worked for your scalp and hair..."
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Publishing Review...
                    </>
                  ) : (
                    'Publish Verified Review'
                  )}
                </button>

                {submitFeedback && (
                  <p className="text-xs text-[var(--vh-muted)]">{submitFeedback}</p>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
