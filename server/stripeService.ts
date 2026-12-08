import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import Stripe from 'stripe';
import {
  PRODUCTS,
  FREE_SHIPPING_THRESHOLD_RON,
  STANDARD_SHIPPING_RON,
  validateCheckoutForm,
  type CheckoutFormInput,
} from '../src/utils/shopLogic.ts';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

interface CartLineInput {
  productId: string;
  sizeCode: string;
  quantity: number;
  name?: string;
  colorName?: string;
}

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  const candidates = [
    path.resolve(MODULE_DIR, '..', 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];

  for (const configPath of candidates) {
    try {
      if (!fs.existsSync(configPath)) continue;
      const raw = fs.readFileSync(configPath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
      if (!parsed.projectId || !parsed.firestoreDatabaseId) continue;
      return {
        projectId: String(parsed.projectId),
        firestoreDatabaseId: String(parsed.firestoreDatabaseId),
      };
    } catch {
      // Try next candidate path
    }
  }
  return null;
}

const FIREBASE_CONFIG = loadFirebaseConfig();

export function getStripeKeys() {
  const secretKey = (
    process.env.STRIPE_SECRET_KEY ||
    process.env.STRIPE_API_KEY ||
    ''
  ).trim();
  const publishableKey = (
    process.env.STRIPE_PUBLISHABLE_KEY ||
    process.env.VITE_STRIPE_PUBLISHABLE_KEY ||
    process.env.STRIPE_PUBLIC_KEY ||
    process.env.VITE_STRIPE_PUBLIC_KEY ||
    ''
  ).trim();
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();

  return {
    secretKey,
    publishableKey,
    webhookSecret,
    hasSecretKey: Boolean(secretKey),
    hasPublishableKey: Boolean(publishableKey),
    configured: Boolean(secretKey && publishableKey),
  };
}

export function createStripeClient(): Stripe | null {
  const { secretKey } = getStripeKeys();
  if (!secretKey) return null;
  return new Stripe(secretKey);
}

/**
 * Fetches authoritative retail price in RON from Firestore if available,
 * falling back to the canonical catalog in shopLogic.ts.
 * Uses only the fixed Google Firestore REST API origin to prevent SSRF.
 */
async function resolveAuthoritativeProductState(
  productId: string
): Promise<{
  priceRon: number;
  isActive: boolean;
  hiddenColorIds: Set<string>;
  sizeStockByCode: Record<string, number> | null;
  colorSizeStock: Record<string, Record<string, number>> | null;
} | null> {
  const catalogItem = PRODUCTS.find((p) => p.id === productId);
  if (!catalogItem) return null;

  if (!FIREBASE_CONFIG) {
    return {
      priceRon: catalogItem.priceRon,
      isActive: true,
      hiddenColorIds: new Set(),
      sizeStockByCode: null,
      colorSizeStock: null,
    };
  }

  try {
    const safeProjectId = encodeURIComponent(FIREBASE_CONFIG.projectId);
    const safeDbId = encodeURIComponent(FIREBASE_CONFIG.firestoreDatabaseId);
    const safeDocId = encodeURIComponent(productId);
    const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${safeProjectId}/databases/${safeDbId}/documents/products/${safeDocId}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(firestoreUrl, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        priceRon: catalogItem.priceRon,
        isActive: true,
        hiddenColorIds: new Set(),
        sizeStockByCode: null,
        colorSizeStock: null,
      };
    }

    type FirestoreSizeArray = {
      arrayValue?: {
        values?: Array<{
          mapValue?: {
            fields?: {
              code?: { stringValue?: string };
              stock?: { integerValue?: string; doubleValue?: number };
            };
          };
        }>;
      };
    };

    const json = (await res.json()) as {
      fields?: {
        priceRon?: { integerValue?: string; doubleValue?: number };
        isActive?: { booleanValue?: boolean };
        hiddenColorIds?: {
          arrayValue?: {
            values?: Array<{ stringValue?: string }>;
          };
        };
        sizes?: FirestoreSizeArray;
        colorSizes?: {
          mapValue?: {
            fields?: Record<string, FirestoreSizeArray>;
          };
        };
      };
    };

    const parseSizesArray = (arr?: FirestoreSizeArray): Record<string, number> | null => {
      const vals = arr?.arrayValue?.values;
      if (!Array.isArray(vals) || vals.length === 0) return null;
      const out: Record<string, number> = {};
      for (const entry of vals) {
        const code = entry?.mapValue?.fields?.code?.stringValue;
        const stockInt = entry?.mapValue?.fields?.stock?.integerValue;
        const stockNum =
          typeof stockInt === 'string'
            ? parseInt(stockInt, 10)
            : entry?.mapValue?.fields?.stock?.doubleValue;
        if (code) {
          out[code] =
            typeof stockNum === 'number' && Number.isFinite(stockNum)
              ? Math.max(0, Math.round(stockNum))
              : 0;
        }
      }
      return out;
    };

    const isActive = json?.fields?.isActive?.booleanValue !== false;
    const hiddenColorIds = new Set<string>();
    const rawHidden = json?.fields?.hiddenColorIds?.arrayValue?.values;
    if (Array.isArray(rawHidden)) {
      for (const v of rawHidden) {
        if (typeof v?.stringValue === 'string') hiddenColorIds.add(v.stringValue);
      }
    }

    const intVal = json?.fields?.priceRon?.integerValue;
    const numVal =
      typeof intVal === 'string'
        ? parseInt(intVal, 10)
        : json?.fields?.priceRon?.doubleValue;

    const priceRon =
      typeof numVal === 'number' && Number.isFinite(numVal) && numVal >= 1 && numVal <= 100000
        ? Math.round(numVal * 100) / 100
        : catalogItem.priceRon;

    const sizeStockByCode = parseSizesArray(json?.fields?.sizes);

    let colorSizeStock: Record<string, Record<string, number>> | null = null;
    const rawColorFields = json?.fields?.colorSizes?.mapValue?.fields;
    if (rawColorFields && typeof rawColorFields === 'object') {
      const entries = Object.entries(rawColorFields);
      if (entries.length > 0) {
        colorSizeStock = {};
        for (const [cid, sizeArr] of entries) {
          const parsed = parseSizesArray(sizeArr);
          if (parsed) {
            colorSizeStock[cid] = parsed;
          }
        }
        if (Object.keys(colorSizeStock).length === 0) {
          colorSizeStock = null;
        }
      }
    }

    return { priceRon, isActive, hiddenColorIds, sizeStockByCode, colorSizeStock };
  } catch {
    return {
      priceRon: catalogItem.priceRon,
      isActive: true,
      hiddenColorIds: new Set(),
      sizeStockByCode: null,
      colorSizeStock: null,
    };
  }
}

