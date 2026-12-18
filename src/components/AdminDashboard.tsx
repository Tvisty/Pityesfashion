import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Package,
  ShoppingBag,
  Search,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Clock,
  Truck,
  XCircle,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Banknote,
  AlertTriangle,
  ShieldCheck,
  Lock,
  LogOut,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ProductItem,
  OrderRecord,
  OrderStatus,
  GarmentCategory,
  filterProductsByCategory,
  formatRon,
  getTotalProductStock,
  getTotalStockForColor,
  getSizesForColor,
  getVisibleColorsForProduct,
  isProductVisibleToCustomers,
  isSizeOrderable,
  parsePriceInput,
} from '../utils/shopLogic';
import { GarmentHangerSvg } from './GarmentHangerSvg';
import {
  CustomerProfile,
  SuperadminRecord,
  isSuperadminEmail,
  loginSuperadminWithEmailInDb,
  loginSuperadminWithGoogleInDb,
  sendSuperadminVerificationEmail,
  reloadCurrentAuthUser,
} from '../firebase';

interface AdminDashboardProps {
  products: ProductItem[];
  orders: OrderRecord[];
  superadmins: SuperadminRecord[];
  currentCustomer: CustomerProfile | null;
  firebaseUser: FirebaseUser | null;
  hasRemoteInventoryLoaded: boolean;
  adminSaveError: string | null;
  onClearAdminSaveError: () => void;
  onFirebaseUserRefreshed: (user: FirebaseUser | null) => void;
  onCustomerChange: (profile: CustomerProfile | null) => void;
  onAdminLogout: () => void;
  onClose: () => void;
  onUpdatePrice: (productId: string, newPriceRon: number) => void;
  onUpdateSizeStock: (productId: string, sizeCode: string, newStock: number, colorId: string) => void;
  onSetAllSizesStock: (productId: string, newStock: number, colorId?: string) => void;
  onSetSizeAvailability: (productId: string, sizeCode: string, inStock: boolean, colorId: string) => void;
  onSetAllSizesAvailable: (productId: string, colorId?: string) => void;
  onToggleProductActive: (productId: string, isActive: boolean) => void;
  onSetCategoryProductsActive: (category: GarmentCategory, isActive: boolean) => void;
  onToggleColorVisibility: (productId: string, colorId: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onDeleteOrder: (orderId: string) => void;
}

const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  noua: {
    label: 'Comandă Nouă',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  confirmata: {
    label: 'Confirmată',
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-300',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  expediata: {
    label: 'Expediată Curier',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
    icon: <Truck className="w-3.5 h-3.5" />,
  },
  livrata: {
    label: 'Livrată Finalizat',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  anulata: {
    label: 'Anulată',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  products,
  orders,
  superadmins,
  currentCustomer,
  firebaseUser,
  hasRemoteInventoryLoaded,
  adminSaveError,
  onClearAdminSaveError,
  onFirebaseUserRefreshed,
  onCustomerChange,
  onAdminLogout,
  onClose,
  onUpdatePrice,
  onUpdateSizeStock,
  onSetAllSizesStock,
  onSetSizeAvailability,
  onSetAllSizesAvailable,
  onToggleProductActive,
  onSetCategoryProductsActive,
  onToggleColorVisibility,
  onUpdateOrderStatus,
  onDeleteOrder,
}) => {
  const [activeTab, setActiveTab] = useState<'comenzi' | 'stocuri'>('comenzi');
  const [categoryFilter, setCategoryFilter] = useState<GarmentCategory>('toate');
  const [visibilityFilter, setVisibilityFilter] = useState<'toate' | 'active' | 'ascunse'>('toate');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'toate'>('toate');
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [selectedColorByProduct, setSelectedColorByProduct] = useState<Record<string, string>>({});

  // Superadmin Login & Verification state
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [verifyLoading, setVerifyLoading] = useState<boolean>(false);

  // Require real Firebase Auth superadmin session (localStorage alone can never grant Admin access)
  const isAuthenticatedSuperadmin = useMemo(
    () => Boolean(firebaseUser && isSuperadminEmail(firebaseUser.email, superadmins)),
    [firebaseUser, superadmins]
  );
  const isEmailVerified = Boolean(firebaseUser?.emailVerified);
  const canPersistAdminWrites =
    isAuthenticatedSuperadmin && isEmailVerified && hasRemoteInventoryLoaded;

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'anulata');
    const totalRevenueRon = activeOrders.reduce((acc, o) => acc + o.totalRon, 0);
    const newOrdersCount = orders.filter((o) => o.status === 'noua').length;
    const totalStockPieces = products.reduce((acc, p) => acc + getTotalProductStock(p), 0);
    const outOfStockSizesCount = products.reduce(
      (acc, p) =>
        acc +
        p.colors.reduce(
          (cAcc, c) =>
            cAcc + getSizesForColor(p, c.id).filter((s) => !isSizeOrderable(s)).length,
          0
        ),
      0
    );
    const activeModelsCount = products.filter((p) => isProductVisibleToCustomers(p)).length;
    const hiddenModelsCount = products.length - activeModelsCount;

    return {
      totalOrders: orders.length,
      newOrdersCount,
      totalRevenueRon,
      totalStockPieces,
      outOfStockSizesCount,
      activeModelsCount,
      hiddenModelsCount,
    };
  }, [orders, products]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (orderStatusFilter !== 'toate' && order.status !== orderStatusFilter) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        order.id.toLowerCase().includes(q) ||
        order.customer.fullName.toLowerCase().includes(q) ||
        order.customer.phone.toLowerCase().includes(q) ||
        order.customer.city.toLowerCase().includes(q) ||
        order.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [orders, orderStatusFilter, searchQuery]);

  const filteredProducts = useMemo(() => {
    const byCat = filterProductsByCategory(products, categoryFilter);
    const byVisibility = byCat.filter((p) => {
      const visible = isProductVisibleToCustomers(p);
      if (visibilityFilter === 'active') return visible;
      if (visibilityFilter === 'ascunse') return !visible;
      return true;
    });
    if (!searchQuery.trim()) return byVisibility;
    const q = searchQuery.toLowerCase();
    return byVisibility.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.sizeRangeLabel.toLowerCase().includes(q)
    );
  }, [products, categoryFilter, visibilityFilter, searchQuery]);

  const handlePriceCommit = (product: ProductItem, rawValue: string) => {
    if (!canPersistAdminWrites) return;
    const parsed = parsePriceInput(rawValue);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      onUpdatePrice(product.id, parsed);
      setSavedNoticeId(product.id);
      setTimeout(() => {
        setSavedNoticeId((prev) => (prev === product.id ? null : prev));
      }, 1500);
    }
    setPriceInputs((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });
  };

  const handleSendVerificationEmail = async () => {
    setVerifyNotice(null);
    setVerifyLoading(true);
    try {
      await sendSuperadminVerificationEmail();
      setVerifyNotice(
        'Emailul de verificare a fost trimis! Verifică inbox-ul (și folderul Spam), apasă pe link, apoi apasă „Am verificat — Reîncarcă”.'
      );
    } catch (err) {
      setVerifyNotice(
        err instanceof Error
          ? err.message
          : 'Nu s-a putut trimite emailul de verificare. Poți folosi și „Autentifică-te cu Google”.'
      );
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleReloadVerificationStatus = async () => {
    setVerifyNotice(null);
    setVerifyLoading(true);
    try {
      const refreshed = await reloadCurrentAuthUser();
      onFirebaseUserRefreshed(refreshed);
      if (refreshed?.emailVerified) {
        onClearAdminSaveError();
        setVerifyNotice(null);
      } else {
        setVerifyNotice(
          'Emailul nu apare încă verificat. Deschide link-ul din emailul primit sau conectează-te direct cu Google.'
        );
      }
    } catch {
      setVerifyNotice('Nu s-a putut reîmprospăta sesiunea. Încearcă din nou.');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleSuperadminEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!loginEmail.trim() || !loginPassword) {
      setLoginError('Te rugăm să introduci emailul de Superadmin și parola contului.');
      return;
    }
    setLoginLoading(true);
    try {
      const profile = await loginSuperadminWithEmailInDb(
        loginEmail,
        loginPassword,
        superadmins
      );
      onCustomerChange(profile);
      setLoginPassword('');
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Eroare la autentificarea Superadmin.'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSuperadminGoogleLogin = async () => {
    setLoginError(null);
    setLoginLoading(true);
    try {
      const profile = await loginSuperadminWithGoogleInDb(superadmins);
      onCustomerChange(profile);
      onClearAdminSaveError();
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'Autentificarea Google pentru Superadmin a fost oprită.'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  // ==================== SUPERADMIN LOGIN GATE ====================
  if (!isAuthenticatedSuperadmin) {
    return (
      <div
        className="fixed inset-0 z-50 bg-[#ECEAE4] text-[#141413] overflow-y-auto flex flex-col justify-between"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-title"
      >
        <header className="w-full border-b border-[#141413]/12 bg-[#ECEAE4]/95 backdrop-blur-md">
          <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src="/PityesLogo.webp"
                alt="PIT YES Fashion Logo"
                className="h-11 sm:h-12 w-auto object-contain block"
              />
              <div className="h-8 w-[1px] bg-[#141413]/15 hidden sm:block" />
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#D91C24] block">
                  Acces Securizat · PIT YES
                </span>
                <p className="font-serif text-lg sm:text-xl font-bold text-[#141413]">
                  Autentificare Superadmin
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-[#141413] hover:bg-[#D91C24] rounded-full transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Înapoi în Magazin</span>
            </button>
          </div>
        </header>

        <div className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="w-full max-w-md p-7 sm:p-9 rounded-3xl bg-[#F6F4F0] border border-[#141413]/15 shadow-xl space-y-6">
            <div className="space-y-2 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#141413] text-white flex items-center justify-center mx-auto shadow-sm">
                <ShieldCheck className="w-6 h-6 text-[#D91C24]" />
              </div>
              <span className="inline-block px-3 py-1 rounded-full bg-[#141413]/8 text-[10px] font-bold uppercase tracking-[0.2em] text-[#141413]">
                Doar Conturi Superadmin
              </span>
              <h1
                id="admin-login-title"
                className="font-serif text-2xl sm:text-3xl font-bold text-[#141413]"
              >
                Admin Dashboard Login
              </h1>
              <p className="text-xs text-[#575551] leading-relaxed">
                Introdu emailul de Superadmin și parola contului tău pentru a gestiona stocurile,
                prețurile și comenzile reale din Firestore.
              </p>
            </div>

            {firebaseUser && !isSuperadminEmail(firebaseUser.email, superadmins) && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Cont fără acces de Superadmin</p>
                  <p className="mt-0.5">
                    Ești conectat ca <strong>{firebaseUser.email}</strong>, care este un cont de
                    client. Autentifică-te mai jos cu un cont de Superadmin.
                  </p>
                </div>
              </div>
            )}

            {!firebaseUser && currentCustomer && isSuperadminEmail(currentCustomer.email, superadmins) && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Reconectare securizată necesară</p>
                  <p className="mt-0.5">
                    Pentru protecția prețurilor și stocurilor, panoul Admin necesită autentificare
                    activă cu Google sau email și parolă.
                  </p>
                </div>
              </div>
            )}

            {loginError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-semibold flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[#D91C24] shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleSuperadminEmailLogin} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                  Email Superadmin
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#575551] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="ex: gleczfalvi@gmail.com"
                    className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#141413]/20 rounded-xl focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                  Parolă Cont Superadmin
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#575551] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Parola contului tău"
                    className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#141413]/20 rounded-xl focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3.5 px-6 rounded-full bg-[#141413] hover:bg-[#D91C24] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-[0.18em] transition-colors cursor-pointer shadow-sm"
              >
                {loginLoading ? 'Se verifică accesul...' : 'Intră în Admin Dashboard'}
              </button>
            </form>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-[#141413]/12 w-full" />
              <span className="bg-[#F6F4F0] px-3 text-[10px] font-bold uppercase tracking-widest text-[#575551]">
                sau
              </span>
              <div className="border-t border-[#141413]/12 w-full" />
            </div>

            <button
              type="button"
              onClick={handleSuperadminGoogleLogin}
              disabled={loginLoading}
              className="w-full py-3 px-5 rounded-full bg-white hover:bg-[#ECEAE3] border border-[#141413]/20 text-[#141413] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2.5"
            >
              <ShieldCheck className="w-4 h-4 text-[#D91C24]" />
              <span>Continuă cu Google (Superadmin)</span>
            </button>
          </div>
        </div>

        <footer className="w-full py-4 text-center text-[11px] text-[#575551] border-t border-[#141413]/10">
          PIT YES Sartorial Atelier · Acces exclusiv pentru Superadminii autorizați
        </footer>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#ECEAE4] text-[#141413] overflow-y-auto flex flex-col justify-between"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-dashboard-title"
    >
      {/* ==================== TOP ADMIN HEADER ==================== */}
      <header className="sticky top-0 z-30 bg-[#ECEAE4]/95 backdrop-blur-md border-b border-[#141413]/12">
        <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src="/PityesLogo.webp"
              alt="PIT YES Fashion Logo"
              className="h-11 sm:h-12 w-auto object-contain block"
            />
            <div className="h-8 w-[1px] bg-[#141413]/15 hidden sm:block" />
            <div>
              <div className="flex items-center gap-2">
                <h1
                  id="admin-dashboard-title"
                  className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#141413]"
                >
                  Admin Dashboard
                </h1>
                <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-[#D91C24] text-white">
                  SUPERADMIN
                </span>
              </div>
              <p className="text-xs text-[#575551]">
                Autentificat ca: <strong className="text-[#141413]">{firebaseUser?.email}</strong>
              </p>
            </div>
          </div>

          {/* Center Tabs: Comenzi vs Stocuri & Prețuri vs Superadmini */}
          <div
            className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#E0DDD4] border border-[#141413]/10"
            role="tablist"
            aria-label="Secțiuni Admin Dashboard"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'comenzi'}
              onClick={() => {
                setActiveTab('comenzi');
                setSearchQuery('');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'comenzi'
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'text-[#575551] hover:text-[#141413]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Comenzi ({orders.length})</span>
              {stats.newOrdersCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#D91C24] text-white text-[10px]">
                  {stats.newOrdersCount} noi
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'stocuri'}
              onClick={() => {
                setActiveTab('stocuri');
                setSearchQuery('');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'stocuri'
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'text-[#575551] hover:text-[#141413]'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>
                Modele & Stocuri ({stats.activeModelsCount}/{products.length})
              </span>
            </button>
          </div>

          {/* Right Actions: Logout & Back to Shop */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onAdminLogout}
              title="Deconectează contul de Superadmin"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#575551] hover:text-[#D91C24] bg-[#E2DFD7] hover:bg-[#D5D1C7] rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Deconectare</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-[#141413] hover:bg-[#D91C24] rounded-full transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Înapoi în Magazin</span>
            </button>
          </div>
        </div>
      </header>

      {/* ==================== MAIN DASHBOARD CONTENT ==================== */}
      <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 py-8 space-y-8 flex-1">
        {/* Email Verification Guard Banner */}
        {!isEmailVerified && (
          <div className="p-5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-bold text-sm text-amber-950">
                  Verificare email necesară pentru salvarea modificărilor
                </p>
                <p className="leading-relaxed">
                  Pentru a proteja prețurile și stocurile împotriva modificărilor neautorizate,
                  baza de date acceptă salvări doar de la conturi Superadmin cu email confirmat.
                  Poți confirma emailul <strong>{firebaseUser?.email}</strong> sau te poți conecta
                  instant cu Google.
                </p>
              </div>
            </div>
            {verifyNotice && (
              <p className="text-xs font-semibold text-amber-900 bg-amber-100/80 px-3.5 py-2 rounded-xl">
                {verifyNotice}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleSendVerificationEmail}
                disabled={verifyLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-[#141413] hover:bg-[#D91C24] disabled:opacity-50 text-white transition-colors cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Trimite Email de Verificare</span>
              </button>
              <button
                type="button"
                onClick={handleReloadVerificationStatus}
                disabled={verifyLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${verifyLoading ? 'animate-spin' : ''}`} />
                <span>Am verificat — Reîncarcă</span>
              </button>
              <button
                type="button"
                onClick={handleSuperadminGoogleLogin}
                disabled={loginLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Autentifică-te cu Google</span>
              </button>
            </div>
          </div>
        )}

        {/* Remote Sync Loading Notice */}
        {!hasRemoteInventoryLoaded && (
          <div className="p-4 rounded-2xl bg-[#F6F4F0] border border-[#141413]/15 text-xs text-[#575551] flex items-center gap-2.5">
            <RefreshCw className="w-4 h-4 animate-spin text-[#141413] shrink-0" />
            <span>Se încarcă prețurile și stocurile reale din baza de date...</span>
          </div>
        )}

        {/* Save Error Banner */}
        {adminSaveError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 text-xs flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#D91C24] shrink-0 mt-0.5" />
              <span className="font-semibold leading-relaxed">{adminSaveError}</span>
            </div>
            <button
              type="button"
              onClick={onClearAdminSaveError}
              className="text-xs font-bold text-[#D91C24] hover:underline shrink-0 cursor-pointer"
            >
              Închide
            </button>
          </div>
        )}

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-[#F6F4F0] border border-[#141413]/10 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#575551]">
              Total Comenzi
            </span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-serif text-3xl font-bold text-[#141413] tabular-nums">
                {stats.totalOrders}
              </span>
              <span className="text-xs font-semibold text-[#D91C24]">
                {stats.newOrdersCount} comenzi noi
              </span>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#F6F4F0] border border-[#141413]/10 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#575551]">
              Valoare Comenzi Active
            </span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-serif text-3xl font-bold text-[#141413] tabular-nums">
                {formatRon(stats.totalRevenueRon)}
              </span>
              <span className="text-xs text-emerald-800 font-semibold">Husă de Protecție Gratuită</span>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#F6F4F0] border border-[#141413]/10 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#575551]">
              Total Piese în Stoc
            </span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-serif text-3xl font-bold text-[#141413] tabular-nums">
                {stats.totalStockPieces} buc.
              </span>
              <span className="text-xs text-[#575551]">
                <strong className="text-emerald-800">{stats.activeModelsCount} active</strong>
                {stats.hiddenModelsCount > 0 ? (
                  <>
                    {' · '}
                    <strong className="text-[#D91C24]">{stats.hiddenModelsCount} ascunse</strong>
                  </>
                ) : (
                  ' · toate vizibile'
                )}
              </span>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#F6F4F0] border border-[#141413]/10 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#575551]">
              Mărimi cu Stoc Epuizat
            </span>
            <div className="mt-2 flex items-baseline justify-between">
              <span
                className={`font-serif text-3xl font-bold tabular-nums ${
                  stats.outOfStockSizesCount > 0 ? 'text-[#D91C24]' : 'text-emerald-800'
                }`}
              >
                {stats.outOfStockSizesCount}
              </span>
              <span className="text-xs text-[#575551]">
                {stats.outOfStockSizesCount === 0
                  ? 'Toate mărimile în stoc'
                  : 'Mărimi cu 0 bucăți'}
              </span>
            </div>
          </div>
        </div>

        {/* ==================== TAB 1: COMENZI ==================== */}
        {activeTab === 'comenzi' && (
          <section className="space-y-6" aria-label="Gestiune Comenzi">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#141413]/10">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'toate', label: `Toate (${orders.length})` },
                    { id: 'noua', label: 'Noi' },
                    { id: 'confirmata', label: 'Confirmate' },
                    { id: 'expediata', label: 'Expediate' },
                    { id: 'livrata', label: 'Livrate' },
                    { id: 'anulata', label: 'Anulate' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOrderStatusFilter(tab.id)}
                    className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                      orderStatusFilter === tab.id
                        ? 'bg-[#141413] text-white'
                        : 'bg-[#E2DFD7] text-[#575551] hover:text-[#141413]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Search Orders */}
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-[#575551] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Caută comandă, client, telefon, oraș..."
                  aria-label="Caută în comenzi"
                  className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#F6F4F0] border border-[#141413]/15 rounded-xl focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="p-12 rounded-3xl bg-[#F6F4F0] border border-[#141413]/10 text-center space-y-3">
                <ShoppingBag className="w-10 h-10 text-[#575551] mx-auto stroke-[1.5]" />
                <h2 className="font-serif text-2xl font-bold text-[#141413]">
                  Nicio comandă găsită
                </h2>
                <p className="text-xs text-[#575551] max-w-md mx-auto">
                  Comenzile plasate de clienți în coșul de cumpărături vor apărea automat în această listă.
                </p>
              </div>
            ) : (
              <fieldset disabled={!canPersistAdminWrites} className="space-y-4 disabled:opacity-65">
                {filteredOrders.map((order) => {
                  const statusMeta = ORDER_STATUS_META[order.status];
                  return (
                    <article
                      key={order.id}
                      className="p-6 rounded-3xl bg-[#F6F4F0] border border-[#141413]/12 shadow-xs space-y-5"
                    >
                      {/* Order Top Row */}
                      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#141413]/10">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="px-3 py-1 rounded-lg bg-[#141413] text-white text-xs font-bold tracking-wider">
                            #{order.id}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.icon}
                            <span>{statusMeta.label}</span>
                          </span>
                          <span className="text-xs text-[#575551] font-medium">
                            Plasată: {order.createdAt}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <label className="text-xs font-semibold text-[#575551] flex items-center gap-2">
                            <span>Schimbă status:</span>
                            <select
                              aria-label={`Status pentru comanda ${order.id}`}
                              value={order.status}
                              onChange={(e) =>
                                onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                              }
                              className="px-3 py-1.5 text-xs font-bold bg-white border border-[#141413]/20 rounded-xl text-[#141413] focus:outline-none focus:border-[#141413] cursor-pointer"
                            >
                              <option value="noua">Comandă Nouă</option>
                              <option value="confirmata">Confirmată</option>
                              <option value="expediata">Expediată Curier</option>
                              <option value="livrata">Livrată Finalizat</option>
                              <option value="anulata">Anulată</option>
                            </select>
                          </label>

                          <button
                            type="button"
                            onClick={() => onDeleteOrder(order.id)}
                            aria-label={`Șterge comanda ${order.id}`}
                            className="p-2 rounded-xl text-[#575551] hover:text-white hover:bg-[#D91C24] transition-colors cursor-pointer"
                            title="Șterge comanda"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Order Customer & Items Grid */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        {/* Customer Details */}
                        <div className="lg:col-span-5 p-4 rounded-2xl bg-[#ECEAE3] border border-[#141413]/8 space-y-2.5 text-xs">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#575551]">
                            Date Client & Livrare
                          </p>
                          <p className="font-serif text-lg font-bold text-[#141413]">
                            {order.customer.fullName}
                          </p>
                          <div className="space-y-1.5 text-[#141413]">
                            <p className="flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5 text-[#D91C24] shrink-0" />
                              <span className="font-semibold">{order.customer.phone}</span>
                            </p>
                            <p className="flex items-center gap-2">
                              <Mail className="w-3.5 h-3.5 text-[#575551] shrink-0" />
                              <span>{order.customer.email}</span>
                            </p>
                            <p className="flex items-start gap-2">
                              <MapPin className="w-3.5 h-3.5 text-[#575551] shrink-0 mt-0.5" />
                              <span>
                                <strong>{order.customer.city}</strong> — {order.customer.address}
                              </span>
                            </p>
                            <p className="flex flex-wrap items-center gap-2 pt-1">
                              {order.customer.paymentMethod === 'card' ? (
                                <>
                                  <CreditCard className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                                  <span className="font-semibold text-emerald-900">
                                    {order.paymentStatus === 'platita'
                                      ? 'Plătit cu Cardul (Stripe)'
                                      : 'Plată Card Online (Stripe)'}
                                  </span>
                                  {order.stripePaymentIntentId && (
                                    <span className="px-2 py-0.5 rounded bg-white/80 border border-[#141413]/15 font-mono text-[10px] text-[#575551]">
                                      {order.stripePaymentIntentId}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <>
                                  <Banknote className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                                  <span className="font-semibold text-amber-900">
                                    Plată Ramburs la Livrare
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        {/* Ordered Items Table */}
                        <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                          <div className="space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#575551]">
                              Piese Comandate ({order.items.reduce((s, i) => s + i.quantity, 0)})
                            </p>
                            <ul className="divide-y divide-[#141413]/10 rounded-2xl bg-white border border-[#141413]/10 overflow-hidden">
                              {order.items.map((item, idx) => (
                                <li
                                  key={`${order.id}-${item.productId}-${item.sizeCode}-${idx}`}
                                  className="px-4 py-3 flex items-center justify-between gap-4 text-xs"
                                >
                                  <div className="flex items-center gap-3">
                                    <span className="w-7 h-7 rounded-lg bg-[#141413] text-white font-bold flex items-center justify-center tabular-nums">
                                      {item.quantity}x
                                    </span>
                                    <div>
                                      <p className="font-serif text-base font-bold text-[#141413]">
                                        {item.name}
                                      </p>
                                      <p className="text-[#575551]">{item.categoryLabel}</p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2.5">
                                    {item.colorName && (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ECEAE3] font-bold text-[#141413]">
                                        {item.colorHex && (
                                          <span
                                            className="w-3 h-3 rounded-full ring-1 ring-[#141413]/25"
                                            style={{ backgroundColor: item.colorHex }}
                                          />
                                        )}
                                        <span>{item.colorName}</span>
                                      </span>
                                    )}
                                    <span className="px-2.5 py-1 rounded-lg bg-[#ECEAE3] font-bold text-[#141413]">
                                      Mărimea {item.sizeLabel}
                                    </span>
                                    <span className="font-bold text-sm text-[#141413] tabular-nums">
                                      {formatRon(item.priceRon * item.quantity)}
                                    </span>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="flex items-center justify-between pt-2 px-1">
                            <span className="text-xs text-[#575551]">
                              Transport:{' '}
                              <strong>
                                {order.shippingRon === 0
                                  ? 'GRATUIT (Husă de Protecție inclusă)'
                                  : `${formatRon(order.shippingRon)} (Husă de Protecție gratuită)`}
                              </strong>
                            </span>
                            <div className="flex items-baseline gap-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-[#575551]">
                                Total Comandă:
                              </span>
                              <span className="font-serif text-2xl font-bold text-[#141413] tabular-nums">
                                {formatRon(order.totalRon)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </fieldset>
            )}
          </section>
        )}

        {/* ==================== TAB 2: MODELE, STOCURI & PREȚURI ==================== */}
        {activeTab === 'stocuri' && (
          <section className="space-y-6" aria-label="Gestiune Modele, Stocuri și Prețuri">
            {/* Category Filter + Search */}
            <div className="space-y-3 pb-4 border-b border-[#141413]/10">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'toate', label: `Toate Modelele (${products.length})` },
                      { id: 'paltoane-femei', label: 'Paltoane / Jachete Femei (7)' },
                      { id: 'paltoane-barbati', label: 'Paltoane / Jachete Bărbați (4)' },
                      { id: 'costume-barbati', label: 'Costume Bărbați (5)' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                        categoryFilter === cat.id
                          ? 'bg-[#141413] text-white'
                          : 'bg-[#E2DFD7] text-[#575551] hover:text-[#141413]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-[#575551] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Caută model (ex: Delia, Antonia, Vera, Alex)..."
                    aria-label="Caută model în stocuri"
                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#F6F4F0] border border-[#141413]/15 rounded-xl focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              {/* Visibility Filter + Bulk Category Visibility Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#575551] mr-1">
                    Vizibilitate:
                  </span>
                  {(
                    [
                      { id: 'toate', label: `Toate (${products.length})` },
                      { id: 'active', label: `Active (${stats.activeModelsCount})` },
                      { id: 'ascunse', label: `Dezactivate (${stats.hiddenModelsCount})` },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVisibilityFilter(v.id)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                        visibilityFilter === v.id
                          ? 'bg-[#141413] text-white'
                          : 'bg-[#E2DFD7] text-[#575551] hover:text-[#141413]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!canPersistAdminWrites}
                    onClick={() => onSetCategoryProductsActive(categoryFilter, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-100 text-emerald-900 hover:bg-emerald-700 hover:text-white disabled:opacity-50 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>
                      {categoryFilter === 'toate'
                        ? 'Activează Toate Modelele'
                        : 'Activează Categoria'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!canPersistAdminWrites}
                    onClick={() => onSetCategoryProductsActive(categoryFilter, false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-100 text-rose-900 hover:bg-[#D91C24] hover:text-white disabled:opacity-50 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>
                      {categoryFilter === 'toate'
                        ? 'Dezactivează Toate Modelele'
                        : 'Dezactivează Categoria'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Product Inventory Cards */}
            {filteredProducts.length === 0 ? (
              <div className="p-10 rounded-3xl bg-[#F6F4F0] border border-[#141413]/10 text-center space-y-2">
                <EyeOff className="w-8 h-8 text-[#575551] mx-auto stroke-[1.5]" />
                <p className="font-serif text-xl font-bold text-[#141413]">
                  Niciun model nu corespunde filtrului selectat
                </p>
                <p className="text-xs text-[#575551]">
                  Schimbă filtrul de categorie sau vizibilitate pentru a vedea celelalte modele.
                </p>
              </div>
            ) : (
            <fieldset disabled={!canPersistAdminWrites} className="space-y-5 disabled:opacity-65">
              {filteredProducts.map((product) => {
                const totalStock = getTotalProductStock(product);
                const selectedColorId =
                  selectedColorByProduct[product.id] &&
                  product.colors.some((c) => c.id === selectedColorByProduct[product.id])
                    ? selectedColorByProduct[product.id]
                    : product.colors[0].id;
                const activeAdminColor =
                  product.colors.find((c) => c.id === selectedColorId) || product.colors[0];
                const activeColorSizes = getSizesForColor(product, activeAdminColor.id);
                const activeColorTotalStock = getTotalStockForColor(product, activeAdminColor.id);
                const outOfStockCount = activeColorSizes.filter((s) => !isSizeOrderable(s)).length;
                const isModelActive = product.isActive !== false;
                const visibleColors = getVisibleColorsForProduct(product);
                const isVisibleToClients = isProductVisibleToCustomers(product);
                const hiddenColorSet = new Set(product.hiddenColorIds ?? []);
                const currentPriceInput =
                  priceInputs[product.id] !== undefined
                    ? priceInputs[product.id]
                    : String(product.priceRon);

                return (
                  <article
                    key={product.id}
                    className={`p-6 rounded-3xl border shadow-xs space-y-5 transition-colors ${
                      isVisibleToClients
                        ? 'bg-[#F6F4F0] border-[#141413]/12'
                        : 'bg-[#E9E6DE] border-dashed border-[#141413]/30'
                    }`}
                  >
                    {/* Top Row: Thumbnail + Name + Visibility Switch + Price Editor + Bulk Stock Actions */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-[#141413]/10">
                      <div className="flex items-center gap-4">
                        <div
                          className={`w-20 h-24 rounded-2xl bg-[#ECEAE3] border border-[#141413]/10 p-1.5 shrink-0 flex items-center justify-center transition-opacity ${
                            isVisibleToClients ? '' : 'opacity-45 grayscale'
                          }`}
                        >
                          <GarmentHangerSvg
                            style={product.style}
                            color={activeAdminColor}
                            side="fata"
                            showHangerHook={false}
                            className="w-full h-full"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#D91C24]">
                              {product.categoryLabel}
                            </span>
                            <span className="text-xs text-[#575551]">
                              · Mărimi {product.sizeRangeLabel}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                isVisibleToClients
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                  : 'bg-[#141413] text-white border-[#141413]'
                              }`}
                            >
                              {isVisibleToClients ? (
                                <>
                                  <Eye className="w-3 h-3" />
                                  <span>Activ · Vizibil Clienților</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3 h-3" />
                                  <span>
                                    {!isModelActive
                                      ? 'Dezactivat · Ascuns de Clienți'
                                      : 'Ascuns · Toate Culorile Dezactivate'}
                                  </span>
                                </>
                              )}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#141413]">
                              {product.name}
                            </h2>
                            <button
                              type="button"
                              onClick={() => onToggleProductActive(product.id, !isModelActive)}
                              aria-pressed={!isModelActive}
                              aria-label={
                                isModelActive
                                  ? `Dezactivează modelul ${product.name}`
                                  : `Activează modelul ${product.name}`
                              }
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                                isModelActive
                                  ? 'bg-rose-100 text-rose-900 hover:bg-[#D91C24] hover:text-white'
                                  : 'bg-emerald-700 text-white hover:bg-emerald-800'
                              }`}
                            >
                              {isModelActive ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  <span>Dezactivează Model</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Activează Model</span>
                                </>
                              )}
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                            <span className="font-semibold text-[#141413]">
                              Stoc total model: <strong>{totalStock} buc.</strong>
                            </span>
                            {product.colors.length > 1 && (
                              <span className="text-[#575551]">
                                · Culoarea {activeAdminColor.name}:{' '}
                                <strong className="text-[#141413]">
                                  {activeColorTotalStock} buc.
                                </strong>
                              </span>
                            )}
                            {outOfStockCount > 0 ? (
                              <span className="inline-flex items-center gap-1 text-[#D91C24] font-bold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>
                                  {outOfStockCount} mărimi epuizate ({activeAdminColor.name})
                                </span>
                              </span>
                            ) : (
                              <span className="text-emerald-800 font-semibold">
                                Toate mărimile disponibile ({activeAdminColor.name})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Price Editor & Bulk Size Stock Controls */}
                      <div className="flex flex-wrap items-center gap-4">
                        {/* Price Input Box */}
                        <div className="p-3 rounded-2xl bg-[#ECEAE3] border border-[#141413]/12 flex items-center gap-3">
                          <div>
                            <label
                              htmlFor={`price-input-${product.id}`}
                              className="block text-[10px] font-bold uppercase tracking-wider text-[#575551]"
                            >
                              Preț Model (RON, TVA inclus)
                            </label>
                            <div className="mt-1 flex items-center gap-2">
                              <input
                                id={`price-input-${product.id}`}
                                type="text"
                                inputMode="decimal"
                                placeholder="ex: 699,99"
                                value={currentPriceInput}
                                onChange={(e) => {
                                  const cleaned = e.target.value.replace(/[^0-9.,]/g, '');
                                  setPriceInputs((prev) => ({
                                    ...prev,
                                    [product.id]: cleaned,
                                  }));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handlePriceCommit(product, currentPriceInput);
                                  }
                                }}
                                className="w-32 px-3 py-1.5 text-sm font-bold bg-white border border-[#141413]/20 rounded-xl text-[#141413] tabular-nums focus:outline-none focus:border-[#141413]"
                              />
                              <button
                                type="button"
                                onClick={() => handlePriceCommit(product, currentPriceInput)}
                                className="px-3.5 py-1.5 text-xs font-bold bg-[#141413] hover:bg-[#D91C24] text-white rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                              >
                                {savedNoticeId === product.id ? 'Salvat ✓' : 'Salvează Preț'}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Quick Bulk Stock Buttons for Selected Color */}
                        <div className="flex flex-col gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#575551] flex items-center gap-1.5">
                            <span>Stoc Rapid Culoarea:</span>
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-full ring-1 ring-[#141413]/30"
                              style={{ backgroundColor: activeAdminColor.fabricHex }}
                            />
                            <span className="text-[#141413]">{activeAdminColor.name}</span>
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onSetAllSizesStock(product.id, 1, activeAdminColor.id)
                              }
                              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-100 text-emerald-900 hover:bg-emerald-700 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              1 buc. / mărime
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSetAllSizesStock(product.id, 5, activeAdminColor.id)
                              }
                              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-[#E2DFD7] hover:bg-[#141413] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              5 buc. / mărime
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSetAllSizesStock(product.id, 10, activeAdminColor.id)
                              }
                              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-[#E2DFD7] hover:bg-[#141413] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              10 buc. / mărime
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSetAllSizesStock(product.id, 0, activeAdminColor.id)
                              }
                              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-100 text-rose-900 hover:bg-[#D91C24] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Epuizat (0)
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Per-Color Stock Selector Tabs & Visibility Controls */}
                    {product.colors.length > 1 && (
                      <div className="pb-4 border-b border-[#141413]/10 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#575551]">
                            Selectează Culoarea pentru Stocuri ({visibleColors.length}/{product.colors.length} vizibile clienților)
                          </p>
                          <span className="text-[11px] text-[#575551]">
                            Apasă pe o culoare pentru a-i edita stocul · Apasă pe ochi pentru a o ascunde/afișa
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {product.colors.map((c) => {
                            const isColorHidden = hiddenColorSet.has(c.id);
                            const isColorSelected = activeAdminColor.id === c.id;
                            const colorStockTotal = getTotalStockForColor(product, c.id);
                            return (
                              <div
                                key={c.id}
                                className={`inline-flex items-center rounded-xl border transition-all overflow-hidden ${
                                  isColorSelected
                                    ? 'bg-[#141413] text-white border-[#141413] shadow-sm'
                                    : isColorHidden
                                    ? 'bg-[#E4E1D9] border-dashed border-[#141413]/30 text-[#575551]'
                                    : 'bg-white border-[#141413]/15 text-[#141413] hover:border-[#141413]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedColorByProduct((prev) => ({
                                      ...prev,
                                      [product.id]: c.id,
                                    }))
                                  }
                                  aria-pressed={isColorSelected}
                                  aria-label={`Editează stocul pentru ${product.name} culoarea ${c.name}`}
                                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-bold cursor-pointer"
                                >
                                  <span
                                    className={`w-3.5 h-3.5 rounded-full shrink-0 ${
                                      isColorSelected
                                        ? 'ring-2 ring-white'
                                        : 'ring-1 ring-[#141413]/25'
                                    } ${isColorHidden ? 'opacity-45' : ''}`}
                                    style={{ backgroundColor: c.fabricHex }}
                                  />
                                  <span className={isColorHidden ? 'line-through opacity-75' : ''}>
                                    {c.name}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                                      isColorSelected
                                        ? colorStockTotal === 0
                                          ? 'bg-rose-500/30 text-rose-200'
                                          : 'bg-emerald-500/25 text-emerald-200'
                                        : colorStockTotal === 0
                                        ? 'bg-rose-100 text-[#D91C24]'
                                        : 'bg-emerald-100 text-emerald-900'
                                    }`}
                                  >
                                    {colorStockTotal} buc.
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onToggleColorVisibility(product.id, c.id)}
                                  title={
                                    isColorHidden
                                      ? `Arată culoarea ${c.name} clienților`
                                      : `Ascunde culoarea ${c.name} de clienți`
                                  }
                                  aria-label={
                                    isColorHidden
                                      ? `Activează culoarea ${c.name} pentru ${product.name}`
                                      : `Dezactivează culoarea ${c.name} pentru ${product.name}`
                                  }
                                  className={`px-2 py-2 border-l transition-colors cursor-pointer ${
                                    isColorSelected
                                      ? 'border-white/15 hover:bg-white/10'
                                      : 'border-[#141413]/10 hover:bg-[#ECEAE3]'
                                  }`}
                                >
                                  {isColorHidden ? (
                                    <EyeOff className="w-3.5 h-3.5 text-[#D91C24]" />
                                  ) : (
                                    <Eye
                                      className={`w-3.5 h-3.5 ${
                                        isColorSelected ? 'text-emerald-300' : 'text-emerald-700'
                                      }`}
                                    />
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Per-Size Stock Grid for the Selected Color (step by 2) */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#575551] flex items-center gap-2">
                          <span>Stoc pe Mărimi ({product.sizeRangeLabel} · din 2 în 2)</span>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141413] text-white text-[11px] font-bold normal-case tracking-normal">
                            <span
                              className="w-2.5 h-2.5 rounded-full ring-1 ring-white/80"
                              style={{ backgroundColor: activeAdminColor.fabricHex }}
                            />
                            <span>{activeAdminColor.name}</span>
                          </span>
                        </p>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2.5">
                        {activeColorSizes.map((sz) => {
                          const stockCount = sz.stock ?? 0;
                          const isOut = !isSizeOrderable(sz);

                          return (
                            <div
                              key={`${activeAdminColor.id}-${sz.code}`}
                              className={`p-3 rounded-2xl border transition-all flex flex-col justify-between gap-2 ${
                                isOut
                                  ? 'bg-rose-50/80 border-rose-300 text-rose-950'
                                  : 'bg-white border-[#141413]/12 text-[#141413]'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-[#575551]">
                                  Mărime
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                                    isOut
                                      ? 'bg-[#D91C24] text-white'
                                      : 'bg-[#141413] text-white'
                                  }`}
                                >
                                  {sz.label}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-1 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateSizeStock(
                                      product.id,
                                      sz.code,
                                      Math.max(0, stockCount - 1),
                                      activeAdminColor.id
                                    )
                                  }
                                  aria-label={`Scade stocul pentru ${product.name} ${activeAdminColor.name} mărimea ${sz.label}`}
                                  className="w-7 h-7 rounded-lg bg-[#ECEAE3] hover:bg-[#141413] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>

                                <input
                                  type="number"
                                  min={0}
                                  aria-label={`Stoc bucăți ${product.name} ${activeAdminColor.name} mărimea ${sz.label}`}
                                  value={stockCount}
                                  onChange={(e) =>
                                    onUpdateSizeStock(
                                      product.id,
                                      sz.code,
                                      Math.max(0, parseInt(e.target.value, 10) || 0),
                                      activeAdminColor.id
                                    )
                                  }
                                  className="w-11 text-center text-sm font-bold tabular-nums bg-transparent focus:outline-none"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateSizeStock(
                                      product.id,
                                      sz.code,
                                      stockCount + 1,
                                      activeAdminColor.id
                                    )
                                  }
                                  aria-label={`Crește stocul pentru ${product.name} ${activeAdminColor.name} mărimea ${sz.label}`}
                                  className="w-7 h-7 rounded-lg bg-[#ECEAE3] hover:bg-[#141413] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <div className="text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSetSizeAvailability(
                                      product.id,
                                      sz.code,
                                      isOut,
                                      activeAdminColor.id
                                    )
                                  }
                                  title={
                                    isOut
                                      ? 'Apasă pentru a marca disponibil'
                                      : 'Apasă pentru a marca epuizat'
                                  }
                                  className={`text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:underline ${
                                    isOut ? 'text-[#D91C24]' : 'text-emerald-800'
                                  }`}
                                >
                                  {isOut
                                    ? 'Stoc Epuizat'
                                    : `${stockCount} în stoc`}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </article>
                );
              })}
            </fieldset>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
