import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import type {
  CustomerOrderInfo,
  PaymentMethod,
  SiteOverrides,
} from './src/types.ts';
import {
  ALLOWED_ADMIN_EMAIL,
  checkAuthRateLimit,
  hashPassword,
  requireAdmin,
  requireCustomer,
  revokeBearerToken,
  signSessionToken,
  verifyPasswordHash,
  verifyTimingSafeText,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  addVerifiedReview,
  claimAdminCredential,
  completePendingRazorpayOrder,
  createOrderRecord,
  findCustomerByEmail,
  getAdminCredential,
  getAdminStats,
  getEffectiveProducts,
  getPendingRazorpayIntent,
  getPublicStorefrontConfig,
  getWordPressAdminConfig,
  getWordPressServerCredentials,
  isRazorpayPaymentProcessed,
  listAllOrdersForAdmin,
  listOrdersByEmail,
  listReviews,
  registerCustomer,
  savePendingRazorpayIntent,
  saveWordPressConfig,
  saveWordPressSyncData,
  toCustomerProfile,
  updateCustomerProfile,
  updateOrderStatusForAdmin,
  updateSiteOverrides,
  verifyBuyerOrder,
} from './server/store.ts';
import {
  publishPostToWordPress,
  syncFromWordPress,
  validateExternalWordPressUrl,
} from './server/wordpress.ts';
import {
  animateImageTo3DVideo,
  generateHighResVisual,
  runBotanicalSearch,
  runHighThinkingConsultation,
} from './server/gemini.ts';

const TEST_RAZORPAY_HMAC_SECRET = crypto.randomBytes(32);

function sanitizeCustomer(customer?: CustomerOrderInfo): CustomerOrderInfo {
  if (
    !customer?.fullName?.trim() ||
    !customer?.email?.trim() ||
    !customer?.phone?.trim() ||
    !customer?.address?.trim() ||
    !customer?.city?.trim() ||
    !customer?.state?.trim() ||
    !customer?.postalCode?.trim()
  ) {
    throw new Error('Please complete all required customer delivery fields.');
  }
  return {
    fullName: customer.fullName.trim(),
    email: customer.email.trim().toLowerCase(),
    phone: customer.phone.trim(),
    address: customer.address.trim(),
    city: customer.city.trim(),
    state: customer.state.trim(),
    postalCode: customer.postalCode.trim(),
    hairGoal: customer.hairGoal?.trim() || '',
  };
}