async function computeAuthoritativeTotals(itemsRaw: unknown): Promise<{
  valid: boolean;
  error?: string;
  subtotalRon: number;
  shippingRon: number;
  totalRon: number;
  validatedItems: CartLineInput[];
}> {
  if (!Array.isArray(itemsRaw) || itemsRaw.length === 0 || itemsRaw.length > 30) {
    return {
      valid: false,
      error: 'Coșul trebuie să conțină între 1 și 30 de articole valide.',
      subtotalRon: 0,
      shippingRon: 0,
      totalRon: 0,
      validatedItems: [],
    };
  }

  let subtotalRon = 0;
  const validatedItems: CartLineInput[] = [];
  const cumulativeByVariant = new Map<string, number>();
  const productStateCache = new Map<
    string,
    {
      priceRon: number;
      isActive: boolean;
      hiddenColorIds: Set<string>;
      sizeStockByCode: Record<string, number> | null;
      colorSizeStock: Record<string, Record<string, number>> | null;
    } | null
  >();

  for (const rawItem of itemsRaw) {
    if (!rawItem || typeof rawItem !== 'object') {
      return {
        valid: false,
        error: 'Articol invalid în coș.',
        subtotalRon: 0,
        shippingRon: 0,
        totalRon: 0,
        validatedItems: [],
      };
    }

    const record = rawItem as Record<string, unknown>;
    const productId = typeof record.productId === 'string' ? record.productId.trim() : '';
    const sizeCode = typeof record.sizeCode === 'string' ? record.sizeCode.trim() : '';
    const quantity = typeof record.quantity === 'number' ? Math.round(record.quantity) : 0;

    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(productId)) {
      return {
        valid: false,
        error: 'Identificator de produs invalid.',
        subtotalRon: 0,
        shippingRon: 0,
        totalRon: 0,
        validatedItems: [],
      };
    }

    if (!/^[a-zA-Z0-9_-]{1,12}$/.test(sizeCode)) {
      return {
        valid: false,
        error: 'Mărime selectată invalidă.',
        subtotalRon: 0,
        shippingRon: 0,
        totalRon: 0,
        validatedItems: [],
      };
    }

    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 20) {
      return {
        valid: false,
        error: 'Cantitatea per articol trebuie să fie între 1 și 20.',
        subtotalRon: 0,
        shippingRon: 0,
        totalRon: 0,
        validatedItems: [],
      };
    }

    let productState = productStateCache.get(productId);
    if (productState === undefined) {
      productState = await resolveAuthoritativeProductState(productId);
      productStateCache.set(productId, productState);
    }
    if (productState === null) {
      return {
        valid: false,
        error: `Produsul "${productId}" nu există în catalogul PIT YES.`,
        subtotalRon: 0,
        shippingRon: 0,
        totalRon: 0,
        validatedItems: [],
      };
    }

    const catalogItem = PRODUCTS.find((p) => p.id === productId);
    if (!productState.isActive) {
      return {
        valid: false,
        error: `Modelul "${catalogItem?.name || productId}" nu mai este disponibil momentan.`,
        subtotalRon: 0,
        shippingRon: 0,
        totalRon: 0,
        validatedItems: [],
      };
    }

    const rawColorId = typeof record.colorId === 'string' ? record.colorId.trim().slice(0, 64) : '';
    const rawColorName = typeof record.colorName === 'string' ? record.colorName.trim().slice(0, 40) : '';
    const matchedColor =
      catalogItem?.colors.find((c) => rawColorId && c.id === rawColorId) ||
      catalogItem?.colors.find(
        (c) => rawColorName && c.name.trim().toLowerCase() === rawColorName.toLowerCase()
      ) ||
      catalogItem?.colors[0];
    const resolvedColorId = matchedColor?.id || rawColorId || 'default';
    const resolvedColorLabel = matchedColor?.name || rawColorName || '';

    if (productState.hiddenColorIds.has(resolvedColorId)) {
      return {
        valid: false,
        error: `Modelul "${catalogItem?.name || productId}" (${resolvedColorLabel}) nu mai este disponibil momentan.`,
        subtotalRon: 0,
        shippingRon: 0,
        totalRon: 0,
        validatedItems: [],
      };
    }

    const stockTable = productState.colorSizeStock
      ? productState.colorSizeStock[resolvedColorId] || {}
      : productState.sizeStockByCode;

    if (stockTable) {
      const available = stockTable[sizeCode] ?? 0;
      const variantKey = `${productId}::${resolvedColorId}::${sizeCode}`;
      const nextCumulative = (cumulativeByVariant.get(variantKey) ?? 0) + quantity;
      cumulativeByVariant.set(variantKey, nextCumulative);

      const variantLabel = resolvedColorLabel
        ? `${resolvedColorLabel}, mărimea ${sizeCode}`
        : `mărimea ${sizeCode}`;

      if (available <= 0) {
        return {
          valid: false,
          error: `Modelul "${catalogItem?.name || productId}" (${variantLabel}) are stoc epuizat și nu poate fi comandat.`,
          subtotalRon: 0,
          shippingRon: 0,
          totalRon: 0,
          validatedItems: [],
        };
      }
      if (nextCumulative > available) {
        return {
          valid: false,
          error: `Stoc insuficient pentru "${catalogItem?.name || productId}" (${variantLabel}): mai sunt disponibile doar ${available} buc.`,
          subtotalRon: 0,
          shippingRon: 0,
          totalRon: 0,
          validatedItems: [],
        };
      }
    }

    subtotalRon = Math.round((subtotalRon + productState.priceRon * quantity) * 100) / 100;
    validatedItems.push({
      productId,
      sizeCode,
      quantity,
      name: catalogItem?.name || productId,
      colorName: typeof record.colorName === 'string' ? record.colorName.slice(0, 40) : undefined,
    });
  }

  const shippingRon =
    subtotalRon >= FREE_SHIPPING_THRESHOLD_RON ? 0 : STANDARD_SHIPPING_RON;
  const totalRon = Math.round((subtotalRon + shippingRon) * 100) / 100;

  return {
    valid: true,
    subtotalRon,
    shippingRon,
    totalRon,
    validatedItems,
  };
}

