import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification,
  reload,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  getDocFromServer,
  getDocs,
  runTransaction,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  ProductItem,
  SizeOption,
  OrderRecord,
  OrderItemRecord,
  OrderStatus,
  PRODUCTS,
  roundRon,
  ensureProductColorSizes,
  aggregateSizesFromColorSizes,
  resolveColorIdForProduct,
} from './utils/shopLogic';

export const PRIMARY_SUPERADMIN_EMAIL = 'gleczfalvi@gmail.com';
export const SECONDARY_SUPERADMIN_EMAIL = 'miklosalexa96@gmail.com';
export const BUILTIN_SUPERADMIN_EMAILS: readonly string[] = [
  PRIMARY_SUPERADMIN_EMAIL,
  SECONDARY_SUPERADMIN_EMAIL,
];

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export interface ProductInventoryDoc {
  id: string;
  priceRon: number;
  sizes: SizeOption[];
  colorSizes?: Record<string, SizeOption[]>;
  updatedAt: string;
  isActive?: boolean;
  hiddenColorIds?: string[];
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  passwordHash: string;
  createdAt: string;
}

export interface SuperadminRecord {
  id: string;
  email: string;
  fullName: string;
  role: 'superadmin';
  addedAt: string;
}

export function sanitizeProductPayload(product: ProductItem): ProductInventoryDoc {
  const validColorIds = new Set(product.colors.map((c) => c.id));
  const safeHiddenColors = Array.isArray(product.hiddenColorIds)
    ? Array.from(
        new Set(
          product.hiddenColorIds
            .filter((id): id is string => typeof id === 'string' && validColorIds.has(id))
            .map((id) => id.trim().slice(0, 64))
            .filter((id) => id.length >= 1)
        )
      ).slice(0, 20)
    : [];

  const rawColorSizes = ensureProductColorSizes(product);
  const safeColorSizes: Record<string, SizeOption[]> = {};
  for (const color of product.colors.slice(0, 20)) {
    const colorKey = String(color.id).slice(0, 64);
    const list = rawColorSizes[color.id] || product.sizes;
    safeColorSizes[colorKey] = list.slice(0, 20).map((sz) => {
      const safeStock = Math.max(0, Math.round(Number(sz.stock) || 0));
      return {
        code: String(sz.code).slice(0, 12),
        label: String(sz.label).slice(0, 12),
        stock: safeStock,
        inStock: safeStock > 0,
      };
    });
  }

  const aggregatedSizes = aggregateSizesFromColorSizes(
    product.sizes.slice(0, 20),
    safeColorSizes,
    Object.keys(safeColorSizes)
  ).map((sz) => ({
    code: String(sz.code).slice(0, 12),
    label: String(sz.label).slice(0, 12),
    stock: Math.max(0, Math.round(Number(sz.stock) || 0)),
    inStock: sz.stock > 0,
  }));

  return {
    id: String(product.id).slice(0, 64),
    priceRon: Math.max(1, Math.min(100000, roundRon(Number(product.priceRon) || 1))),
    sizes: aggregatedSizes,
    colorSizes: safeColorSizes,
    updatedAt: new Date().toISOString().slice(0, 64),
    isActive: product.isActive !== false,
    hiddenColorIds: safeHiddenColors,
  };
}