function buildAuthoritativeLineItems(items?: { productId: string; quantity: number }[]) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Your cart is empty.');
  }
  const activeProducts = getEffectiveProducts();
  const lineItems = items.map((entry) => {
    const product = activeProducts.find((p) => p.id === entry.productId);
    if (!product) {
      throw new Error(`Unknown product: ${entry.productId}`);
    }
    const qty = Math.max(1, Math.min(20, Math.floor(Number(entry.quantity) || 1)));
    return {
      productId: product.id,
      name: product.name,
      quantity: qty,
      unitPrice: product.price,
    };
  });
  const subtotal = lineItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const shipping = subtotal >= 799 ? 0 : 60;
  const total = subtotal + shipping;
  return { lineItems, subtotal, shipping, total };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));

  // Public Storefront CMS & WordPress Feed
  app.get('/api/storefront', (_req, res) => {
    res.json(getPublicStorefrontConfig());
  });

  // --- Admin Security Auth (Strictly Restricted to Vassundhara2001@gmail.com) ---
  app.get('/api/auth/admin/status', (_req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
    const claimed = Boolean(getAdminCredential());
    res.json({
      allowedEmail: ALLOWED_ADMIN_EMAIL,
      envConfigured,
      needsSetup: !envConfigured && !claimed,
    });
  });

  app.post('/api/auth/admin/claim', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(`admin-claim:${ip}`)) {
      return res.status(429).json({ error: 'Too many attempts. Please try again later.' });
    }
    const { email, password } = req.body as { email?: string; password?: string };
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (normalizedEmail !== ALLOWED_ADMIN_EMAIL) {
      return res.status(403).json({
        error: `Admin access is strictly restricted to ${ALLOWED_ADMIN_EMAIL}.`,
      });
    }
    if (process.env.ADMIN_PASSWORD?.trim() || getAdminCredential()) {
      return res.status(409).json({
        error: 'Admin security is already active. Please sign in with your password.',
      });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({
        error: 'Admin password must be at least 8 characters.',
      });
    }
    const { salt, hash } = hashPassword(password);
    const outcome = claimAdminCredential({ email: ALLOWED_ADMIN_EMAIL, salt, hash });
    if (!outcome.ok) {
      return res.status(409).json({ error: outcome.error });
    }
    const session = signSessionToken({
      sub: 'admin-owner',
      email: ALLOWED_ADMIN_EMAIL,
      role: 'admin',
      name: "Vasundhara (Vassu's Herbal Admin)",
    });
    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      admin: { email: ALLOWED_ADMIN_EMAIL, name: "Vasundhara (Vassu's Herbal Admin)" },
    });
  });

  app.post('/api/auth/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(`admin-login:${ip}`)) {
      return res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
    }
    const { email, password } = req.body as { email?: string; password?: string };
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (normalizedEmail !== ALLOWED_ADMIN_EMAIL) {
      return res.status(403).json({
        error: `Access denied. Only ${ALLOWED_ADMIN_EMAIL} is authorized to log into the Admin Panel.`,
      });
    }
    if (!password) {
      return res.status(400).json({ error: 'Please enter the admin password.' });
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    if (envPassword) {
      if (!verifyTimingSafeText(password, envPassword)) {
        return res.status(401).json({ error: 'Invalid admin credentials.' });
      }
    } else {
      const stored = getAdminCredential();
      if (!stored) {
        return res.status(428).json({
          error: 'First-time security setup required. Please activate your admin password first.',
        });
      }
      if (
        stored.email.toLowerCase() !== ALLOWED_ADMIN_EMAIL ||
        !verifyPasswordHash(password, stored.salt, stored.hash)
      ) {
        return res.status(401).json({ error: 'Invalid admin credentials.' });
      }
    }

    const session = signSessionToken({
      sub: 'admin-owner',
      email: ALLOWED_ADMIN_EMAIL,
      role: 'admin',
      name: "Vasundhara (Vassu's Herbal Admin)",
    });
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      admin: { email: ALLOWED_ADMIN_EMAIL, name: "Vasundhara (Vassu's Herbal Admin)" },
    });
  });

  // --- Customer Auth & Account Routes ---
  app.post('/api/auth/customer/register', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(`cust-reg:${ip}`)) {
      return res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
    }
    const { fullName, email, phone, password } = req.body as {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
    };

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!fullName?.trim() || !cleanEmail || !cleanEmail.includes('@') || !phone?.trim()) {
      return res.status(400).json({
        error: 'Please enter your full name, valid email address, and phone number.',
      });
    }
    if (cleanEmail === ALLOWED_ADMIN_EMAIL) {
      return res.status(403).json({
        error: 'This email is reserved for the Store Admin Panel.',
      });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({
        error: 'Please choose a password with at least 8 characters.',
      });
    }

    const { salt, hash } = hashPassword(password);
    const created = registerCustomer({
      fullName: fullName.trim(),
      email: cleanEmail,
      phone: phone.trim(),
      salt,
      hash,
    });
    if (!created.ok) {
      return res.status(409).json({ error: created.error });
    }

    const session = signSessionToken({
      sub: created.customer.id,
      email: created.customer.email,
      role: 'customer',
      name: created.customer.fullName,
    });

    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      customer: created.customer,
      orders: listOrdersByEmail(created.customer.email),
    });
  });

  app.post('/api/auth/customer/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAuthRateLimit(`cust-login:${ip}`)) {
      return res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
    }
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Please enter both email and password.' });
    }
    const found = findCustomerByEmail(cleanEmail);
    if (!found || !verifyPasswordHash(password, found.salt, found.hash)) {
      return res.status(401).json({ error: 'Invalid customer email or password.' });
    }

    const profile = toCustomerProfile(found);
    const session = signSessionToken({
      sub: profile.id,
      email: profile.email,
      role: 'customer',
      name: profile.fullName,
    });

    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      customer: profile,
      orders: listOrdersByEmail(profile.email),
    });
  });

  app.get('/api/customer/me', requireCustomer, (req: AuthenticatedRequest, res) => {
    const found = findCustomerByEmail(req.auth!.email);
    if (!found) {
      return res.status(404).json({ error: 'Customer account not found.' });
    }
    res.json({
      customer: toCustomerProfile(found),
      orders: listOrdersByEmail(found.email),
    });
  });

  app.patch('/api/customer/me', requireCustomer, (req: AuthenticatedRequest, res) => {
    const updated = updateCustomerProfile(req.auth!.email, req.body || {});
    if (!updated) {
      return res.status(404).json({ error: 'Customer account not found.' });
    }
    res.json({
      customer: updated,
      orders: listOrdersByEmail(updated.email),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    revokeBearerToken(req.headers.authorization);
    res.json({ ok: true });
  });

  // --- Protected Admin Panel & WordPress Integration Routes ---
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const publicConfig = getPublicStorefrontConfig();
    res.json({
      siteOverrides: publicConfig.siteOverrides,
      products: publicConfig.products,
      orders: listAllOrdersForAdmin(),
      stats: getAdminStats(),
      wordpress: getWordPressAdminConfig(),
      wordpressPosts: publicConfig.wordpress.posts,
    });
  });

  app.put('/api/admin/storefront', requireAdmin, (req, res) => {
    const patch = (req.body || {}) as Partial<SiteOverrides>;
    updateSiteOverrides(patch);
    const publicConfig = getPublicStorefrontConfig();
    res.json({
      storefront: publicConfig,
    });
  });

  app.patch('/api/admin/orders/:orderId', requireAdmin, (req, res) => {
    const { orderId } = req.params;
    const { status } = req.body as { status?: string };
    const allowedStatuses = [
      'Confirmed — Preparing Shipment',
      'Paid & Confirmed — Preparing Shipment',
      'Packed & Dispatched',
      'In Transit',
      'Delivered',
      'Cancelled',
    ];
    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({ error: 'Please select a valid order status.' });
    }
    const updated = updateOrderStatusForAdmin(orderId, status);
    if (!updated) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    res.json({ order: updated });
  });

  app.put('/api/admin/wordpress', requireAdmin, async (req, res) => {
    try {
      const { siteUrl, username, appPassword } = req.body as {
        siteUrl?: string;
        username?: string;
        appPassword?: string;
      };
      if (siteUrl?.trim()) {
        await validateExternalWordPressUrl(siteUrl);
      }
      const config = saveWordPressConfig({
        siteUrl: siteUrl?.trim() || '',
        username,
        appPassword,
      });
      res.json({ wordpress: config });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to save WordPress settings.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/admin/wordpress/sync', requireAdmin, async (_req, res) => {
    try {
      const creds = getWordPressServerCredentials();
      if (!creds.siteUrl) {
        return res.status(400).json({
          error: 'Please enter and save your WordPress Site URL before syncing.',
        });
      }
      const synced = await syncFromWordPress(creds);
      const saved = saveWordPressSyncData(synced);
      res.json({
        wordpress: saved.config,
        wordpressSummary: saved.summary,
        storefront: getPublicStorefrontConfig(),
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'WordPress sync failed.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/admin/wordpress/publish', requireAdmin, async (req, res) => {
    try {
      const creds = getWordPressServerCredentials();
      if (!creds.siteUrl) {
        return res.status(400).json({ error: 'Please configure a WordPress Site URL first.' });
      }
      const { title, content, status } = req.body as {
        title?: string;
        content?: string;
        status?: 'publish' | 'draft';
      };
      if (!title?.trim() || !content?.trim()) {
        return res.status(400).json({ error: 'Please enter both a WordPress post title and content.' });
      }
      const published = await publishPostToWordPress({
        siteUrl: creds.siteUrl,
        username: creds.username,
        appPassword: creds.appPassword,
        title,
        content,
        status,
      });
      res.status(201).json({ published });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to publish update to WordPress.';
      res.status(400).json({ error: message });
    }
  });

  // Orders API — authoritative server pricing & customer order verification (COD / Direct)
  app.post('/api/orders', (req, res) => {
    try {
      const { customer, paymentMethod, paymentReference, items } = req.body as {
        customer?: CustomerOrderInfo;
        paymentMethod?: PaymentMethod;
        paymentReference?: string;
        items?: { productId: string; quantity: number }[];
      };

      const cleanCustomer = sanitizeCustomer(customer);
      const { lineItems, subtotal, shipping, total } =
        buildAuthoritativeLineItems(items);

      const validPaymentMethods: PaymentMethod[] = [
        'razorpay',
        'upi',
        'card',
        'netbanking',
        'cod',
      ];
      if (!paymentMethod || !validPaymentMethods.includes(paymentMethod)) {
        return res.status(400).json({ error: 'Please select a valid payment method.' });
      }

      const order = createOrderRecord({
        customer: cleanCustomer,
        paymentMethod,
        paymentReference: (paymentReference || paymentMethod.toUpperCase()).trim(),
        paymentMode: paymentMethod === 'cod' ? 'cod' : 'test',
        items: lineItems,
        subtotal,
        shipping,
        total,
      });

      res.status(201).json({ order });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Order creation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Razorpay Payment Order Creation (live Razorpay API if keys configured, else server-signed test checkout)
  app.post('/api/payments/razorpay/order', async (req, res) => {
    try {
      const { customer, items } = req.body as {
        customer?: CustomerOrderInfo;
        items?: { productId: string; quantity: number }[];
      };

      const cleanCustomer = sanitizeCustomer(customer);
      const { lineItems, subtotal, shipping, total } =
        buildAuthoritativeLineItems(items);
      const amountPaise = total * 100;

      const keyId = process.env.RAZORPAY_KEY_ID?.trim();
      const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

      if (keyId && keySecret) {
        const authToken = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${authToken}`,
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: `vh_rcpt_${Date.now()}`,
            payment_capture: 1,
            notes: {
              customerName: cleanCustomer.fullName,
              customerEmail: cleanCustomer.email,
            },
          }),
        });

        const rzpPayload = (await rzpRes.json()) as {
          id?: string;
          error?: { description?: string };
        };

        if (!rzpRes.ok || !rzpPayload.id) {
          throw new Error(
            rzpPayload.error?.description ||
              'Unable to initialize live Razorpay order.'
          );
        }

        savePendingRazorpayIntent({
          razorpayOrderId: rzpPayload.id,
          mode: 'live',
          createdAt: new Date().toISOString(),
          customer: cleanCustomer,
          items: lineItems,
          subtotal,
          shipping,
          total,
          amountPaise,
        });

        return res.status(201).json({
          mode: 'live',
          keyId,
          razorpayOrderId: rzpPayload.id,
          amountPaise,
          currency: 'INR',
          subtotal,
          shipping,
          total,
        });
      }

      // Test Checkout Fallback when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are unset
      const testOrderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
      const testAuthToken = crypto
        .createHmac('sha256', TEST_RAZORPAY_HMAC_SECRET)
        .update(testOrderId)
        .digest('hex');

      savePendingRazorpayIntent({
        razorpayOrderId: testOrderId,
        mode: 'test',
        createdAt: new Date().toISOString(),
        customer: cleanCustomer,
        items: lineItems,
        subtotal,
        shipping,
        total,
        amountPaise,
      });

      return res.status(201).json({
        mode: 'test',
        keyId: 'rzp_test_apothecary',
        razorpayOrderId: testOrderId,
        testAuthToken,
        amountPaise,
        currency: 'INR',
        subtotal,
        shipping,
        total,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to start Razorpay checkout.';
      res.status(400).json({ error: message });
    }
  });

  // Razorpay Payment Signature Verification (HMAC-SHA256 + timing-safe compare + idempotency)
  app.post('/api/payments/razorpay/verify', (req, res) => {
    try {
      const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        testAuthToken,
        channelLabel,
      } = req.body as {
        razorpay_order_id?: string;
        razorpay_payment_id?: string;
        razorpay_signature?: string;
        testAuthToken?: string;
        channelLabel?: string;
      };

      if (!razorpay_order_id?.trim() || !razorpay_payment_id?.trim()) {
        return res
          .status(400)
          .json({ error: 'Missing Razorpay order or payment reference.' });
      }

      if (isRazorpayPaymentProcessed(razorpay_payment_id.trim())) {
        return res
          .status(409)
          .json({ error: 'This payment reference has already been processed.' });
      }

      const pendingIntent = getPendingRazorpayIntent(razorpay_order_id.trim());
      if (!pendingIntent) {
        return res.status(404).json({
          error: 'Pending Razorpay checkout session not found or already completed.',
        });
      }

      if (pendingIntent.mode === 'live') {
        const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
        if (!keySecret || !razorpay_signature?.trim()) {
          return res
            .status(400)
            .json({ error: 'Payment signature could not be verified.' });
        }
        const expectedSig = crypto
          .createHmac('sha256', keySecret)
          .update(`${razorpay_order_id.trim()}|${razorpay_payment_id.trim()}`)
          .digest('hex');

        const providedBuf = Buffer.from(razorpay_signature.trim(), 'utf8');
        const expectedBuf = Buffer.from(expectedSig, 'utf8');
        if (
          providedBuf.length !== expectedBuf.length ||
          !crypto.timingSafeEqual(providedBuf, expectedBuf)
        ) {
          return res.status(400).json({ error: 'Invalid Razorpay signature.' });
        }
      } else {
        const expectedToken = crypto
          .createHmac('sha256', TEST_RAZORPAY_HMAC_SECRET)
          .update(razorpay_order_id.trim())
          .digest('hex');

        const providedBuf = Buffer.from(String(testAuthToken || ''), 'utf8');
        const expectedBuf = Buffer.from(expectedToken, 'utf8');
        if (
          providedBuf.length !== expectedBuf.length ||
          !crypto.timingSafeEqual(providedBuf, expectedBuf)
        ) {
          return res
            .status(400)
            .json({ error: 'Invalid test Razorpay verification token.' });
        }
      }

      const paymentRef = `Razorpay${channelLabel ? ` (${channelLabel})` : ''} · ${razorpay_payment_id.trim()}`;
      const order = completePendingRazorpayOrder({
        razorpayOrderId: razorpay_order_id.trim(),
        razorpayPaymentId: razorpay_payment_id.trim(),
        paymentReference: paymentRef,
        paymentMode: pendingIntent.mode,
      });

      if (!order) {
        return res.status(400).json({ error: 'Unable to finalize Razorpay order.' });
      }

      res.status(201).json({ order });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Payment verification failed.';
      res.status(400).json({ error: message });
    }
  });

  // Reviews API — verified buyers only
  app.get('/api/reviews', (_req, res) => {
    res.json({ reviews: listReviews() });
  });

  app.post('/api/reviews/verify', (req, res) => {
    const { email, orderId } = req.body as { email?: string; orderId?: string };
    if (!email?.trim()) {
      return res.status(400).json({ error: 'Email is required to verify purchase.' });
    }
    const result = verifyBuyerOrder(email, orderId);
    res.json({
      verified: result.verified,
      orderId: result.matchingOrder?.orderId ?? null,
      customerName: result.matchingOrder?.customer.fullName ?? null,
      purchasedProductIds: result.purchasedProductIds,
    });
  });

  app.post('/api/reviews', (req, res) => {
    const { email, orderId, productId, rating, title, comment } = req.body as {
      email?: string;
      orderId?: string;
      productId?: string;
      rating?: number;
      title?: string;
      comment?: string;
    };

    if (!email?.trim() || !orderId?.trim()) {
      return res.status(403).json({
        error:
          'Verified Order ID and Email are required. Only customers who have placed an order may publish a review.',
      });
    }

    if (!title?.trim() || !comment?.trim()) {
      return res.status(400).json({ error: 'Please provide both a headline and review comment.' });
    }

    const activeProducts = getEffectiveProducts();
    const product = activeProducts.find((p) => p.id === productId) ?? activeProducts[0];
    const outcome = addVerifiedReview({
      email,
      orderId,
      productId: product.id,
      productName: product.name,
      rating: Number(rating) || 5,
      title,
      comment,
    });

    if (!outcome.ok) {
      return res.status(403).json({ error: outcome.error });
    }

    res.status(201).json({ review: outcome.review });
  });

  function formatAiError(error: unknown, fallback: string): string {
    const raw = error instanceof Error ? error.message : String(error || fallback);
    if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
      return 'This feature requires a paid-tier API key or higher quota. You can attach a billing-enabled key in Settings > Secrets.';
    }
    if (/PERMISSION_DENIED|API_KEY_INVALID|403|400/i.test(raw)) {
      return 'Please verify or select a valid GEMINI_API_KEY in Settings > Secrets.';
    }
    return raw || fallback;
  }

  // Gemini AI Routes
  app.post('/api/ai/consult', async (req, res) => {
    try {
      const { hairConcerns, scalpType, waterType } = req.body as {
        hairConcerns?: string;
        scalpType?: string;
        waterType?: string;
      };
      if (!hairConcerns?.trim()) {
        return res.status(400).json({ error: 'Please describe your hair or scalp concerns.' });
      }
      const result = await runHighThinkingConsultation({
        hairConcerns: hairConcerns.trim(),
        scalpType: scalpType?.trim() || 'Balanced',
        waterType: waterType?.trim() || 'Municipal / Soft',
      });
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: formatAiError(error, 'Consultation error.') });
    }
  });

  app.post('/api/ai/research', async (req, res) => {
    try {
      const { query } = req.body as { query?: string };
      if (!query?.trim()) {
        return res.status(400).json({ error: 'Please enter a botanical ingredient or hair-care topic.' });
      }
      const result = await runBotanicalSearch(query.trim());
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: formatAiError(error, 'Search grounding error.') });
    }
  });

  app.post('/api/ai/generate-image', async (req, res) => {
    try {
      const { prompt, imageSize, aspectRatio } = req.body as {
        prompt?: string;
        imageSize?: '1K' | '2K' | '4K';
        aspectRatio?: '1:1' | '4:3' | '16:9' | '3:4' | '9:16';
      };
      if (!prompt?.trim()) {
        return res.status(400).json({ error: 'Please describe the visual scene to create.' });
      }
      const allowedSizes = ['1K', '2K', '4K'] as const;
      const size = allowedSizes.includes(imageSize as '1K' | '2K' | '4K')
        ? (imageSize as '1K' | '2K' | '4K')
        : '1K';
      const allowedRatios = ['1:1', '4:3', '16:9', '3:4', '9:16'] as const;
      const ratio = allowedRatios.includes(aspectRatio as '4:3')
        ? (aspectRatio as '1:1' | '4:3' | '16:9' | '3:4' | '9:16')
        : '4:3';

      const result = await generateHighResVisual({
        prompt: prompt.trim(),
        imageSize: size,
        aspectRatio: ratio,
      });
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: formatAiError(error, 'Image generation error.') });
    }
  });

  app.post('/api/ai/animate-video', async (req, res) => {
    try {
      const { imageBase64, mimeType, localAssetPath, prompt, aspectRatio } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        localAssetPath?: string;
        prompt?: string;
        aspectRatio?: '16:9' | '9:16';
      };

      const ratio = aspectRatio === '9:16' ? '9:16' : '16:9';
      const result = await animateImageTo3DVideo({
        imageBase64,
        mimeType,
        localAssetPath,
        prompt: prompt || '',
        aspectRatio: ratio,
      });
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: formatAiError(error, '3D video animation error.') });
    }
  });

  // Cache headers for static media (immutable caching on /assets/aistudio/opt speeds up repeat loads)
  app.use('/assets/aistudio/opt', (_req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Accept-Ranges', 'bytes');
    next();
  });
  app.use('/assets', (_req, res, next) => {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.setHeader('Accept-Ranges', 'bytes');
    next();
  });

  // Vite middleware in development, static serve in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '7d',
        acceptRanges: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vassu's Herbal server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