export function handleStripeConfig(): ApiResult {
  const { secretKey, publishableKey, configured, hasSecretKey, hasPublishableKey } =
    getStripeKeys();
  const mode = secretKey.startsWith('sk_live_')
    ? 'live'
    : secretKey.startsWith('sk_test_')
    ? 'test'
    : null;

  return {
    status: 200,
    body: {
      configured,
      hasSecretKey,
      hasPublishableKey,
      publishableKey: configured ? publishableKey : null,
      mode,
    },
  };
}

export async function handleCreatePaymentIntent(bodyRaw: unknown): Promise<ApiResult> {
  const { configured } = getStripeKeys();
  const stripe = createStripeClient();
  if (!configured || !stripe) {
    return {
      status: 503,
      body: {
        error:
          'Plata cu cardul Stripe nu este configurată încă pe server. Adaugă STRIPE_SECRET_KEY și STRIPE_PUBLISHABLE_KEY în variabilele de mediu.',
        code: 'STRIPE_NOT_CONFIGURED',
      },
    };
  }

  const body = bodyRaw as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object') {
    return { status: 400, body: { error: 'Date de checkout lipsă.' } };
  }

  const customerRaw = body.customer as Record<string, unknown> | undefined;
  if (!customerRaw || typeof customerRaw !== 'object') {
    return { status: 400, body: { error: 'Datele clientului sunt obligatorii.' } };
  }

  const customerInput: CheckoutFormInput = {
    fullName: typeof customerRaw.fullName === 'string' ? customerRaw.fullName.trim() : '',
    phone: typeof customerRaw.phone === 'string' ? customerRaw.phone.trim() : '',
    email: typeof customerRaw.email === 'string' ? customerRaw.email.trim() : '',
    city: typeof customerRaw.city === 'string' ? customerRaw.city.trim() : '',
    address: typeof customerRaw.address === 'string' ? customerRaw.address.trim() : '',
    paymentMethod: 'card',
    notes: typeof customerRaw.notes === 'string' ? customerRaw.notes.trim().slice(0, 500) : '',
  };

  const formValidation = validateCheckoutForm(customerInput);
  if (!formValidation.valid) {
    return {
      status: 400,
      body: {
        error: 'Te rugăm să verifici datele de livrare completate.',
        fieldErrors: formValidation.errors,
      },
    };
  }

  const pricing = await computeAuthoritativeTotals(body.items);
  if (!pricing.valid || pricing.totalRon <= 0) {
    return { status: 400, body: { error: pricing.error || 'Coș invalid.' } };
  }

  const randomCode = Math.floor(1000 + Math.random() * 9000);
  const requestedOrderId =
    typeof body.orderId === 'string' && /^PY-[0-9]{4,8}$/.test(body.orderId.trim())
      ? body.orderId.trim()
      : `PY-${randomCode}`;

  const itemsSummary = pricing.validatedItems
    .map((i) => `${i.quantity}x ${i.name} (${i.sizeCode})`)
    .join(', ')
    .slice(0, 450);

  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: pricing.totalRon * 100, // Stripe expects smallest currency unit (bani for RON)
      currency: 'ron',
      automatic_payment_methods: { enabled: true },
      receipt_email: customerInput.email,
      description: `PIT YES Fashion · Comandă #${requestedOrderId}`,
      metadata: {
        orderId: requestedOrderId,
        customerName: customerInput.fullName.slice(0, 120),
        customerPhone: customerInput.phone.slice(0, 30),
        city: customerInput.city.slice(0, 100),
        subtotalRon: String(pricing.subtotalRon),
        shippingRon: String(pricing.shippingRon),
        totalRon: String(pricing.totalRon),
        itemsSummary,
      },
    });

    if (!paymentIntent.client_secret) {
      return {
        status: 502,
        body: { error: 'Stripe nu a returnat secretul sesiunii de plată.' },
      };
    }

    return {
      status: 200,
      body: {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        orderId: requestedOrderId,
        subtotalRon: pricing.subtotalRon,
        shippingRon: pricing.shippingRon,
        totalRon: pricing.totalRon,
      },
    };
  } catch (err) {
    console.error('[Stripe create-payment-intent error]', err instanceof Error ? err.message : err);
    return {
      status: 502,
      body: { error: 'Nu am putut iniția plata Stripe. Verifică datele sau încearcă din nou.' },
    };
  }
}

