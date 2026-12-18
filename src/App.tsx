import React, { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, ChevronRight, ShoppingBag, ArrowDown, User } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import {
  PRODUCTS,
  INITIAL_ORDERS,
  ProductItem,
  ColorVariant,
  SizeOption,
  GarmentCategory,
  CartItem,
  OrderRecord,
  OrderStatus,
  filterProductsByCategory,
  getAdjacentProduct,
  addToCartList,
  updateCartQuantity,
  removeCartItem,
  calculateCartTotals,
  formatRon,
  updateProductPrice,
  updateProductSizeStock,
  setAllSizesStockForProduct,
  setProductSizeAvailability,
  setAllSizesAvailabilityForProduct,
  applyOrderToStock,
  getVisibleStorefrontProducts,
  setProductActive,
  setCategoryProductsActive,
  toggleProductColorVisibility,
  isSizeOrderable,
  getTotalProductStock,
  getTotalStockForColor,
  getSizesForColor,
  normalizeSizeArray,
  aggregateSizesFromColorSizes,
  reconcileCartWithProducts,
  roundRon,
} from './utils/shopLogic';
import { GarmentHangerSvg } from './components/GarmentHangerSvg';
import { ProductFocusModal } from './components/ProductFocusModal';
import { CartDrawer, PENDING_STRIPE_ORDER_KEY } from './components/CartDrawer';
import { AdminDashboard } from './components/AdminDashboard';
import { CustomerAccountModal } from './components/CustomerAccountModal';
import { PolicyModal, PolicySection } from './components/PolicyModal';
import { ContactModal } from './components/ContactModal';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  CustomerProfile,
  SuperadminRecord,
  getDefaultSuperadmins,
  isSuperadminEmail,
  subscribeToAuthState,
  signOutAdmin,
  subscribeToProductsInventory,
  subscribeToOrders,
  subscribeToSuperadmins,
  updateProductPriceInDb,
  updateProductStockInDb,
  updateProductVisibilityInDb,
  decrementOrderStockInDb,
  saveOrderToDb,
  updateOrderStatusInDb,
  deleteOrderFromDb,
} from './firebase';

const STORAGE_PRODUCTS_KEY = 'pityes_products_v1';
const STORAGE_ORDERS_KEY = 'pityes_orders_v1';
const STORAGE_CUSTOMER_KEY = 'pityes_customer_v1';
const STORAGE_CART_KEY = 'pityes_cart_v1';

function mergeProductColorSizes(
  templateProd: ProductItem,
  rawSizes?: SizeOption[] | null,
  rawColorSizes?: Record<string, SizeOption[]> | null
): { sizes: SizeOption[]; colorSizes: Record<string, SizeOption[]> } {
  const hasExplicitColorMap =
    rawColorSizes &&
    typeof rawColorSizes === 'object' &&
    Object.keys(rawColorSizes).length > 0;

  const fallbackSizes = normalizeSizeArray(templateProd.sizes, rawSizes);
  const colorSizes: Record<string, SizeOption[]> = {};
  for (const color of templateProd.colors) {
    if (hasExplicitColorMap) {
      colorSizes[color.id] = normalizeSizeArray(templateProd.sizes, rawColorSizes[color.id]);
    } else {
      colorSizes[color.id] = fallbackSizes.map((s) => ({ ...s }));
    }
  }

  const aggregated = aggregateSizesFromColorSizes(
    templateProd.sizes,
    colorSizes,
    templateProd.colors.map((c) => c.id)
  );
  return { sizes: aggregated, colorSizes };
}

function loadInitialProducts(): ProductItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_PRODUCTS_KEY);
    if (!raw) return PRODUCTS;
    const parsed = JSON.parse(raw) as ProductItem[];
    if (!Array.isArray(parsed) || parsed.length !== PRODUCTS.length) return PRODUCTS;
    return PRODUCTS.map((defaultProd) => {
      const savedProd = parsed.find((p) => p.id === defaultProd.id);
      if (!savedProd) return defaultProd;
      const merged = mergeProductColorSizes(
        defaultProd,
        savedProd.sizes,
        savedProd.colorSizes
      );
      return {
        ...defaultProd,
        priceRon: typeof savedProd.priceRon === 'number' ? savedProd.priceRon : defaultProd.priceRon,
        isActive: typeof savedProd.isActive === 'boolean' ? savedProd.isActive : true,
        hiddenColorIds: Array.isArray(savedProd.hiddenColorIds)
          ? savedProd.hiddenColorIds.filter((id): id is string => typeof id === 'string')
          : [],
        sizes: merged.sizes,
        colorSizes: merged.colorSizes,
      };
    });
  } catch {
    return PRODUCTS;
  }
}

