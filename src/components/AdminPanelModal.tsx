import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  KeyRound,
  LayoutTemplate,
  Loader2,
  Lock,
  LogOut,
  PackageCheck,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  OrderRecord,
  Product,
  ProductOverride,
  SiteOverrides,
  WordPressAdminConfig,
  WordPressPostItem,
  WordPressPublicSummary,
} from '../types.ts';

const REQUIRED_ADMIN_EMAIL = 'Vassundhara2001@gmail.com';

const ORDER_STATUS_OPTIONS = [
  'Confirmed — Preparing Shipment',
  'Paid & Confirmed — Preparing Shipment',
  'Packed & Dispatched',
  'In Transit',
  'Delivered',
  'Cancelled',
];

interface AdminPanelModalProps {
  open: boolean;
  onClose: () => void;
  adminToken: string | null;
  onAdminAuthenticated: (token: string, email: string) => void;
  onAdminSignOut: () => void;
  onStorefrontUpdated: (payload: {
    products: Product[];
    siteOverrides: SiteOverrides;
    wordpress: WordPressPublicSummary;
  }) => void;
}

export default function AdminPanelModal({
  open,
  onClose,
  adminToken,
  onAdminAuthenticated,
  onAdminSignOut,
  onStorefrontUpdated,
}: AdminPanelModalProps) {
  const [statusLoading, setStatusLoading] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [allowedEmail, setAllowedEmail] = useState(REQUIRED_ADMIN_EMAIL);

  // Login / First-run setup form
  const [loginEmail, setLoginEmail] = useState(REQUIRED_ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<
    'wordpress' | 'storefront' | 'orders' | 'security'
  >('wordpress');
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [dashError, setDashError] = useState<string | null>(null);

  // Overview data
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [stats, setStats] = useState({ reviewsCount: 0, customersCount: 0 });
  const [siteForm, setSiteForm] = useState<SiteOverrides>({
    heroKicker: '',
    heroTitle: '',
    announcementText: '',
    footerDescription: '',
    instagramHandle: '',
    productOverrides: {},
  });
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [productDrafts, setProductDrafts] = useState<Record<string, ProductOverride>>({});

  // WordPress form state
  const [wpConfig, setWpConfig] = useState<WordPressAdminConfig>({
    siteUrl: '',
    username: '',
    hasAppPassword: false,
  });
  const [wpSiteUrlInput, setWpSiteUrlInput] = useState('');
  const [wpUsernameInput, setWpUsernameInput] = useState('');
  const [wpAppPasswordInput, setWpAppPasswordInput] = useState('');
  const [wpPosts, setWpPosts] = useState<WordPressPostItem[]>([]);
  const [wpPublishTitle, setWpPublishTitle] = useState('');
  const [wpPublishContent, setWpPublishContent] = useState('');
  const [wpPublishStatus, setWpPublishStatus] = useState<'publish' | 'draft'>('publish');

  const fetchAdminStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/auth/admin/status');
      const data = await res.json();
      if (res.ok) {
        setNeedsSetup(Boolean(data.needsSetup));
        if (data.allowedEmail) {
          setAllowedEmail(data.allowedEmail);
        }
      }
    } catch {
      // Keep default state on transient failure
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const fetchAdminOverview = useCallback(
    async (token: string) => {
      setLoadingOverview(true);
      setDashError(null);
      try {
        const res = await fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.status === 401 || res.status === 403) {
          onAdminSignOut();
          setAuthError(data.error || 'Admin session expired. Please sign in again.');
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || 'Unable to load Admin overview.');
        }

        setSiteForm(data.siteOverrides);
        setLiveProducts(data.products || []);
        const initialDrafts: Record<string, ProductOverride> = {};
        for (const p of (data.products || []) as Product[]) {
          initialDrafts[p.id] = {
            price: p.price,
            compareAtPrice: p.compareAtPrice,
            subtitle: p.subtitle,
            badge: p.badge,
            shortDescription: p.shortDescription,
          };
        }
        setProductDrafts(initialDrafts);
        setOrders(data.orders || []);
        setStats(data.stats || { reviewsCount: 0, customersCount: 0 });
        setWpConfig(data.wordpress || { siteUrl: '', username: '', hasAppPassword: false });
        setWpSiteUrlInput(data.wordpress?.siteUrl || '');
        setWpUsernameInput(data.wordpress?.username || '');
        setWpPosts(data.wordpressPosts || []);
      } catch (err) {
        setDashError(
          err instanceof Error ? err.message : 'Unable to load Admin overview.'
        );
      } finally {
        setLoadingOverview(false);
      }
    },
    [onAdminSignOut]
  );

  useEffect(() => {
    if (!open) return;
    setAuthError(null);
    setBannerMsg(null);
    setDashError(null);
    if (!adminToken) {
      fetchAdminStatus();
    } else {
      fetchAdminOverview(adminToken);
    }
  }, [open, adminToken, fetchAdminStatus, fetchAdminOverview]);

  if (!open) return null;

  const handleAdminAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (loginEmail.trim().toLowerCase() !== allowedEmail.toLowerCase()) {
      setAuthError(
        `Access denied. Only ${REQUIRED_ADMIN_EMAIL} is permitted to sign into this Admin Panel.`
      );
      return;
    }

    if (needsSetup && loginPassword !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/auth/admin/claim' : '/api/auth/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Admin authentication failed.');
      }

      setLoginPassword('');
      setConfirmPassword('');
      setNeedsSetup(false);
      onAdminAuthenticated(data.token, data.admin?.email || REQUIRED_ADMIN_EMAIL);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSaveWordPressConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSaving(true);
    setBannerMsg(null);
    setDashError(null);
    try {
      const res = await fetch('/api/admin/wordpress', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          siteUrl: wpSiteUrlInput,
          username: wpUsernameInput,
          appPassword: wpAppPasswordInput || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to save WordPress settings.');
      }
      setWpConfig(data.wordpress);
      setWpAppPasswordInput('');
      setBannerMsg('WordPress connection saved. Click "Sync from WordPress" to fetch posts.');
    } catch (err) {
      setDashError(
        err instanceof Error ? err.message : 'Failed to save WordPress connection.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSyncWordPress = async () => {
    if (!adminToken) return;
    setSaving(true);
    setBannerMsg(null);
    setDashError(null);
    try {
      const res = await fetch('/api/admin/wordpress/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'WordPress sync failed.');
      }
      setWpConfig(data.wordpress);
      setWpPosts(data.wordpressSummary?.posts || []);
      if (data.storefront) {
        onStorefrontUpdated(data.storefront);
      }
      setBannerMsg(
        `Synced ${data.wordpressSummary?.posts?.length || 0} posts from ${
          data.wordpressSummary?.siteTitle || 'WordPress'
        }.`
      );
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'WordPress sync failed.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishToWordPress = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSaving(true);
    setBannerMsg(null);
    setDashError(null);
    try {
      const res = await fetch('/api/admin/wordpress/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: wpPublishTitle,
          content: wpPublishContent,
          status: wpPublishStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to publish to WordPress.');
      }
      setWpPublishTitle('');
      setWpPublishContent('');
      setBannerMsg(`Published "${data.published?.title}" to WordPress.`);

      // Refresh synced posts right after publishing
      const syncRes = await fetch('/api/admin/wordpress/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (syncRes.ok) {
        const syncData = await syncRes.json();
        setWpConfig(syncData.wordpress);
        setWpPosts(syncData.wordpressSummary?.posts || []);
        if (syncData.storefront) onStorefrontUpdated(syncData.storefront);
      }
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyPostToAnnouncement = async (post: WordPressPostItem) => {
    if (!adminToken) return;
    setSaving(true);
    setBannerMsg(null);
    setDashError(null);
    try {
      const nextAnnouncement = `${post.title}${post.excerpt ? ` — ${post.excerpt.slice(0, 90)}` : ''}`.slice(
        0,
        180
      );
      const res = await fetch('/api/admin/storefront', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ announcementText: nextAnnouncement }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not apply WordPress announcement.');
      }
      setSiteForm(data.storefront.siteOverrides);
      onStorefrontUpdated(data.storefront);
      setBannerMsg('Applied WordPress post directly to the live storefront announcement bar.');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to apply post.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStorefrontChanges = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSaving(true);
    setBannerMsg(null);
    setDashError(null);
    try {
      const res = await fetch('/api/admin/storefront', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          announcementText: siteForm.announcementText,
          heroKicker: siteForm.heroKicker,
          heroTitle: siteForm.heroTitle,
          footerDescription: siteForm.footerDescription,
          instagramHandle: siteForm.instagramHandle,
          productOverrides: productDrafts,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to save storefront changes.');
      }
      setSiteForm(data.storefront.siteOverrides);
      setLiveProducts(data.storefront.products);
      onStorefrontUpdated(data.storefront);
      setBannerMsg('All storefront copy and product prices are now live.');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    if (!adminToken) return;
    setBannerMsg(null);
    setDashError(null);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update order status.');
      }
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? data.order : o))
      );
      setBannerMsg(`Order #${orderId} updated to "${status}".`);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        key="admin-panel-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 md:p-6 overflow-y-auto"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 12 }}
          transition={{ type: 'spring', stiffness: 290, damping: 27 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-5xl rounded-2xl border border-[var(--vh-gold)]/50 bg-[var(--vh-bg)] text-[var(--vh-text)] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--vh-border)] bg-[var(--vh-surface)]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[var(--vh-surface-elevated)] border border-[var(--vh-gold)] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[var(--vh-gold)]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--vh-gold)] font-semibold">
                  WordPress CMS &amp; Store Control
                </p>
                <h3 className="font-display text-2xl font-semibold truncate">
                  Vassu&apos;s Herbal Admin Panel
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {adminToken && (
                <button
                  type="button"
                  onClick={onAdminSignOut}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-xs font-semibold hover:border-red-400 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Lock Panel
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close admin panel"
                className="p-2 rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] hover:opacity-80 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {!adminToken ? (
              <div className="max-w-md mx-auto py-6 space-y-5">
                <div className="rounded-xl border border-[var(--vh-gold)]/45 bg-[var(--vh-surface)] p-4 flex items-start gap-3">
                  <Lock className="w-5 h-5 text-[var(--vh-gold)] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-[var(--vh-text)]">
                      Single-ID Restricted Admin Security
                    </p>
                    <p className="text-[var(--vh-muted)] leading-relaxed">
                      Server verification strictly permits login exclusively from{' '}
                      <strong className="text-[var(--vh-text)]">
                        {REQUIRED_ADMIN_EMAIL}
                      </strong>
                      . All other accounts are automatically blocked.
                    </p>
                  </div>
                </div>

                {statusLoading ? (
                  <div className="flex items-center justify-center py-8 gap-2 text-xs text-[var(--vh-muted)]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying security status...
                  </div>
                ) : (
                  <form onSubmit={handleAdminAuthSubmit} className="space-y-4">
                    <div>
                      <h4 className="font-display text-2xl font-semibold">
                        {needsSetup
                          ? 'First-Time Admin Security Activation'
                          : 'Admin Security Login'}
                      </h4>
                      <p className="text-xs text-[var(--vh-muted)] mt-1">
                        {needsSetup
                          ? `Set the password for ${REQUIRED_ADMIN_EMAIL} to activate your WordPress & Store Admin console.`
                          : `Enter your administrator credentials for ${REQUIRED_ADMIN_EMAIL}.`}
                      </p>
                    </div>

                    <label className="block">
                      <span className="text-xs font-medium">Authorized Admin ID *</span>
                      <input
                        required
                        type="email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        readOnly={needsSetup}
                        placeholder={REQUIRED_ADMIN_EMAIL}
                        className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2.5 text-sm"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium">
                        {needsSetup ? 'Choose Admin Password * (min 8 chars)' : 'Admin Password *'}
                      </span>
                      <input
                        required
                        type="password"
                        minLength={needsSetup ? 8 : 1}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter admin password"
                        className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2.5 text-sm"
                      />
                    </label>

                    {needsSetup && (
                      <label className="block">
                        <span className="text-xs font-medium">Confirm Admin Password *</span>
                        <input
                          required
                          type="password"
                          minLength={8}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter admin password"
                          className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2.5 text-sm"
                        />
                      </label>
                    )}

                    {authError && (
                      <div className="rounded-lg border border-red-400/50 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>{authError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authSubmitting}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                    >
                      {authSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Verifying Identity...
                        </>
                      ) : needsSetup ? (
                        'Activate & Open Admin Panel'
                      ) : (
                        'Unlock Admin Panel'
                      )}
                    </button>
                  </form>
                )}
              </div>
            ) : loadingOverview ? (
              <div className="flex items-center justify-center py-16 gap-2 text-sm text-[var(--vh-muted)]">
                <Loader2 className="w-5 h-5 animate-spin text-[var(--vh-gold)]" />
                Loading WordPress &amp; Storefront controls...
              </div>
            ) : (
              <div className="space-y-6">
                {/* Dashboard Tabs */}
                <div className="flex flex-wrap items-center gap-2 p-1 rounded-xl bg-[var(--vh-surface)] border border-[var(--vh-border)] w-fit">
                  {(
                    [
                      { id: 'wordpress', label: 'WordPress Sync', icon: Globe },
                      {
                        id: 'storefront',
                        label: 'Storefront & Pricing',
                        icon: LayoutTemplate,
                      },
                      {
                        id: 'orders',
                        label: `Orders (${orders.length})`,
                        icon: PackageCheck,
                      },
                      { id: 'security', label: 'Admin Security', icon: KeyRound },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(tab.id);
                          setBannerMsg(null);
                          setDashError(null);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                            : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {bannerMsg && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--vh-gold)]/50 bg-[var(--vh-surface)] px-4 py-3 text-xs font-medium">
                    <CheckCircle2 className="w-4 h-4 text-[var(--vh-gold)] shrink-0" />
                    <span>{bannerMsg}</span>
                  </div>
                )}

                {dashError && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-400/50 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{dashError}</span>
                  </div>
                )}

                {/* TAB 1: WORDPRESS CMS CONNECTION & SYNC */}
                {activeTab === 'wordpress' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-6 space-y-5">
                      <form
                        onSubmit={handleSaveWordPressConfig}
                        className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-5 space-y-4"
                      >
                        <div>
                          <h4 className="font-display text-xl font-semibold">
                            WordPress REST API Connection
                          </h4>
                          <p className="text-xs text-[var(--vh-muted)] mt-1">
                            Connect your WordPress site (`.wordpress.com` or self-hosted
                            WordPress with HTTPS) to pull posts directly into Vassu&apos;s
                            Herbal or publish updates from here.
                          </p>
                        </div>

                        <label className="block">
                          <span className="text-xs font-medium">
                            WordPress Site URL (HTTPS) *
                          </span>
                          <input
                            required
                            type="url"
                            value={wpSiteUrlInput}
                            onChange={(e) => setWpSiteUrlInput(e.target.value)}
                            placeholder="https://vassusherbal.wordpress.com"
                            className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          />
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block">
                            <span className="text-xs font-medium">
                              WP Username (for publishing)
                            </span>
                            <input
                              type="text"
                              value={wpUsernameInput}
                              onChange={(e) => setWpUsernameInput(e.target.value)}
                              placeholder="vasundhara"
                              className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs font-medium">
                              Application Password
                            </span>
                            <input
                              type="password"
                              value={wpAppPasswordInput}
                              onChange={(e) => setWpAppPasswordInput(e.target.value)}
                              placeholder={
                                wpConfig.hasAppPassword
                                  ? 'Saved on server (leave blank to keep)'
                                  : 'xxxx xxxx xxxx xxxx'
                              }
                              className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--vh-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            Save Connection
                          </button>

                          <button
                            type="button"
                            onClick={handleSyncWordPress}
                            disabled={saving || !wpConfig.siteUrl}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--vh-gold)] bg-[var(--vh-surface-elevated)] px-4 py-2.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 text-[var(--vh-gold)] ${
                                saving ? 'animate-spin' : ''
                              }`}
                            />
                            Sync from WordPress
                          </button>
                        </div>

                        {wpConfig.syncStatus && (
                          <p className="text-[11px] text-[var(--vh-muted)]">
                            Status: {wpConfig.syncStatus}
                            {wpConfig.lastSyncedAt
                              ? ` · ${new Date(wpConfig.lastSyncedAt).toLocaleString('en-IN')}`
                              : ''}
                          </p>
                        )}
                      </form>

                      <form
                        onSubmit={handlePublishToWordPress}
                        className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-5 space-y-3.5"
                      >
                        <h4 className="font-display text-xl font-semibold">
                          Publish Update to WordPress
                        </h4>
                        <label className="block">
                          <span className="text-xs font-medium">Post Title *</span>
                          <input
                            required
                            type="text"
                            value={wpPublishTitle}
                            onChange={(e) => setWpPublishTitle(e.target.value)}
                            placeholder="Monsoon Ayurvedic Hair Care Routine"
                            className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-medium">Post Content *</span>
                          <textarea
                            required
                            rows={3}
                            value={wpPublishContent}
                            onChange={(e) => setWpPublishContent(e.target.value)}
                            placeholder="Share seasonal offers, batch launches, or herbal hair tips..."
                            className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          />
                        </label>
                        <div className="flex items-center justify-between gap-3">
                          <select
                            value={wpPublishStatus}
                            onChange={(e) =>
                              setWpPublishStatus(
                                e.target.value === 'draft' ? 'draft' : 'publish'
                              )
                            }
                            className="rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-xs"
                          >
                            <option value="publish">Publish Immediately</option>
                            <option value="draft">Save as Draft</option>
                          </select>

                          <button
                            type="submit"
                            disabled={saving || !wpConfig.hasAppPassword}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--vh-accent)] px-4 py-2 text-xs font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Publish to WordPress
                          </button>
                        </div>
                      </form>
                    </div>

                    <div className="lg:col-span-6 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h4 className="font-display text-xl font-semibold">
                            Synced WordPress Content
                          </h4>
                          <p className="text-xs text-[var(--vh-muted)]">
                            {wpConfig.siteTitle
                              ? `Connected site: ${wpConfig.siteTitle}`
                              : 'Latest posts fetched from your WordPress site display on the storefront.'}
                          </p>
                        </div>
                      </div>

                      {wpPosts.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[var(--vh-border)] p-6 text-center text-xs text-[var(--vh-muted)]">
                          No synced WordPress posts yet. Enter your HTTPS WordPress URL,
                          click Save Connection, and hit Sync from WordPress.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {wpPosts.map((post) => (
                            <div
                              key={post.id}
                              className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-3.5 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold leading-snug">
                                  {post.title}
                                </p>
                                {post.link && (
                                  <a
                                    href={post.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[var(--vh-gold)] hover:opacity-80 shrink-0"
                                    aria-label={`Open ${post.title}`}
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>
                              {post.excerpt && (
                                <p className="text-xs text-[var(--vh-muted)] line-clamp-2">
                                  {post.excerpt}
                                </p>
                              )}
                              <div className="flex items-center justify-between pt-1">
                                <span className="text-[11px] text-[var(--vh-muted)]">
                                  {new Date(post.date).toLocaleDateString('en-IN')}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleApplyPostToAnnouncement(post)}
                                  className="text-xs font-semibold text-[var(--vh-accent)] hover:underline cursor-pointer"
                                >
                                  Use as Storefront Banner
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: STOREFRONT TEXT & PRODUCT PRICING */}
                {activeTab === 'storefront' && (
                  <form onSubmit={handleSaveStorefrontChanges} className="space-y-6">
                    <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-5 space-y-4">
                      <h4 className="font-display text-xl font-semibold">
                        Banner, Hero Headline &amp; Footer Copy
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="block md:col-span-2">
                          <span className="text-xs font-medium">
                            Top Announcement Banner (leave blank to hide)
                          </span>
                          <input
                            type="text"
                            value={siteForm.announcementText}
                            onChange={(e) =>
                              setSiteForm({
                                ...siteForm,
                                announcementText: e.target.value,
                              })
                            }
                            placeholder="e.g., Fresh Small-Batch Herbal Shampoo Restocked · Free Shipping Over ₹799"
                            className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-medium">Hero Kicker</span>
                          <input
                            required
                            type="text"
                            value={siteForm.heroKicker}
                            onChange={(e) =>
                              setSiteForm({ ...siteForm, heroKicker: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-medium">Instagram Handle</span>
                          <input
                            required
                            type="text"
                            value={siteForm.instagramHandle}
                            onChange={(e) =>
                              setSiteForm({
                                ...siteForm,
                                instagramHandle: e.target.value,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          />
                        </label>
                        <label className="block md:col-span-2">
                          <span className="text-xs font-medium">Hero Main Title</span>
                          <input
                            required
                            type="text"
                            value={siteForm.heroTitle}
                            onChange={(e) =>
                              setSiteForm({ ...siteForm, heroTitle: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          />
                        </label>
                        <label className="block md:col-span-2">
                          <span className="text-xs font-medium">
                            Footer Brand Description
                          </span>
                          <textarea
                            rows={3}
                            value={siteForm.footerDescription}
                            onChange={(e) =>
                              setSiteForm({
                                ...siteForm,
                                footerDescription: e.target.value,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-5 space-y-4">
                      <h4 className="font-display text-xl font-semibold">
                        Live Product Pricing &amp; Descriptions
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {liveProducts.map((product) => {
                          const draft = productDrafts[product.id] || {};
                          return (
                            <div
                              key={product.id}
                              className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-4 space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-semibold text-sm">{product.name}</p>
                                <span className="text-xs text-[var(--vh-muted)]">
                                  {product.volume}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-2.5">
                                <label className="block">
                                  <span className="text-[11px] text-[var(--vh-muted)]">
                                    Price (₹)
                                  </span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={50000}
                                    value={draft.price ?? product.price}
                                    onChange={(e) =>
                                      setProductDrafts((prev) => ({
                                        ...prev,
                                        [product.id]: {
                                          ...prev[product.id],
                                          price: Number(e.target.value),
                                        },
                                      }))
                                    }
                                    className="mt-0.5 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)] px-2.5 py-1.5 text-sm tabular-nums"
                                  />
                                </label>
                                <label className="block">
                                  <span className="text-[11px] text-[var(--vh-muted)]">
                                    Compare MRP (₹)
                                  </span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={50000}
                                    value={
                                      draft.compareAtPrice ??
                                      product.compareAtPrice ??
                                      product.price
                                    }
                                    onChange={(e) =>
                                      setProductDrafts((prev) => ({
                                        ...prev,
                                        [product.id]: {
                                          ...prev[product.id],
                                          compareAtPrice: Number(e.target.value),
                                        },
                                      }))
                                    }
                                    className="mt-0.5 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)] px-2.5 py-1.5 text-sm tabular-nums"
                                  />
                                </label>
                              </div>
                              <label className="block">
                                <span className="text-[11px] text-[var(--vh-muted)]">
                                  Badge Label
                                </span>
                                <input
                                  type="text"
                                  value={draft.badge ?? product.badge}
                                  onChange={(e) =>
                                    setProductDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: {
                                        ...prev[product.id],
                                        badge: e.target.value,
                                      },
                                    }))
                                  }
                                  className="mt-0.5 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)] px-2.5 py-1.5 text-xs"
                                />
                              </label>
                              <label className="block">
                                <span className="text-[11px] text-[var(--vh-muted)]">
                                  Short Description
                                </span>
                                <textarea
                                  rows={2}
                                  value={draft.shortDescription ?? product.shortDescription}
                                  onChange={(e) =>
                                    setProductDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: {
                                        ...prev[product.id],
                                        shortDescription: e.target.value,
                                      },
                                    }))
                                  }
                                  className="mt-0.5 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)] px-2.5 py-1.5 text-xs"
                                />
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-2 rounded-xl bg-[var(--vh-accent)] px-6 py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                      >
                        {saving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        Save &amp; Publish Storefront Changes
                      </button>
                    </div>
                  </form>
                )}

                {/* TAB 3: ORDERS MANAGEMENT */}
                {activeTab === 'orders' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-4">
                        <p className="text-xs text-[var(--vh-muted)]">Total Orders</p>
                        <p className="font-display text-3xl font-semibold mt-1 tabular-nums">
                          {orders.length}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-4">
                        <p className="text-xs text-[var(--vh-muted)]">
                          Registered Customers
                        </p>
                        <p className="font-display text-3xl font-semibold mt-1 tabular-nums">
                          {stats.customersCount}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-4">
                        <p className="text-xs text-[var(--vh-muted)]">Verified Reviews</p>
                        <p className="font-display text-3xl font-semibold mt-1 tabular-nums">
                          {stats.reviewsCount}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {orders.map((order) => (
                        <div
                          key={order.orderId}
                          className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold">
                                #{order.orderId} · {order.customer.fullName}
                              </p>
                              <p className="text-xs text-[var(--vh-muted)]">
                                {order.customer.email} · {order.customer.phone} ·{' '}
                                {order.customer.city}, {order.customer.state}
                              </p>
                            </div>
                            <select
                              value={order.status}
                              onChange={(e) =>
                                handleUpdateOrderStatus(order.orderId, e.target.value)
                              }
                              className="rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)] px-3 py-1.5 text-xs font-medium"
                            >
                              {!ORDER_STATUS_OPTIONS.includes(order.status) && (
                                <option value={order.status}>{order.status}</option>
                              )}
                              {ORDER_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--vh-border)] text-xs">
                            <span className="text-[var(--vh-muted)]">
                              {order.items
                                .map((i) => `${i.name} × ${i.quantity}`)
                                .join(', ')}{' '}
                              · {order.paymentReference}
                            </span>
                            <span className="font-semibold tabular-nums">
                              ₹{order.total}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 4: SECURITY STATUS */}
                {activeTab === 'security' && (
                  <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <ShieldCheck className="w-6 h-6 text-[var(--vh-gold)] shrink-0" />
                      <div>
                        <h4 className="font-display text-2xl font-semibold">
                          Verified Store Admin Session
                        </h4>
                        <p className="text-xs text-[var(--vh-muted)]">
                          Authenticated exclusively as {allowedEmail}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-4 space-y-1.5">
                        <p className="font-semibold">Single-Email Access Lock</p>
                        <p className="text-[var(--vh-muted)] leading-relaxed">
                          Server-side guards block any email other than{' '}
                          <strong>{REQUIRED_ADMIN_EMAIL}</strong> from admin login, first-run
                          activation, WordPress config, or order administration.
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-4 space-y-1.5">
                        <p className="font-semibold">Session &amp; Credential Hygiene</p>
                        <p className="text-[var(--vh-muted)] leading-relaxed">
                          Admin tokens stay strictly in memory (never browser storage) and
                          passwords/WordPress credentials are never returned to client APIs.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