export async function handleVerifyPayment(bodyRaw: unknown): Promise<ApiResult> {
  const stripe = createStripeClient();
  if (!stripe) {
    return { status: 503, body: { error: 'Stripe nu este configurat pe server.' } };
  }

  const body = bodyRaw as Record<string, unknown> | undefined;
  const paymentIntentId =
    typeof body?.paymentIntentId === 'string' ? body.paymentIntentId.trim() : '';

  if (!/^pi_[a-zA-Z0-9_]{6,100}$/.test(paymentIntentId)) {
    return { status: 400, body: { error: 'ID de tranzacție Stripe invalid.' } };
  }

  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    const verified =
      paymentIntent.status === 'succeeded' ||
      paymentIntent.status === 'processing' ||
      paymentIntent.status === 'requires_capture';

    return {
      status: 200,
      body: {
        verified,
        status: paymentIntent.status,
        paymentIntentId: paymentIntent.id,
        orderId: paymentIntent.metadata?.orderId || null,
        amountRon: Math.round(paymentIntent.amount) / 100,
        currency: paymentIntent.currency,
      },
    };
  } catch (err) {
    console.error('[Stripe verify-payment error]', err instanceof Error ? err.message : err);
    return { status: 502, body: { error: 'Verificarea plății Stripe a eșuat.' } };
  }
}