function loadInitialOrders(): OrderRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_ORDERS_KEY);
    if (!raw) return INITIAL_ORDERS;
    const parsed = JSON.parse(raw) as OrderRecord[];
    if (!Array.isArray(parsed)) return INITIAL_ORDERS;
    // Filter out legacy demo orders if cached in browser localStorage
    return parsed.filter((o) => o.id !== 'PY-4821' && o.id !== 'PY-4795');
  } catch {
    return INITIAL_ORDERS;
  }
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [products, setProducts] = useState<ProductItem[]>(loadInitialProducts);
  const [orders, setOrders] = useState<OrderRecord[]>(loadInitialOrders);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('admin') === '1';
    }
    return false;
  });

  const [activeCategory, setActiveCategory] = useState<GarmentCategory>('paltoane-femei');
  const [rackPage, setRackPage] = useState<number>(0);
  const [rackSelectedColors, setRackSelectedColors] = useState<Record<string, string>>({});
  const [focusedProductId, setFocusedProductId] = useState<string | null>(null);
  const [focusedColor, setFocusedColor] = useState<ColorVariant | undefined>(undefined);
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isAccountOpen, setIsAccountOpen] = useState<boolean>(false);
  const [policyModalSection, setPolicyModalSection] = useState<PolicySection | null>(null);
  const [isContactOpen, setIsContactOpen] = useState<boolean>(false);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOMER_KEY);
      return raw ? (JSON.parse(raw) as CustomerProfile) : null;
    } catch {
      return null;
    }
  });
  const [superadmins, setSuperadmins] = useState<SuperadminRecord[]>(() =>
    getDefaultSuperadmins()
  );
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [hasRemoteInventoryLoaded, setHasRemoteInventoryLoaded] = useState<boolean>(false);
  const [adminSaveError, setAdminSaveError] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState<boolean>(false);
  const [externalConfirmedOrder, setExternalConfirmedOrder] = useState<OrderRecord | null>(null);

  const handleCustomerChange = (profile: CustomerProfile | null) => {
    setCustomerProfile(profile);
    try {
      if (profile) {
        localStorage.setItem(STORAGE_CUSTOMER_KEY, JSON.stringify(profile));
      } else {
        localStorage.removeItem(STORAGE_CUSTOMER_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  // Subscribe to real-time Firestore database & Firebase Auth state (never auto-seeds or overwrites products)
  useEffect(() => {
    const unsubAuth = subscribeToAuthState((user) => {
      setFirebaseUser(user);
    });

    const unsubProducts = subscribeToProductsInventory((inventoryById) => {
      if (Object.keys(inventoryById).length === 0) return;
      setHasRemoteInventoryLoaded(true);
      let mergedProductsSnapshot: ProductItem[] | null = null;
      setProducts((prevProducts) => {
        const nextProducts = prevProducts.map((prod) => {
          const remote = inventoryById[prod.id];
          if (!remote) return prod;
          const merged = mergeProductColorSizes(prod, remote.sizes, remote.colorSizes);
          return {
            ...prod,
            priceRon: typeof remote.priceRon === 'number' ? remote.priceRon : prod.priceRon,
            isActive: typeof remote.isActive === 'boolean' ? remote.isActive : true,
            hiddenColorIds: Array.isArray(remote.hiddenColorIds)
              ? remote.hiddenColorIds.filter((id): id is string => typeof id === 'string')
              : [],
            sizes: merged.sizes,
            colorSizes: merged.colorSizes,
          };
        });
        mergedProductsSnapshot = nextProducts;
        return nextProducts;
      });
      if (mergedProductsSnapshot) {
        const latestProducts = mergedProductsSnapshot;
        setCart((prevCart) => reconcileCartWithProducts(prevCart, latestProducts));
      }
    });

    const unsubOrders = subscribeToOrders((remoteOrders) => {
      setOrders(remoteOrders);
    });

    const unsubSuperadmins = subscribeToSuperadmins((remoteAdmins) => {
      if (remoteAdmins.length > 0) {
        setSuperadmins(remoteAdmins);
      }
    });

    return () => {
      unsubAuth();
      unsubProducts();
      unsubOrders();
      unsubSuperadmins();
    };
  }, []);

  // Verify Stripe return_url redirect (e.g., after 3D Secure bank authentication)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paymentIntentId = params.get('payment_intent');
    const redirectStatus = params.get('redirect_status');
    if (!paymentIntentId || !/^pi_[a-zA-Z0-9_]+$/.test(paymentIntentId)) return;

    const cleanUrl = `${window.location.pathname}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    if (redirectStatus !== 'succeeded' && redirectStatus !== 'processing') return;

    let pendingDraft: OrderRecord | null = null;
    try {
      const raw = sessionStorage.getItem(PENDING_STRIPE_ORDER_KEY);
      if (raw) {
        pendingDraft = JSON.parse(raw) as OrderRecord;
      }
    } catch {
      pendingDraft = null;
    }

    if (!pendingDraft) return;

    fetch('/api/stripe/verify-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentIntentId }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((verifiedPayload: { verified?: boolean } | null) => {
        if (!verifiedPayload?.verified || !pendingDraft) return;
        const paidOrder: OrderRecord = {
          ...pendingDraft,
          status: 'confirmata',
          paymentStatus: 'platita',
          stripePaymentIntentId: paymentIntentId,
        };
        handlePlaceOrder(paidOrder);
        setCart([]);
        setExternalConfirmedOrder(paidOrder);
        setIsCartOpen(true);
        try {
          sessionStorage.removeItem(PENDING_STRIPE_ORDER_KEY);
        } catch {
          // Ignore
        }
      })
      .catch(() => {
        // Ignore verification error on background redirect check
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRODUCTS_KEY, JSON.stringify(products));
    } catch {
      // Ignore storage quota errors
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const visibleProducts = useMemo(
    () => getVisibleStorefrontProducts(products),
    [products]
  );

  const visibleCategoryCounts = useMemo(
    () => ({
      'paltoane-barbati': filterProductsByCategory(visibleProducts, 'paltoane-barbati').length,
      'costume-barbati': filterProductsByCategory(visibleProducts, 'costume-barbati').length,
      'paltoane-femei': filterProductsByCategory(visibleProducts, 'paltoane-femei').length,
      toate: visibleProducts.length,
    }),
    [visibleProducts]
  );

  // If the active category has no visible models left, automatically switch to an available category
  useEffect(() => {
    if (activeCategory !== 'toate' && visibleCategoryCounts[activeCategory] === 0) {
      if (visibleCategoryCounts['paltoane-femei'] > 0) {
        setActiveCategory('paltoane-femei');
      } else if (visibleCategoryCounts['paltoane-barbati'] > 0) {
        setActiveCategory('paltoane-barbati');
      } else if (visibleCategoryCounts['costume-barbati'] > 0) {
        setActiveCategory('costume-barbati');
      } else {
        setActiveCategory('toate');
      }
      setRackPage(0);
    }
  }, [activeCategory, visibleCategoryCounts]);

  const focusedProduct = useMemo(
    () =>
      focusedProductId ? visibleProducts.find((p) => p.id === focusedProductId) || null : null,
    [visibleProducts, focusedProductId]
  );

  const filteredProducts = useMemo(
    () => filterProductsByCategory(visibleProducts, activeCategory),
    [visibleProducts, activeCategory]
  );

  const itemsPerRack = 4;
  const visibleRackProducts = useMemo(() => {
    if (filteredProducts.length <= itemsPerRack) {
      return filteredProducts;
    }
    const start = rackPage % filteredProducts.length;
    const slice: ProductItem[] = [];
    for (let i = 0; i < itemsPerRack; i++) {
      slice.push(filteredProducts[(start + i) % filteredProducts.length]);
    }
    return slice;
  }, [filteredProducts, rackPage]);

  const cartTotals = useMemo(() => calculateCartTotals(cart), [cart]);

  const handleSelectCategory = (cat: GarmentCategory) => {
    setActiveCategory(cat);
    setRackPage(0);
  };

  const handleOpenProductFocus = (product: ProductItem, colorOverride?: ColorVariant) => {
    const activeRackColor = colorOverride || product.colors[0];
    setFocusedColor(activeRackColor);
    setFocusedProductId(product.id);
  };

  const handleNavigateFocused = (direction: 'prev' | 'next') => {
    if (!focusedProduct) return;
    const nextItem = getAdjacentProduct(filteredProducts, focusedProduct.id, direction);
    if (nextItem) {
      setFocusedColor(nextItem.colors[0]);
      setFocusedProductId(nextItem.id);
    }
  };

  const handleAddToCart = (product: ProductItem, color: ColorVariant, size: SizeOption) => {
    const colorSizes = getSizesForColor(product, color.id);
    const liveSize = colorSizes.find((s) => s.code === size.code) ?? size;
    if (!isSizeOrderable(liveSize)) return;
    setCart((prev) => addToCartList(prev, product, color, liveSize, 1));
    setIsCartOpen(true);
  };

  const handleUpdateCartQty = (key: string, delta: number) => {
    setCart((prev) => updateCartQuantity(prev, key, delta, products));
  };

  const handleRemoveCartItem = (key: string) => {
    setCart((prev) => removeCartItem(prev, key));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handlePlaceOrder = (newOrder: OrderRecord) => {
    setOrders((prev) => [newOrder, ...prev]);
    void saveOrderToDb(newOrder);

    // Update local React state functionally (never stale even after Stripe 3DS redirects)
    setProducts((prev) => applyOrderToStock(prev, newOrder.items));

    // Atomically decrement live Firestore stock via transactions
    void decrementOrderStockInDb(newOrder.items);
  };

  const reportAdminWriteError = (err: unknown, actionLabel: string) => {
    const raw = err instanceof Error ? err.message : String(err);
    if (
      raw.includes('permission-denied') ||
      raw.includes('Missing or insufficient permissions')
    ) {
      setAdminSaveError(
        `Modificarea (${actionLabel}) a fost respinsă de securitate. Asigură-te că ești autentificat cu un cont Superadmin verificat (Google sau email verificat).`
      );
    } else {
      setAdminSaveError(
        `Nu s-a putut salva modificarea (${actionLabel}). Verifică conexiunea și încearcă din nou.`
      );
    }
  };

  const guardAdminRemoteReady = (): boolean => {
    if (!hasRemoteInventoryLoaded) {
      setAdminSaveError(
        'Datele live din baza de date încă se încarcă. Așteaptă o secundă înainte de a salva modificări.'
      );
      return false;
    }
    setAdminSaveError(null);
    return true;
  };

  const handleAdminLogout = () => {
    handleCustomerChange(null);
    setAdminSaveError(null);
    void signOutAdmin();
  };

  const handleAdminUpdatePrice = (productId: string, newPriceRon: number) => {
    if (!guardAdminRemoteReady()) return;
    const updatedProducts = updateProductPrice(products, productId, newPriceRon);
    setProducts(updatedProducts);
    const safePrice = Math.max(1, Math.min(100000, roundRon(newPriceRon)));
    void updateProductPriceInDb(productId, safePrice).catch((err) =>
      reportAdminWriteError(err, 'actualizare preț')
    );
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, priceRon: safePrice } : item
      )
    );
  };

  const handleAdminUpdateSizeStock = (
    productId: string,
    sizeCode: string,
    newStock: number,
    colorId: string
  ) => {
    if (!guardAdminRemoteReady()) return;
    const updatedProducts = updateProductSizeStock(
      products,
      productId,
      sizeCode,
      newStock,
      colorId
    );
    setProducts(updatedProducts);
    const target = updatedProducts.find((p) => p.id === productId);
    if (target) {
      void updateProductStockInDb(target).catch((err) =>
        reportAdminWriteError(err, 'actualizare stoc')
      );
    }
  };

  const handleAdminSetAllSizesStock = (
    productId: string,
    newStock: number,
    colorId?: string
  ) => {
    if (!guardAdminRemoteReady()) return;
    const updatedProducts = setAllSizesStockForProduct(
      products,
      productId,
      newStock,
      colorId
    );
    setProducts(updatedProducts);
    const target = updatedProducts.find((p) => p.id === productId);
    if (target) {
      void updateProductStockInDb(target).catch((err) =>
        reportAdminWriteError(err, 'actualizare stoc rapid')
      );
    }
  };

  const handleAdminSetSizeAvailability = (
    productId: string,
    sizeCode: string,
    inStock: boolean,
    colorId: string
  ) => {
    if (!guardAdminRemoteReady()) return;
    const updatedProducts = setProductSizeAvailability(
      products,
      productId,
      sizeCode,
      inStock,
      colorId
    );
    setProducts(updatedProducts);
    const target = updatedProducts.find((p) => p.id === productId);
    if (target) {
      void updateProductStockInDb(target).catch((err) =>
        reportAdminWriteError(err, 'disponibilitate mărime')
      );
    }
  };

  const handleAdminSetAllSizesAvailable = (productId: string, colorId?: string) => {
    if (!guardAdminRemoteReady()) return;
    const updatedProducts = setAllSizesAvailabilityForProduct(
      products,
      productId,
      true,
      true,
      colorId
    );
    setProducts(updatedProducts);
    const target = updatedProducts.find((p) => p.id === productId);
    if (target) {
      void updateProductStockInDb(target).catch((err) =>
        reportAdminWriteError(err, 'disponibilitate mărimi')
      );
    }
  };

  const handleAdminToggleProductActive = (productId: string, isActive: boolean) => {
    if (!guardAdminRemoteReady()) return;
    const updatedProducts = setProductActive(products, productId, isActive);
    setProducts(updatedProducts);
    void updateProductVisibilityInDb(productId, { isActive }).catch((err) =>
      reportAdminWriteError(err, 'vizibilitate model')
    );
    if (!isActive) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      if (focusedProductId === productId) {
        setFocusedProductId(null);
      }
    }
  };

  const handleAdminSetCategoryProductsActive = (
    category: GarmentCategory,
    isActive: boolean
  ) => {
    if (!guardAdminRemoteReady()) return;
    const updatedProducts = setCategoryProductsActive(products, category, isActive);
    setProducts(updatedProducts);
    const deactivatedIds = new Set<string>();
    for (const prod of updatedProducts) {
      if (category === 'toate' || prod.category === category) {
        void updateProductVisibilityInDb(prod.id, { isActive }).catch((err) =>
          reportAdminWriteError(err, 'vizibilitate categorie')
        );
        if (!isActive) {
          deactivatedIds.add(prod.id);
        }
      }
    }
    if (!isActive && deactivatedIds.size > 0) {
      setCart((prev) => prev.filter((item) => !deactivatedIds.has(item.productId)));
      if (focusedProductId && deactivatedIds.has(focusedProductId)) {
        setFocusedProductId(null);
      }
    }
  };

  const handleAdminToggleColorVisibility = (productId: string, colorId: string) => {
    if (!guardAdminRemoteReady()) return;
    const updatedProducts = toggleProductColorVisibility(products, productId, colorId);
    setProducts(updatedProducts);
    const target = updatedProducts.find((p) => p.id === productId);
    if (target) {
      void updateProductVisibilityInDb(
        productId,
        { hiddenColorIds: target.hiddenColorIds ?? [] },
        target.colors.map((c) => c.id)
      ).catch((err) => reportAdminWriteError(err, 'vizibilitate culoare'));
      if (target.hiddenColorIds?.includes(colorId)) {
        setCart((prev) =>
          prev.filter((item) => !(item.productId === productId && item.color.id === colorId))
        );
      }
    }
  };

  const handleAdminUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    setAdminSaveError(null);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    void updateOrderStatusInDb(orderId, status).catch((err) =>
      reportAdminWriteError(err, 'actualizare status comandă')
    );
  };

  const handleAdminDeleteOrder = (orderId: string) => {
    setAdminSaveError(null);
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    void deleteOrderFromDb(orderId).catch((err) =>
      reportAdminWriteError(err, 'ștergere comandă')
    );
  };

  return (
    <div className="min-h-screen w-full bg-[#ECEAE4] text-[#141413] font-sans flex flex-col justify-between">
      {/* ==================== FULL-BLEED MODERN WEBSITE CONTENT ==================== */}
      <div
        className={`w-full transition-all duration-700 ease-out ${
          focusedProduct ? 'blur-md scale-[0.985] pointer-events-none select-none' : ''
        }`}
      >
        {/* 1. SEAMLESS TOP NAVIGATION BAR (3-Zone Contract) */}
        <header className="fixed top-0 inset-x-0 z-30 bg-[#ECEAE4]/92 backdrop-blur-md border-b border-[#141413]/8">
          <div className="w-full max-w-[1440px] mx-auto px-3.5 sm:px-10 lg:px-16 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-8">
            {/* Zone 1: Brand Logo Image */}
            <a
              href="#top"
              aria-label="PIT YES Fashion — Pagina principală"
              className="inline-flex items-center shrink-0 py-1"
            >
              <img
                src="/PityesLogo.webp"
                alt="PIT YES Fashion Logo"
                className="h-9 sm:h-14 w-auto object-contain block"
              />
            </a>

            {/* Zone 2: Category Nav Links */}
            <nav
              aria-label="Navigare principală"
              className="hidden md:flex items-center gap-6 lg:gap-8 text-xs uppercase tracking-wider font-semibold text-[#575551]"
            >
              {visibleCategoryCounts['paltoane-barbati'] > 0 && (
                <a
                  href="#paltoane-barbati"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSelectCategory('paltoane-barbati');
                    document.getElementById('rack')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`hover:text-[#141413] transition-colors whitespace-nowrap shrink-0 ${
                    activeCategory === 'paltoane-barbati' ? 'text-[#141413] underline underline-offset-4' : ''
                  }`}
                >
                  Paltoane Bărbați
                </a>
              )}
              {visibleCategoryCounts['costume-barbati'] > 0 && (
                <a
                  href="#costume-barbati"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSelectCategory('costume-barbati');
                    document.getElementById('rack')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`hover:text-[#141413] transition-colors whitespace-nowrap shrink-0 ${
                    activeCategory === 'costume-barbati' ? 'text-[#141413] underline underline-offset-4' : ''
                  }`}
                >
                  Costume Bărbați
                </a>
              )}
              {visibleCategoryCounts['paltoane-femei'] > 0 && (
                <a
                  href="#paltoane-femei"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSelectCategory('paltoane-femei');
                    document.getElementById('rack')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`hover:text-[#141413] transition-colors whitespace-nowrap shrink-0 ${
                    activeCategory === 'paltoane-femei' ? 'text-[#141413] underline underline-offset-4' : ''
                  }`}
                >
                  Paltoane Femei
                </a>
              )}
              {visibleCategoryCounts.toate > 0 && (
                <a
                  href="#toate"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSelectCategory('toate');
                    document.getElementById('rack')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`hover:text-[#141413] transition-colors whitespace-nowrap shrink-0 ${
                    activeCategory === 'toate' ? 'text-[#141413] underline underline-offset-4' : ''
                  }`}
                >
                  Toate Modelele
                </a>
              )}
              <button
                type="button"
                onClick={() => setIsContactOpen(true)}
                className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0 uppercase cursor-pointer"
              >
                Contact
              </button>
            </nav>

            {/* Zone 3: Contul Meu (Optional Login / Order Tracking) + Refined Boutique Coș Button */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsAccountOpen(true)}
                aria-label="Deschide Contul Meu și Starea Comenzii"
                className="group relative inline-flex items-center gap-1.5 sm:gap-2.5 pl-1.5 pr-2.5 sm:pl-2 sm:pr-3.5 py-1 sm:py-1.5 rounded-full bg-[#F7F5F0] hover:bg-[#141413] text-[#141413] hover:text-white border border-[#141413]/15 shadow-xs hover:shadow-md transition-all duration-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#E4E1D9] group-hover:bg-[#D91C24] text-[#141413] group-hover:text-white flex items-center justify-center transition-colors">
                  <User className="w-3.5 h-3.5" />
                </span>

                <span className="flex flex-col items-start leading-tight">
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
                    {customerProfile
                      ? customerProfile.fullName.split(' ')[0]
                      : 'Contul Meu'}
                  </span>
                  <span className="hidden sm:inline text-[10px] font-medium text-[#575551] group-hover:text-white/80 transition-colors">
                    {customerProfile ? 'Comenzile Mele' : 'Stare Comandă'}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                aria-label={`Deschide coșul de cumpărături (${cartTotals.itemCount} articole)`}
                className="group relative inline-flex items-center gap-1.5 sm:gap-3 pl-1.5 pr-1.5 sm:pl-2 sm:pr-2.5 py-1 sm:py-1.5 rounded-full bg-[#F7F5F0] hover:bg-[#141413] text-[#141413] hover:text-white border border-[#141413]/15 shadow-xs hover:shadow-md transition-all duration-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#141413] group-hover:bg-[#D91C24] text-white flex items-center justify-center transition-colors">
                  <ShoppingBag className="w-3.5 h-3.5" />
                </span>

                <span className="flex flex-col items-start leading-tight pr-0.5">
                  <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-wider">
                    Coșul Meu
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-bold sm:font-medium text-[#141413] sm:text-[#575551] group-hover:text-white/80 tabular-nums transition-colors">
                    {cartTotals.itemCount > 0 ? formatRon(cartTotals.subtotalRon) : 'Coș'}
                  </span>
                </span>

                <span className="min-w-[22px] sm:min-w-[26px] h-[22px] sm:h-[26px] px-1 sm:px-1.5 rounded-full bg-[#D91C24] group-hover:bg-white text-white group-hover:text-[#141413] text-[11px] sm:text-xs font-bold tabular-nums flex items-center justify-center transition-colors">
                  {cartTotals.itemCount}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* 2. EDGE-TO-EDGE FULL-WIDTH HERO SECTION BLENDED SEAMLESSLY INTO THE BACKGROUND */}
        <section id="top" className="relative w-full pt-16 sm:pt-20 overflow-hidden bg-[#ECEAE4]">
          <div className="relative w-full">
            {!heroImgError ? (
              <img
                src="/assets/aistudio/Gemini_Generated_Image_x2axnsx2axnsx2ax_31b4b489.jpg"
                alt="PIT YES — Showroom & Atelier"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="w-full h-[36vh] min-h-[250px] sm:h-[68vh] lg:h-[78vh] object-cover object-top sm:object-center block"
              />
            ) : (
              <div className="w-full h-[45vh] sm:h-[65vh] flex items-center justify-center bg-[#ECEAE4]">
                <span className="text-5xl sm:text-7xl font-bold tracking-tight">
                  PIT <span className="text-[#D91C24]">Y</span>ES
                </span>
              </div>
            )}

            {/* Seamless top, side & bottom studio gradient melts */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-14 sm:h-20 bg-gradient-to-b from-[#ECEAE4] via-[#ECEAE4]/40 to-transparent"
              aria-hidden="true"
            />
            <div
              className="sm:hidden pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#ECEAE4] via-[#ECEAE4]/60 to-transparent"
              aria-hidden="true"
            />
            <div
              className="sm:hidden pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#ECEAE4] via-[#ECEAE4]/60 to-transparent"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-24 sm:h-48 bg-gradient-to-t from-[#ECEAE4] via-[#ECEAE4]/75 to-transparent"
              aria-hidden="true"
            />

            <div className="absolute inset-x-0 bottom-3.5 sm:bottom-6 z-10 flex justify-center">
              <a
                href="#rack"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('rack')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-5 sm:px-6 py-2 sm:py-2.5 rounded-full bg-[#141413] hover:bg-[#D91C24] text-white text-[11px] sm:text-xs font-semibold uppercase tracking-widest inline-flex items-center gap-2 transition-colors shadow-lg whitespace-nowrap"
              >
                <span>Colecția pe Umerașe</span>
                <ArrowDown className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* 3. OPEN, UNBOXED FULL-WIDTH HANGER RACK SHOWROOM */}
        <main
          id="rack"
          className="w-full max-w-[1440px] mx-auto px-3.5 sm:px-10 lg:px-16 pt-4 sm:pt-8 pb-16 sm:pb-20 space-y-6 sm:space-y-10"
          aria-label="Bara interactivă de umerașe"
        >
          {/* Minimalist Section Header + 4 Category Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3.5 sm:gap-4">
            <div>
              <h1 className="font-serif text-2xl sm:text-4xl font-bold tracking-tight text-[#141413]">
                {activeCategory === 'paltoane-barbati' && 'Paltoane / Jachete Bărbați'}
                {activeCategory === 'costume-barbati' && 'Costume Bărbați'}
                {activeCategory === 'paltoane-femei' && 'Paltoane / Jachete Femei'}
                {activeCategory === 'toate' && 'Toată Colecția PIT YES'}
              </h1>
            </div>

            {visibleCategoryCounts.toate > 0 && (
              <div
                className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 p-1 bg-[#E0DDD5] rounded-2xl w-full sm:w-auto self-start lg:self-auto"
                role="tablist"
                aria-label="Filtrează categoriile PIT YES"
              >
                {visibleCategoryCounts['paltoane-barbati'] > 0 && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCategory === 'paltoane-barbati'}
                    onClick={() => handleSelectCategory('paltoane-barbati')}
                    className={`px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-semibold rounded-xl transition-colors cursor-pointer text-center whitespace-nowrap shrink-0 ${
                      activeCategory === 'paltoane-barbati'
                        ? 'bg-[#141413] text-white shadow-xs'
                        : 'text-[#575551] hover:text-[#141413]'
                    }`}
                  >
                    <span className="sm:hidden">
                      Paltoane Bărbați ({visibleCategoryCounts['paltoane-barbati']})
                    </span>
                    <span className="hidden sm:inline">
                      Paltoane / Jachete Bărbați ({visibleCategoryCounts['paltoane-barbati']})
                    </span>
                  </button>
                )}
                {visibleCategoryCounts['costume-barbati'] > 0 && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCategory === 'costume-barbati'}
                    onClick={() => handleSelectCategory('costume-barbati')}
                    className={`px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-semibold rounded-xl transition-colors cursor-pointer text-center whitespace-nowrap shrink-0 ${
                      activeCategory === 'costume-barbati'
                        ? 'bg-[#141413] text-white shadow-xs'
                        : 'text-[#575551] hover:text-[#141413]'
                    }`}
                  >
                    Costume Bărbați ({visibleCategoryCounts['costume-barbati']})
                  </button>
                )}
                {visibleCategoryCounts['paltoane-femei'] > 0 && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCategory === 'paltoane-femei'}
                    onClick={() => handleSelectCategory('paltoane-femei')}
                    className={`px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-semibold rounded-xl transition-colors cursor-pointer text-center whitespace-nowrap shrink-0 ${
                      activeCategory === 'paltoane-femei'
                        ? 'bg-[#141413] text-white shadow-xs'
                        : 'text-[#575551] hover:text-[#141413]'
                    }`}
                  >
                    <span className="sm:hidden">
                      Paltoane Femei ({visibleCategoryCounts['paltoane-femei']})
                    </span>
                    <span className="hidden sm:inline">
                      Paltoane / Jachete Femei ({visibleCategoryCounts['paltoane-femei']})
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === 'toate'}
                  onClick={() => handleSelectCategory('toate')}
                  className={`px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-semibold rounded-xl transition-colors cursor-pointer text-center whitespace-nowrap shrink-0 ${
                    activeCategory === 'toate'
                      ? 'bg-[#141413] text-white shadow-xs'
                      : 'text-[#575551] hover:text-[#141413]'
                  }`}
                >
                  Toate Modelele ({visibleCategoryCounts.toate})
                </button>
              </div>
            )}
          </div>

          {/* Quick Model Pills for Current Category (when > 4 models in category, e.g., Costume Bărbați or Paltoane Femei) */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 border-b border-[#141413]/10 pb-3">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {filteredProducts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenProductFocus(item)}
                  className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium rounded-lg bg-[#E4E1D9] hover:bg-[#141413] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{item.name}</span>
                  <span className="ml-1 font-mono text-[10px] sm:text-[11px] opacity-75">
                    ({item.sizeRangeLabel})
                  </span>
                </button>
              ))}
            </div>

            {filteredProducts.length > itemsPerRack && (
              <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setRackPage((p) => (p - 1 + filteredProducts.length) % filteredProducts.length)
                  }
                  className="px-2.5 sm:px-3 py-2 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg border border-[#141413]/15 bg-[#F6F4F0]/60 sm:bg-transparent hover:bg-[#141413] hover:text-white transition-colors cursor-pointer whitespace-nowrap text-center"
                >
                  ← Umerașele Anterioare
                </button>
                <button
                  type="button"
                  onClick={() => setRackPage((p) => (p + 1) % filteredProducts.length)}
                  className="px-2.5 sm:px-3 py-2 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg border border-[#141413]/15 bg-[#F6F4F0]/60 sm:bg-transparent hover:bg-[#141413] hover:text-white transition-colors cursor-pointer whitespace-nowrap text-center"
                >
                  Următoarele Umerașe →
                </button>
              </div>
            )}
          </div>

          {/* Horizontal Steel Rack Bar + Hanging Garments */}
          <div className="relative w-full pt-1 sm:pt-2">
            {filteredProducts.length > itemsPerRack && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setRackPage((p) => (p - 1 + filteredProducts.length) % filteredProducts.length)
                  }
                  aria-label="Rotește bara la stânga"
                  className="hidden sm:flex absolute -left-4 lg:-left-6 top-[44%] -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#F6F4F0] border border-[#141413]/15 items-center justify-center text-[#141413] hover:bg-[#141413] hover:text-white shadow-sm transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setRackPage((p) => (p + 1) % filteredProducts.length)}
                  aria-label="Rotește bara la dreapta"
                  className="hidden sm:flex absolute -right-4 lg:-right-6 top-[44%] -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#F6F4F0] border border-[#141413]/15 items-center justify-center text-[#141413] hover:bg-[#141413] hover:text-white shadow-sm transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}

            {/* Continuous Horizontal Rack Line on Desktop/Tablet */}
            <div
              className="hidden sm:block absolute left-2 right-2 top-[25px] h-[2px] bg-[#141413] z-10 pointer-events-none"
              aria-hidden="true"
            >
              <div className="w-[2px] h-4 bg-[#141413] absolute left-0 -top-[7px]" />
              <div className="w-[2px] h-4 bg-[#141413] absolute right-0 -top-[7px]" />
            </div>

            {visibleRackProducts.length === 0 ? (
              <div className="py-16 px-6 text-center rounded-3xl border border-dashed border-[#141413]/20 bg-[#F6F4F0]/70 space-y-2">
                <p className="font-serif text-2xl font-bold text-[#141413]">
                  Colecția este în curs de actualizare
                </p>
                <p className="text-sm text-[#575551]">
                  Momentan nu există modele active în această categorie. Revino în curând.
                </p>
              </div>
            ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3.5 gap-y-7 sm:gap-7">
              {visibleRackProducts.map((product) => {
                const selectedColorId = rackSelectedColors[product.id];
                const activeColor =
                  product.colors.find((c) => c.id === selectedColorId) || product.colors[0];

                return (
                  <article key={product.id} className="group flex flex-col justify-between relative min-w-0">
                    <div
                      className="sm:hidden w-full h-[2px] bg-[#141413] relative top-[14px] z-10"
                      aria-hidden="true"
                    />

                    <button
                      type="button"
                      onClick={() => handleOpenProductFocus(product, activeColor)}
                      aria-label={`Deschide ${product.name} în prim-plan`}
                      className="hanger-pivot relative w-full h-[225px] sm:h-[390px] flex items-start justify-center cursor-pointer focus:outline-none group"
                    >
                      <GarmentHangerSvg
                        style={product.style}
                        color={activeColor}
                        side="fata"
                        className="w-full h-full max-w-[175px] sm:max-w-[275px] transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </button>

                    {/* Clean Editorial Item Footer (no dark box) */}
                    <div className="pt-2.5 sm:pt-3 border-t border-[#141413]/12 flex flex-col gap-1.5">
                      {/* Model Name + Circular Color Swatches */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenProductFocus(product, activeColor)}
                          className="text-left font-serif text-base sm:text-xl font-bold text-[#141413] group-hover:text-[#D91C24] transition-colors cursor-pointer truncate leading-tight"
                        >
                          {product.name}
                        </button>

                        {product.colors.length > 1 && (
                          <div
                            className="flex flex-wrap items-center sm:justify-end gap-1.5 shrink-0"
                            role="group"
                            aria-label={`Culori disponibile pentru ${product.name}`}
                          >
                            {product.colors.map((c) => {
                              const isSelected = c.id === activeColor.id;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setRackSelectedColors((prev) => ({
                                      ...prev,
                                      [product.id]: c.id,
                                    }));
                                  }}
                                  aria-label={`Selectează culoarea ${c.name} pentru ${product.name}`}
                                  aria-pressed={isSelected}
                                  title={c.name}
                                  className={`w-[18px] h-[18px] rounded-full transition-all cursor-pointer flex items-center justify-center ${
                                    isSelected
                                      ? 'ring-2 ring-[#141413] ring-offset-1 sm:ring-offset-2 ring-offset-[#ECEAE4] scale-110'
                                      : 'opacity-85 hover:opacity-100 hover:scale-105 ring-1 ring-[#141413]/20'
                                  }`}
                                  style={{ backgroundColor: c.fabricHex }}
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Clean Prominent Price Row (no background box) */}
                      <button
                        type="button"
                        onClick={() => handleOpenProductFocus(product, activeColor)}
                        className="text-left flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 cursor-pointer focus:outline-none"
                      >
                        <span className="font-sans text-lg sm:text-[22px] font-normal text-[#141413] tracking-tight tabular-nums leading-none">
                          {formatRon(product.priceRon)}
                        </span>
                        <span className="font-sans font-medium text-[10px] sm:text-xs text-[#575551] whitespace-nowrap">
                          (TVA inclus)
                        </span>
                      </button>

                      {/* Availability / Size Range Micro-line */}
                      <div className="text-[11px] sm:text-xs text-[#575551] font-mono tabular-nums truncate">
                        {getTotalStockForColor(product, activeColor.id) === 0 ? (
                          <span className="text-[#D91C24] font-semibold">Stoc epuizat</span>
                        ) : (
                          <span>Mărimi {product.sizeRangeLabel}</span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            )}
          </div>
        </main>
      </div>

      {/* ==================== FULL MODERN WEBSITE FOOTER ==================== */}
      <footer
        className={`w-full border-t border-[#141413]/12 bg-[#E3E0D8] text-[#141413] transition-all duration-700 ease-out ${
          focusedProduct ? 'blur-md scale-[0.985] pointer-events-none select-none' : ''
        }`}
      >
        <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 pt-14 pb-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-[#141413]/10">
            {/* Column 1: PIT YES Logo & Brand Statement */}
            <div className="lg:col-span-4 flex flex-col items-start space-y-4">
              <a href="#top" aria-label="PIT YES Fashion — Înapoi sus" className="inline-block">
                <img
                  src="/PityesLogo.webp"
                  alt="PIT YES Fashion Logo"
                  className="h-20 sm:h-24 w-auto object-contain block"
                />
              </a>
              <p className="text-sm text-[#575551] max-w-sm leading-relaxed">
                Atelier și showroom de paltoane, jachete și costume sartoriale pentru femei și bărbați. Croiuri nobile prezentate direct pe umerașe.
              </p>
            </div>

            {/* Column 2: Categorii & Colecții */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-[#141413]">
                Colecții pe Umerașe
              </h3>
              <ul className="space-y-2.5 text-sm text-[#575551]">
                {visibleCategoryCounts['paltoane-femei'] > 0 && (
                  <li>
                    <a
                      href="#paltoane-femei"
                      onClick={(e) => {
                        e.preventDefault();
                        handleSelectCategory('paltoane-femei');
                        document.getElementById('rack')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="hover:text-[#D91C24] transition-colors"
                    >
                      Paltoane / Jachete Femei (34–56)
                    </a>
                  </li>
                )}
                {visibleCategoryCounts['paltoane-barbati'] > 0 && (
                  <li>
                    <a
                      href="#paltoane-barbati"
                      onClick={(e) => {
                        e.preventDefault();
                        handleSelectCategory('paltoane-barbati');
                        document.getElementById('rack')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="hover:text-[#D91C24] transition-colors"
                    >
                      Paltoane / Jachete Bărbați (46–62)
                    </a>
                  </li>
                )}
                {visibleCategoryCounts['costume-barbati'] > 0 && (
                  <li>
                    <a
                      href="#costume-barbati"
                      onClick={(e) => {
                        e.preventDefault();
                        handleSelectCategory('costume-barbati');
                        document.getElementById('rack')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="hover:text-[#D91C24] transition-colors"
                    >
                      Costume Bărbați & Veste (42–66)
                    </a>
                  </li>
                )}
                {visibleCategoryCounts.toate > 0 && (
                  <li>
                    <a
                      href="#toate"
                      onClick={(e) => {
                        e.preventDefault();
                        handleSelectCategory('toate');
                        document.getElementById('rack')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="hover:text-[#D91C24] transition-colors"
                    >
                      Toate Modelele PIT YES ({visibleCategoryCounts.toate})
                    </a>
                  </li>
                )}
              </ul>
            </div>

            {/* Column 3: Informații Utile & Servicii */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-[#141413]">
                Informații Utile
              </h3>
              <ul className="space-y-2.5 text-sm text-[#575551]">
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyModalSection('livrare-plata')}
                    className="hover:text-[#D91C24] transition-colors cursor-pointer text-left"
                  >
                    Livrare și Plată
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyModalSection('retur')}
                    className="hover:text-[#D91C24] transition-colors cursor-pointer text-left"
                  >
                    Politica de Retur
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setPolicyModalSection('confidentialitate')}
                    className="hover:text-[#D91C24] transition-colors cursor-pointer text-left"
                  >
                    Politică de Confidențialitate
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsContactOpen(true)}
                    className="hover:text-[#D91C24] transition-colors cursor-pointer text-left"
                  >
                    Contact & Date Firmă
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 4: Contact & Coș Rapid */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-[#141413]">
                Comenzi & Contact
              </h3>
              <div className="space-y-1.5 text-sm text-[#575551]">
                <p>Luni – Vineri: 09:00 – 18:00</p>
                <p>
                  <a
                    href="tel:0749297331"
                    className="font-mono text-[#141413] hover:text-[#D91C24] transition-colors"
                  >
                    0749297331
                  </a>
                </p>
                <p>
                  <a
                    href="mailto:miklosalexa96@gmail.com"
                    className="text-[#141413] hover:text-[#D91C24] transition-colors break-all"
                  >
                    miklosalexa96@gmail.com
                  </a>
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-[#141413] hover:bg-[#D91C24] rounded-full transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span className="font-mono tabular-nums">
                    VEZI COȘUL ({String(cartTotals.itemCount).padStart(2, '0')})
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Copyright Row with © Admin Dashboard Trigger */}
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#575551]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsAdminOpen(true)}
                aria-label="Deschide Admin Dashboard"
                className="bg-transparent border-0 p-0 m-0 text-xs text-[#575551] cursor-pointer focus:outline-none select-none"
              >
                ©
              </button>
              <span>{new Date().getFullYear()} PIT YES FASHION S.R.L. Toate drepturile rezervate.</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={() => setPolicyModalSection('livrare-plata')}
                className="hover:text-[#141413] transition-colors cursor-pointer"
              >
                Livrare și Plată
              </button>
              <button
                type="button"
                onClick={() => setPolicyModalSection('retur')}
                className="hover:text-[#141413] transition-colors cursor-pointer"
              >
                Politica de Retur
              </button>
              <button
                type="button"
                onClick={() => setPolicyModalSection('confidentialitate')}
                className="hover:text-[#141413] transition-colors cursor-pointer"
              >
                Politică de Confidențialitate
              </button>
              <button
                type="button"
                onClick={() => setIsContactOpen(true)}
                className="hover:text-[#141413] transition-colors cursor-pointer"
              >
                Contact
              </button>
              <a
                href="#top"
                className="hover:text-[#141413] transition-colors font-semibold"
              >
                Înapoi Sus ↑
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* ZOOMED FOREGROUND PRODUCT OVERLAY */}
      <AnimatePresence>
        {focusedProduct && (
          <ProductFocusModal
            key="product-focus-modal"
            product={focusedProduct}
            totalCount={visibleProducts.length}
            initialColor={focusedColor}
            cartItems={cart}
            onClose={() => setFocusedProductId(null)}
            onNavigate={handleNavigateFocused}
            onAddToCart={handleAddToCart}
          />
        )}
      </AnimatePresence>

      {/* SLIDE-OVER SHOPPING BAG & CHECKOUT DRAWER */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        products={products}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onPlaceOrder={handlePlaceOrder}
        customerProfile={customerProfile}
        onOpenAccount={() => setIsAccountOpen(true)}
        externalConfirmedOrder={externalConfirmedOrder}
        onClearExternalConfirmedOrder={() => setExternalConfirmedOrder(null)}
      />

      {/* CUSTOMER ACCOUNT & LIVE ORDER STATUS TRACKING MODAL */}
      <AnimatePresence>
        {isAccountOpen && (
          <CustomerAccountModal
            key="customer-account-modal"
            isOpen={isAccountOpen}
            onClose={() => setIsAccountOpen(false)}
            customer={customerProfile}
            onCustomerChange={handleCustomerChange}
            orders={orders}
            isSuperadmin={isSuperadminEmail(customerProfile?.email, superadmins)}
            onOpenAdminDashboard={() => {
              setIsAccountOpen(false);
              setIsAdminOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      {/* INFORMAȚII UTILE: LIVRARE, PLATĂ, RETUR & CONFIDENȚIALITATE MODAL */}
      <AnimatePresence>
        {policyModalSection && (
          <PolicyModal
            key="policy-modal"
            initialSection={policyModalSection}
            onClose={() => setPolicyModalSection(null)}
          />
        )}
      </AnimatePresence>

      {/* CONTACT & DATE FIRMĂ PAGE MODAL */}
      <AnimatePresence>
        {isContactOpen && (
          <ContactModal
            key="contact-modal"
            onClose={() => setIsContactOpen(false)}
            onOpenPolicy={(section) => {
              setIsContactOpen(false);
              setPolicyModalSection(section);
            }}
          />
        )}
      </AnimatePresence>

      {/* ADMIN PANEL DASHBOARD (Triggered by clicking © in the Footer or from Superadmin account) */}
      {isAdminOpen && (
        <AdminDashboard
          products={products}
          orders={orders}
          superadmins={superadmins}
          currentCustomer={customerProfile}
          firebaseUser={firebaseUser}
          hasRemoteInventoryLoaded={hasRemoteInventoryLoaded}
          adminSaveError={adminSaveError}
          onClearAdminSaveError={() => setAdminSaveError(null)}
          onFirebaseUserRefreshed={(u) => setFirebaseUser(u)}
          onCustomerChange={handleCustomerChange}
          onAdminLogout={handleAdminLogout}
          onClose={() => setIsAdminOpen(false)}
          onUpdatePrice={handleAdminUpdatePrice}
          onUpdateSizeStock={handleAdminUpdateSizeStock}
          onSetAllSizesStock={handleAdminSetAllSizesStock}
          onSetSizeAvailability={handleAdminSetSizeAvailability}
          onSetAllSizesAvailable={handleAdminSetAllSizesAvailable}
          onToggleProductActive={handleAdminToggleProductActive}
          onSetCategoryProductsActive={handleAdminSetCategoryProductsActive}
          onToggleColorVisibility={handleAdminToggleColorVisibility}
          onUpdateOrderStatus={handleAdminUpdateOrderStatus}
          onDeleteOrder={handleAdminDeleteOrder}
        />
      )}
    </div>
  );
}