export function sanitizeOrderPayload(order: OrderRecord): OrderRecord {
  const subtotalRon = Math.max(0, Math.min(500000, roundRon(Number(order.subtotalRon) || 0)));
  const shippingRon = Math.max(0, Math.min(1000, roundRon(Number(order.shippingRon) || 0)));
  const totalRon = roundRon(subtotalRon + shippingRon);

  return {
    id: String(order.id)
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 64),
    createdAt: String(order.createdAt).slice(0, 64),
    status: order.status,
    customer: {
      fullName: String(order.customer.fullName || '').trim().slice(0, 120),
      phone: String(order.customer.phone || '').trim().slice(0, 30),
      email: String(order.customer.email || '').trim().slice(0, 120),
      city: String(order.customer.city || '').trim().slice(0, 100),
      address: String(order.customer.address || '').trim().slice(0, 250),
      paymentMethod: order.customer.paymentMethod === 'ramburs' ? 'ramburs' : 'card',
      notes: String(order.customer.notes || '').trim().slice(0, 500),
    },
    items: order.items.slice(0, 30).map((item) => ({
      productId: String(item.productId).slice(0, 64),
      name: String(item.name).slice(0, 80),
      categoryLabel: String(item.categoryLabel).slice(0, 80),
      sizeCode: String(item.sizeCode).slice(0, 12),
      sizeLabel: String(item.sizeLabel).slice(0, 12),
      quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
      priceRon: Math.max(0, roundRon(Number(item.priceRon) || 0)),
      ...(item.colorId ? { colorId: String(item.colorId).slice(0, 64) } : {}),
      ...(item.colorName ? { colorName: String(item.colorName).slice(0, 40) } : {}),
      ...(item.colorHex ? { colorHex: String(item.colorHex).slice(0, 20) } : {}),
    })),
    subtotalRon,
    shippingRon,
    totalRon,
    ...(order.paymentStatus &&
    ['platita', 'in_asteptare', 'ramburs'].includes(order.paymentStatus)
      ? { paymentStatus: order.paymentStatus }
      : {}),
    ...(order.stripePaymentIntentId &&
    /^pi_[a-zA-Z0-9_]+$/.test(String(order.stripePaymentIntentId).trim())
      ? { stripePaymentIntentId: String(order.stripePaymentIntentId).trim().slice(0, 120) }
      : {}),
  };
}

/**
 * Targeted field-level updates for Admin Dashboard edits.
 * Never uses full-document setDoc so editing stock/visibility can never overwrite priceRon (and vice versa).
 */