export function handleStripeWebhook(
  rawBody: Buffer | string,
  signature: string | string[] | undefined
): ApiResult {
  const { webhookSecret } = getStripeKeys();
  const stripe = createStripeClient();
  if (!stripe || !webhookSecret) {
    return { status: 503, body: { error: 'Stripe webhook nu este configurat.' } };
  }

  if (typeof signature !== 'string' || !signature.trim()) {
    return { status: 400, body: { error: 'Lipsește semnătura Stripe.' } };
  }

  try {
    const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    return { status: 200, body: { received: true, type: event.type } };
  } catch (err) {
    console.error('[Stripe webhook verification error]', err instanceof Error ? err.message : err);
    return { status: 400, body: { error: 'Semnătură webhook invalidă.' } };
  }
}

export function sendNodeJson(res: ServerResponse, result: ApiResult): void {
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(result.body));
}

export async function readNodeRawBody(
  req: IncomingMessage & { body?: unknown },
  maxBytes: number
): Promise<Buffer> {
  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    return req.body;
  }
  if (typeof req.body === 'string') {
    const buf = Buffer.from(req.body, 'utf-8');
    if (buf.length > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    return buf;
  }

  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(buf);
  }

  return Buffer.concat(chunks);
}

export async function readNodeJsonBody(
  req: IncomingMessage & { body?: unknown },
  maxBytes = 256 * 1024
): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
      return JSON.parse(req.body.toString('utf-8'));
    }
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf-8') > maxBytes) {
        throw new Error('PAYLOAD_TOO_LARGE');
      }
      return JSON.parse(req.body);
    }
    if (typeof req.body === 'object') {
      return req.body;
    }
  }

  const raw = await readNodeRawBody(req, maxBytes);
  if (raw.length === 0) return {};
  return JSON.parse(raw.toString('utf-8'));
}