export async function updateProductPriceInDb(
  productId: string,
  priceRon: number
): Promise<void> {
  const safeId = String(productId).slice(0, 64);
  const safePrice = Math.max(1, Math.min(100000, roundRon(Number(priceRon) || 1)));
  const path = `products/${safeId}`;
  try {
    await updateDoc(doc(db, 'products', safeId), {
      priceRon: safePrice,
      updatedAt: new Date().toISOString().slice(0, 64),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProductStockInDb(product: ProductItem): Promise<void> {
  const payload = sanitizeProductPayload(product);
  const path = `products/${payload.id}`;
  try {
    await updateDoc(doc(db, 'products', payload.id), {
      sizes: payload.sizes,
      colorSizes: payload.colorSizes,
      updatedAt: payload.updatedAt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProductVisibilityInDb(
  productId: string,
  updates: { isActive?: boolean; hiddenColorIds?: string[] },
  validColorIds?: string[]
): Promise<void> {
  const safeId = String(productId).slice(0, 64);
  const path = `products/${safeId}`;
  const patch: Record<string, unknown> = {
    updatedAt: new Date().toISOString().slice(0, 64),
  };

  if (typeof updates.isActive === 'boolean') {
    patch.isActive = updates.isActive;
  }

  if (Array.isArray(updates.hiddenColorIds)) {
    const validSet = validColorIds ? new Set(validColorIds) : null;
    patch.hiddenColorIds = Array.from(
      new Set(
        updates.hiddenColorIds
          .filter(
            (id): id is string =>
              typeof id === 'string' && (!validSet || validSet.has(id))
          )
          .map((id) => id.trim().slice(0, 64))
          .filter((id) => id.length >= 1)
      )
    ).slice(0, 20);
  }

  try {
    await updateDoc(doc(db, 'products', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

interface GroupedOrderVariant {
  qty: number;
  name: string;
  colorId: string;
  colorName: string;
  sizeCode: string;
  sizeLabel: string;
}

function groupOrderQuantitiesByProduct(
  items: OrderItemRecord[]
): Map<string, Map<string, GroupedOrderVariant>> {
  const grouped = new Map<string, Map<string, GroupedOrderVariant>>();
  for (const item of items) {
    if (!item.productId || !item.sizeCode || item.quantity <= 0) continue;
    const catalogProd = PRODUCTS.find((p) => p.id === item.productId);
    const resolvedColorId = catalogProd
      ? resolveColorIdForProduct(catalogProd, item.colorId, item.colorName)
      : item.colorId || 'default';
    const resolvedColorName =
      item.colorName ||
      catalogProd?.colors.find((c) => c.id === resolvedColorId)?.name ||
      '';

    let variantMap = grouped.get(item.productId);
    if (!variantMap) {
      variantMap = new Map();
      grouped.set(item.productId, variantMap);
    }
    const key = `${resolvedColorId}::${item.sizeCode}`;
    const existing = variantMap.get(key);
    if (existing) {
      existing.qty += item.quantity;
    } else {
      variantMap.set(key, {
        qty: item.quantity,
        name: item.name,
        colorId: resolvedColorId,
        colorName: resolvedColorName,
        sizeCode: item.sizeCode,
        sizeLabel: item.sizeLabel || item.sizeCode,
      });
    }
  }
  return grouped;
}

/**
 * Verifies against live Firestore inventory that every ordered product/color/size
 * is active and has enough stock (> 0 and >= ordered quantity) before placing an order.
 */
export async function verifyOrderStockInDb(
  items: OrderItemRecord[]
): Promise<{ valid: boolean; error?: string }> {
  const grouped = groupOrderQuantitiesByProduct(items);
  for (const [productId, variantMap] of grouped.entries()) {
    const path = `products/${productId}`;
    try {
      const snap = await getDoc(doc(db, 'products', productId));
      if (!snap.exists()) {
        return {
          valid: false,
          error: 'Unul dintre produsele din coș nu mai este disponibil în stoc.',
        };
      }
      const data = snap.data() as ProductInventoryDoc;
      if (data.isActive === false) {
        const firstEntry = variantMap.values().next().value;
        return {
          valid: false,
          error: `Modelul ${firstEntry?.name || productId} nu mai este disponibil momentan.`,
        };
      }
      const hiddenColorSet = new Set(Array.isArray(data.hiddenColorIds) ? data.hiddenColorIds : []);
      const hasColorSizes =
        data.colorSizes &&
        typeof data.colorSizes === 'object' &&
        Object.keys(data.colorSizes).length > 0;

      for (const req of variantMap.values()) {
        if (hiddenColorSet.has(req.colorId)) {
          return {
            valid: false,
            error: `Modelul ${req.name} (${req.colorName}) nu mai este disponibil momentan.`,
          };
        }
        const sourceSizes = hasColorSizes
          ? data.colorSizes?.[req.colorId]
          : Array.isArray(data.sizes)
          ? data.sizes
          : [];
        const sz = Array.isArray(sourceSizes)
          ? sourceSizes.find((s) => s.code === req.sizeCode)
          : undefined;
        const available = sz && typeof sz.stock === 'number' ? Math.max(0, Math.round(sz.stock)) : 0;
        const labelDetails = req.colorName
          ? `${req.colorName}, mărimea ${req.sizeLabel}`
          : `mărimea ${req.sizeLabel}`;

        if (available <= 0) {
          return {
            valid: false,
            error: `Modelul ${req.name} (${labelDetails}) are stoc epuizat și nu poate fi comandat.`,
          };
        }
        if (req.qty > available) {
          return {
            valid: false,
            error: `Stoc insuficient pentru ${req.name} (${labelDetails}): mai sunt disponibile doar ${available} buc.`,
          };
        }
      }
    } catch (error) {
      console.error('verifyOrderStockInDb error:', error, path);
    }
  }
  return { valid: true };
}

/**
 * Atomically decrements live Firestore per-color stock for all ordered items using transactions.
 * Automatically flips `inStock` to `false` when remaining stock reaches 0 and refreshes aggregate `sizes`.
 */
export async function decrementOrderStockInDb(items: OrderItemRecord[]): Promise<void> {
  const grouped = groupOrderQuantitiesByProduct(items);
  for (const [productId, variantMap] of grouped.entries()) {
    const productRef = doc(db, 'products', productId);
    const path = `products/${productId}`;
    const catalogProd = PRODUCTS.find((p) => p.id === productId);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(productRef);
        if (!snap.exists()) return;
        const data = snap.data() as ProductInventoryDoc;
        const baseSizes = Array.isArray(data.sizes) && data.sizes.length > 0
          ? data.sizes
          : catalogProd?.sizes || [];
        if (baseSizes.length === 0) return;

        const hasColorSizes =
          data.colorSizes &&
          typeof data.colorSizes === 'object' &&
          Object.keys(data.colorSizes).length > 0;

        const colorIds = catalogProd
          ? catalogProd.colors.map((c) => c.id)
          : hasColorSizes
          ? Object.keys(data.colorSizes!)
          : ['default'];

        const updatedColorSizes: Record<string, SizeOption[]> = {};
        for (const cid of colorIds.slice(0, 20)) {
          const sourceList = hasColorSizes
            ? data.colorSizes?.[cid] || []
            : baseSizes;
          updatedColorSizes[cid] = baseSizes.slice(0, 20).map((templateSz) => {
            const existingSz = sourceList.find((s) => s.code === templateSz.code);
            const safeCurrent = existingSz
              ? Math.max(0, Math.round(Number(existingSz.stock) || 0))
              : 0;
            const ordered = variantMap.get(`${cid}::${templateSz.code}`);
            const nextStock = ordered ? Math.max(0, safeCurrent - ordered.qty) : safeCurrent;
            return {
              code: String(templateSz.code).slice(0, 12),
              label: String(templateSz.label || templateSz.code).slice(0, 12),
              stock: nextStock,
              inStock: nextStock > 0,
            };
          });
        }

        const updatedAggregateSizes = aggregateSizesFromColorSizes(
          baseSizes.slice(0, 20),
          updatedColorSizes,
          Object.keys(updatedColorSizes)
        ).map((sz) => ({
          code: String(sz.code).slice(0, 12),
          label: String(sz.label).slice(0, 12),
          stock: Math.max(0, Math.round(sz.stock)),
          inStock: sz.stock > 0,
        }));

        tx.update(productRef, {
          sizes: updatedAggregateSizes,
          colorSizes: updatedColorSizes,
          updatedAt: new Date().toISOString().slice(0, 64),
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function saveOrderToDb(order: OrderRecord): Promise<void> {
  const payload = sanitizeOrderPayload(order);
  const path = `orders/${payload.id}`;
  try {
    await setDoc(doc(db, 'orders', payload.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatusInDb(
  orderId: string,
  newStatus: OrderStatus
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), { status: newStatus });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderFromDb(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function emailToAdminId(email: string): string {
  const normalized = email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return `admin_${normalized || 'superadmin'}`.slice(0, 120);
}

export function getDefaultSuperadmins(): SuperadminRecord[] {
  return [
    {
      id: emailToAdminId(PRIMARY_SUPERADMIN_EMAIL),
      email: PRIMARY_SUPERADMIN_EMAIL,
      fullName: 'Gleczfalvi (Superadmin Principal)',
      role: 'superadmin',
      addedAt: '04.12.2026',
    },
    {
      id: emailToAdminId(SECONDARY_SUPERADMIN_EMAIL),
      email: SECONDARY_SUPERADMIN_EMAIL,
      fullName: 'Miklos Alexa (Superadmin)',
      role: 'superadmin',
      addedAt: '07.12.2026',
    },
  ];
}

// Automatic startup seeding intentionally removed so storefront visits can NEVER overwrite Firestore products or admins.

export function subscribeToProductsInventory(
  onUpdate: (inventoryById: Record<string, ProductInventoryDoc>) => void
): () => void {
  const productsQuery = query(collection(db, 'products'), where('priceRon', '>=', 1));
  return onSnapshot(
    productsQuery,
    (snapshot) => {
      const map: Record<string, ProductInventoryDoc> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ProductInventoryDoc;
        if (data && data.id) {
          map[data.id] = data;
        }
      });
      onUpdate(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    }
  );
}

export function subscribeToOrders(onUpdate: (orders: OrderRecord[]) => void): () => void {
  const ordersQuery = query(collection(db, 'orders'), where('totalRon', '>=', 0));
  return onSnapshot(
    ordersQuery,
    (snapshot) => {
      const list: OrderRecord[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as OrderRecord;
        if (data && data.id) {
          list.push(data);
        }
      });
      list.sort((a, b) => b.id.localeCompare(a.id));
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

// ==================== CUSTOMER ACCOUNT & AUTHENTICATION ====================

export function emailToCustomerId(email: string): string {
  const normalized = email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return `cust_${normalized || 'user'}`.slice(0, 120);
}

export async function hashPassword(password: string): Promise<string> {
  const salted = `pityes_v1_${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export async function registerCustomerInDb(input: {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  password: string;
}): Promise<CustomerProfile> {
  const cleanEmail = input.email.trim().toLowerCase().slice(0, 120);
  const customerId = emailToCustomerId(cleanEmail);
  const path = `customers/${customerId}`;

  let existingSnap;
  try {
    existingSnap = await getDoc(doc(db, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap && existingSnap.exists()) {
    throw new Error('Există deja un cont înregistrat cu acest email. Folosește tab-ul Autentificare.');
  }

  const pwdHash = await hashPassword(input.password);
  const nowStr = new Date().toLocaleString('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const profile: CustomerProfile = {
    id: customerId,
    fullName: input.fullName.trim().slice(0, 120),
    email: cleanEmail,
    phone: input.phone.trim().slice(0, 30),
    city: input.city.trim().slice(0, 100),
    address: input.address.trim().slice(0, 250),
    passwordHash: pwdHash,
    createdAt: nowStr.slice(0, 64),
  };

  try {
    await setDoc(doc(db, 'customers', customerId), profile);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return profile;
}

export async function loginCustomerInDb(
  emailOrPhone: string,
  password: string
): Promise<CustomerProfile> {
  const cleanInput = emailOrPhone.trim().toLowerCase();
  const pwdHash = await hashPassword(password);

  if (cleanInput.includes('@')) {
    const customerId = emailToCustomerId(cleanInput);
    const path = `customers/${customerId}`;
    let snap;
    try {
      snap = await getDoc(doc(db, 'customers', customerId));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (!snap || !snap.exists()) {
      // Also check Firebase Auth Email/Password or initialize founding superadmin account if migrated to new DB
      let firebaseAuthSuccess = false;
      let firebaseAuthWrongPassword = false;
      try {
        await signInWithEmailAndPassword(auth, cleanInput, password);
        firebaseAuthSuccess = true;
      } catch (authErr) {
        firebaseAuthSuccess = false;
        const code =
          typeof authErr === 'object' && authErr !== null && 'code' in authErr
            ? String((authErr as { code?: string }).code || '')
            : '';
        if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
          firebaseAuthWrongPassword = true;
        }
      }

      if (firebaseAuthSuccess) {
        const nowStr = new Date().toLocaleString('ro-RO', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const newProfile: CustomerProfile = {
          id: customerId,
          fullName:
            cleanInput === PRIMARY_SUPERADMIN_EMAIL
              ? 'Gleczfalvi (Superadmin)'
              : cleanInput === SECONDARY_SUPERADMIN_EMAIL
                ? 'Miklos Alexa (Superadmin)'
                : auth.currentUser?.displayName || cleanInput.split('@')[0],
          email: cleanInput.slice(0, 120),
          phone: cleanInput === SECONDARY_SUPERADMIN_EMAIL ? '0749297331' : '0740000000',
          city: '',
          address: '',
          passwordHash: pwdHash,
          createdAt: nowStr.slice(0, 64),
        };
        try {
          await setDoc(doc(db, 'customers', customerId), newProfile);
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
        return newProfile;
      }

      if (firebaseAuthWrongPassword && BUILTIN_SUPERADMIN_EMAILS.includes(cleanInput)) {
        throw new Error('Parola introdusă este incorectă.');
      }

      throw new Error('Nu am găsit niciun cont cu acest email. Te rugăm să îți creezi un cont nou.');
    }

    const data = snap.data() as CustomerProfile;
    if (data.passwordHash !== pwdHash) {
      // Allow Firebase Auth Email/Password verification if password was set or updated in Firebase Auth
      try {
        await signInWithEmailAndPassword(auth, cleanInput, password);
        return data;
      } catch {
        throw new Error('Parola introdusă este incorectă.');
      }
    }
    // Keep Firebase Auth session synced when credentials match
    signInWithEmailAndPassword(auth, cleanInput, password).catch(() => {});
    return data;
  }

  // Fallback search by phone number
  const digits = cleanInput.replace(/\D/g, '');
  let allCustomersSnap;
  try {
    const q = query(collection(db, 'customers'), where('email', '>=', ''));
    allCustomersSnap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'customers');
  }

  let matched: CustomerProfile | null = null;
  allCustomersSnap.forEach((docSnap) => {
    const data = docSnap.data() as CustomerProfile;
    const docDigits = (data.phone || '').replace(/\D/g, '');
    if (digits.length >= 6 && docDigits === digits) {
      matched = data;
    }
  });

  if (!matched) {
    throw new Error('Nu am găsit niciun cont asociat cu acest număr de telefon.');
  }

  if ((matched as CustomerProfile).passwordHash !== pwdHash) {
    throw new Error('Parola introdusă este incorectă.');
  }

  return matched as CustomerProfile;
}

export async function loginCustomerWithGoogleInDb(): Promise<CustomerProfile> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  const cleanEmail = (user.email || `${user.uid}@google.pityes.ro`).trim().toLowerCase().slice(0, 120);
  const customerId = emailToCustomerId(cleanEmail);
  const path = `customers/${customerId}`;

  let existingSnap;
  try {
    existingSnap = await getDoc(doc(db, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap && existingSnap.exists()) {
    return existingSnap.data() as CustomerProfile;
  }

  const nowStr = new Date().toLocaleString('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const newProfile: CustomerProfile = {
    id: customerId,
    fullName: (user.displayName || 'Client PIT YES').trim().slice(0, 120),
    email: cleanEmail,
    phone: (user.phoneNumber || '0700000000').trim().slice(0, 30),
    city: '',
    address: '',
    passwordHash: 'google_oauth_verified',
    createdAt: nowStr.slice(0, 64),
  };

  try {
    await setDoc(doc(db, 'customers', customerId), newProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return newProfile;
}

export async function updateCustomerProfileInDb(
  current: CustomerProfile,
  updates: {
    fullName: string;
    phone: string;
    city: string;
    address: string;
  }
): Promise<CustomerProfile> {
  const path = `customers/${current.id}`;
  const payload = {
    fullName: updates.fullName.trim().slice(0, 120) || current.fullName,
    phone: updates.phone.trim().slice(0, 30) || current.phone,
    city: updates.city.trim().slice(0, 100),
    address: updates.address.trim().slice(0, 250),
    passwordHash: current.passwordHash,
  };

  try {
    await updateDoc(doc(db, 'customers', current.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    ...current,
    ...payload,
  };
}

// ==================== SUPERADMIN ACCESS & MANAGEMENT ====================

export function isSuperadminEmail(
  email: string | null | undefined,
  superadmins: SuperadminRecord[]
): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  if (BUILTIN_SUPERADMIN_EMAILS.includes(clean)) return true;
  return superadmins.some((a) => a.email.trim().toLowerCase() === clean);
}

export function subscribeToSuperadmins(
  onUpdate: (admins: SuperadminRecord[]) => void
): () => void {
  const adminsQuery = query(collection(db, 'admins'), where('role', '==', 'superadmin'));
  return onSnapshot(
    adminsQuery,
    (snapshot) => {
      const list: SuperadminRecord[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as SuperadminRecord;
        if (data && data.email) {
          list.push(data);
        }
      });
      for (const defaultAdmin of getDefaultSuperadmins().reverse()) {
        if (!list.some((a) => a.email.toLowerCase() === defaultAdmin.email.toLowerCase())) {
          list.unshift(defaultAdmin);
        }
      }
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'admins');
    }
  );
}

export async function addSuperadminToDb(
  email: string,
  fullName: string
): Promise<SuperadminRecord> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 120);
  if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
    throw new Error('Te rugăm să introduci o adresă de email validă pentru Superadmin.');
  }
  const adminId = emailToAdminId(cleanEmail);
  const path = `admins/${adminId}`;
  const nowStr = new Date().toLocaleDateString('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const record: SuperadminRecord = {
    id: adminId,
    email: cleanEmail,
    fullName: (fullName.trim() || cleanEmail.split('@')[0]).slice(0, 120),
    role: 'superadmin',
    addedAt: nowStr.slice(0, 64),
  };

  try {
    await setDoc(doc(db, 'admins', adminId), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return record;
}

export async function removeSuperadminFromDb(adminId: string, email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (BUILTIN_SUPERADMIN_EMAILS.includes(cleanEmail)) {
    throw new Error(`Superadminul principal (${cleanEmail}) nu poate fi eliminat.`);
  }
  const path = `admins/${adminId}`;
  try {
    await deleteDoc(doc(db, 'admins', adminId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loginSuperadminWithEmailInDb(
  email: string,
  password: string,
  superadmins: SuperadminRecord[]
): Promise<CustomerProfile> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@')) {
    throw new Error('Te rugăm să introduci adresa de email de Superadmin.');
  }

  // Verify email is on the authorized Superadmin list before attempting sign-in
  let authorized = isSuperadminEmail(cleanEmail, superadmins);
  if (!authorized) {
    const adminId = emailToAdminId(cleanEmail);
    try {
      const adminSnap = await getDoc(doc(db, 'admins', adminId));
      authorized = adminSnap.exists();
    } catch {
      authorized = false;
    }
  }

  if (!authorized) {
    throw new Error(
      'Acces restricționat: Acest email nu se află pe lista de Superadmini PIT YES.'
    );
  }

  // Always authenticate via real Firebase Auth so Firestore security rules receive a valid auth token
  let authUser: User;
  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    authUser = cred.user;
  } catch (authErr) {
    const code =
      typeof authErr === 'object' && authErr !== null && 'code' in authErr
        ? String((authErr as { code?: string }).code || '')
        : '';
    if (
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/user-not-found'
    ) {
      throw new Error(
        'Emailul sau parola nu corespund contului Firebase Auth. Dacă te autentifici de obicei cu Google, folosește butonul „Continuă cu Google (Superadmin)”.'
      );
    }
    if (code === 'auth/too-many-requests') {
      throw new Error(
        'Prea multe încercări eșuate. Așteaptă câteva minute sau folosește autentificarea cu Google.'
      );
    }
    throw new Error(
      'Autentificarea Firebase a eșuat. Încearcă din nou sau folosește butonul „Continuă cu Google (Superadmin)”.'
    );
  }

  const customerId = emailToCustomerId(cleanEmail);
  try {
    const snap = await getDoc(doc(db, 'customers', customerId));
    if (snap.exists()) {
      return snap.data() as CustomerProfile;
    }
  } catch {
    // Non-critical if customer doc read fails
  }

  const nowStr = new Date().toLocaleString('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return {
    id: customerId,
    fullName:
      authUser.displayName ||
      (cleanEmail === PRIMARY_SUPERADMIN_EMAIL
        ? 'Gleczfalvi (Superadmin)'
        : cleanEmail === SECONDARY_SUPERADMIN_EMAIL
          ? 'Miklos Alexa (Superadmin)'
          : cleanEmail.split('@')[0]),
    email: cleanEmail.slice(0, 120),
    phone: cleanEmail === SECONDARY_SUPERADMIN_EMAIL ? '0749297331' : '0740000000',
    city: '',
    address: '',
    passwordHash: 'firebase_auth_verified',
    createdAt: nowStr.slice(0, 64),
  };
}

export async function loginSuperadminWithGoogleInDb(
  superadmins: SuperadminRecord[]
): Promise<CustomerProfile> {
  const profile = await loginCustomerWithGoogleInDb();
  let authorized = isSuperadminEmail(profile.email, superadmins);
  if (!authorized) {
    const adminId = emailToAdminId(profile.email);
    try {
      const adminSnap = await getDoc(doc(db, 'admins', adminId));
      authorized = adminSnap.exists();
    } catch {
      authorized = false;
    }
  }

  if (!authorized) {
    throw new Error(
      `Acces restricționat: Contul Google (${profile.email}) nu are drepturi de Superadmin.`
    );
  }

  return profile;
}

export async function signInAdminWithGoogle(): Promise<User | null> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export async function sendSuperadminVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Nu există o sesiune activă. Autentifică-te din nou.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function reloadCurrentAuthUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export function subscribeToAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}


