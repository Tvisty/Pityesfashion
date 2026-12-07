import React, { useState, useMemo } from 'react';
import {
  X,
  User,
  Package,
  Clock,
  CheckCircle2,
  Truck,
  XCircle,
  LogOut,
  MapPin,
  Phone,
  Mail,
  Search,
  ShieldCheck,
  Sparkles,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { motion } from 'motion/react';
import { OrderRecord, OrderStatus, formatRon } from '../utils/shopLogic';
import {
  CustomerProfile,
  registerCustomerInDb,
  loginCustomerInDb,
  loginCustomerWithGoogleInDb,
  updateCustomerProfileInDb,
} from '../firebase';

interface CustomerAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: CustomerProfile | null;
  onCustomerChange: (profile: CustomerProfile | null) => void;
  orders: OrderRecord[];
  isSuperadmin?: boolean;
  onOpenAdminDashboard?: () => void;
}

const STATUS_STEPS: { key: Exclude<OrderStatus, 'anulata'>; label: string; desc: string }[] = [
  { key: 'noua', label: 'Plasată', desc: 'Înregistrată în atelier' },
  { key: 'confirmata', label: 'Confirmată', desc: 'Pregătită pe umeraș' },
  { key: 'expediata', label: 'Expediată', desc: 'Predată curierului' },
  { key: 'livrata', label: 'Livrată', desc: 'Comandă finalizată' },
];

function getStepIndex(status: OrderStatus): number {
  if (status === 'noua') return 0;
  if (status === 'confirmata') return 1;
  if (status === 'expediata') return 2;
  if (status === 'livrata') return 3;
  return -1;
}

export const CustomerAccountModal: React.FC<CustomerAccountModalProps> = ({
  isOpen,
  onClose,
  customer,
  onCustomerChange,
  orders,
  isSuperadmin = false,
  onOpenAdminDashboard,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'track'>('login');
  const [accountTab, setAccountTab] = useState<'orders' | 'profile'>('orders');

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Guest quick order lookup state
  const [trackQuery, setTrackQuery] = useState('');

  // Logged-in profile edit state
  const [editFullName, setEditFullName] = useState(customer?.fullName || '');
  const [editPhone, setEditPhone] = useState(customer?.phone || '');
  const [editCity, setEditCity] = useState(customer?.city || '');
  const [editAddress, setEditAddress] = useState(customer?.address || '');
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (customer) {
      setEditFullName(customer.fullName);
      setEditPhone(customer.phone);
      setEditCity(customer.city);
      setEditAddress(customer.address);
    }
  }, [customer]);

  const customerOrders = useMemo(() => {
    if (!customer) return [];
    const custEmail = (customer.email || '').trim().toLowerCase();
    const custPhoneDigits = (customer.phone || '').replace(/\D/g, '');

    return orders.filter((ord) => {
      const ordEmail = (ord.customer.email || '').trim().toLowerCase();
      const ordPhoneDigits = (ord.customer.phone || '').replace(/\D/g, '');
      const emailMatch = custEmail.length >= 3 && ordEmail === custEmail;
      const phoneMatch =
        custPhoneDigits.length >= 6 &&
        custPhoneDigits !== '0700000000' &&
        ordPhoneDigits === custPhoneDigits;
      return emailMatch || phoneMatch;
    });
  }, [customer, orders]);

  const trackedGuestOrders = useMemo(() => {
    const q = trackQuery.trim().toLowerCase();
    if (q.length < 3) return [];
    const qDigits = q.replace(/\D/g, '');
    return orders.filter((ord) => {
      const idMatch = ord.id.toLowerCase().includes(q.replace(/^#/, ''));
      const emailMatch =
        ord.customer.email && ord.customer.email.toLowerCase() === q;
      const phoneMatch =
        qDigits.length >= 6 && ord.customer.phone.replace(/\D/g, '').includes(qDigits);
      return idMatch || emailMatch || phoneMatch;
    });
  }, [trackQuery, orders]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!loginIdentifier.trim() || !loginPassword) {
      setErrorMsg('Te rugăm să introduci email-ul (sau telefonul) și parola.');
      return;
    }
    setIsLoading(true);
    try {
      const profile = await loginCustomerInDb(loginIdentifier, loginPassword);
      onCustomerChange(profile);
      setAccountTab('orders');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Eroare la autentificare.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (regFullName.trim().length < 3) {
      setErrorMsg('Te rugăm să introduci numele complet (minim 3 caractere).');
      return;
    }
    if (!regEmail.includes('@') || regEmail.trim().length < 5) {
      setErrorMsg('Te rugăm să introduci o adresă de email validă.');
      return;
    }
    if (regPhone.replace(/\D/g, '').length < 9) {
      setErrorMsg('Te rugăm să introduci un număr de telefon valid (ex: 07xx xxx xxx).');
      return;
    }
    if (regPassword.length < 4) {
      setErrorMsg('Parola trebuie să aibă cel puțin 4 caractere.');
      return;
    }

    setIsLoading(true);
    try {
      const profile = await registerCustomerInDb({
        fullName: regFullName,
        email: regEmail,
        phone: regPhone,
        city: regCity,
        address: regAddress,
        password: regPassword,
      });
      onCustomerChange(profile);
      setAccountTab('orders');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Eroare la crearea contului.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const profile = await loginCustomerWithGoogleInDb();
      onCustomerChange(profile);
      setAccountTab('orders');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Autentificarea cu Google a fost anulată sau a întâmpinat o eroare.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const updated = await updateCustomerProfileInDb(customer, {
        fullName: editFullName,
        phone: editPhone,
        city: editCity,
        address: editAddress,
      });
      onCustomerChange(updated);
      setProfileSavedMsg(true);
      setTimeout(() => setProfileSavedMsg(false), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Eroare la salvarea profilului.');
    } finally {
      setIsLoading(false);
    }
  };

  const renderOrderCard = (order: OrderRecord) => {
    const stepIdx = getStepIndex(order.status);
    const isCancelled = order.status === 'anulata';

    return (
      <article
        key={order.id}
        className="bg-[#F6F4F0] border border-[#141413]/12 rounded-2xl p-5 space-y-4 shadow-xs"
      >
        {/* Top Row: ID, Date, Status Badge */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#141413]/10">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3 py-1 rounded-lg bg-[#141413] text-white font-mono text-xs font-bold">
              #{order.id}
            </span>
            <span className="text-xs text-[#575551]">Plasată: {order.createdAt}</span>
          </div>

          <div>
            {isCancelled ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-900 border border-rose-300">
                <XCircle className="w-3.5 h-3.5" />
                <span>Comandă Anulată</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#141413]/8 text-[#141413] border border-[#141413]/15">
                {order.status === 'noua' && <Clock className="w-3.5 h-3.5 text-amber-700" />}
                {order.status === 'confirmata' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-700" />
                )}
                {order.status === 'expediata' && <Truck className="w-3.5 h-3.5 text-purple-700" />}
                {order.status === 'livrata' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                )}
                <span>
                  {order.status === 'noua' && 'Comandă Nouă — În prelucrare'}
                  {order.status === 'confirmata' && 'Confirmată de Atelier'}
                  {order.status === 'expediata' && 'Expediată prin Curier'}
                  {order.status === 'livrata' && 'Livrată & Finalizată'}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* 4-Step Visual Order Progress Bar */}
        {!isCancelled && (
          <div className="py-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {STATUS_STEPS.map((st, idx) => {
                const isDone = idx <= stepIdx;
                const isCurrent = idx === stepIdx;
                return (
                  <div
                    key={st.key}
                    className={`p-2.5 rounded-xl border transition-all ${
                      isCurrent
                        ? 'bg-[#141413] text-white border-[#141413] shadow-xs'
                        : isDone
                        ? 'bg-[#EAE7DF] text-[#141413] border-[#141413]/20'
                        : 'bg-[#ECEAE4]/60 text-[#78756F] border-[#141413]/8 opacity-70'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span
                        className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-mono ${
                          isCurrent
                            ? 'bg-[#D91C24] text-white'
                            : isDone
                            ? 'bg-[#141413] text-white'
                            : 'bg-[#141413]/15 text-[#575551]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span>{st.label}</span>
                    </div>
                    <p
                      className={`text-[11px] mt-1 leading-snug ${
                        isCurrent ? 'text-white/80' : 'text-[#575551]'
                      }`}
                    >
                      {st.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Ordered Items List */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#575551]">
            Piese Comandate ({order.items.length})
          </p>
          <div className="divide-y divide-[#141413]/8 bg-[#ECEAE4]/70 rounded-xl border border-[#141413]/10 overflow-hidden">
            {order.items.map((item, idx) => (
              <div
                key={`${order.id}-${item.productId}-${item.sizeCode}-${idx}`}
                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#141413] text-white font-mono text-[11px] font-bold flex items-center justify-center">
                    {item.quantity}x
                  </span>
                  <div>
                    <p className="font-bold text-[#141413]">{item.name}</p>
                    <p className="text-[11px] text-[#575551]">{item.categoryLabel}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {item.colorName && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F6F4F0] border border-[#141413]/12 text-[11px] font-medium">
                      {item.colorHex && (
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: item.colorHex }}
                        />
                      )}
                      <span>{item.colorName}</span>
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-md bg-[#E0DDD5] text-[#141413] font-semibold text-[11px]">
                    Mărimea {item.sizeLabel}
                  </span>
                  <span className="font-mono font-bold text-[#141413] tabular-nums">
                    {formatRon(item.priceRon * item.quantity)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer: Delivery & Total */}
        <div className="pt-2 border-t border-[#141413]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-[#575551] flex flex-wrap items-center gap-2">
            <span>
              Livrare: <strong className="text-[#141413]">{order.customer.city}</strong> —{' '}
              {order.customer.address}
            </span>
            <span>·</span>
            <span>
              {order.customer.paymentMethod === 'card'
                ? order.paymentStatus === 'platita'
                  ? 'Card Online Stripe (Plătită)'
                  : 'Plată Card Online'
                : 'Ramburs la Livrare'}
            </span>
          </div>
          <div className="font-mono text-sm font-bold text-[#141413]">
            Total: {formatRon(order.totalRon)}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-account-title"
    >
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-[#141413]/55 backdrop-blur-xs"
      />

      {/* Modal Window */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.25 }}
        className="relative z-10 w-full max-w-3xl max-h-[90vh] bg-[#ECEAE4] text-[#141413] border border-[#141413]/15 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Top Header */}
        <div className="px-6 py-4 bg-[#E4E1D9] border-b border-[#141413]/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-[#141413] text-white flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="customer-account-title"
                  className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#141413]"
                >
                  {customer ? `Salut, ${customer.fullName}` : 'Contul Meu & Starea Comenzii'}
                </h2>
                {customer && isSuperadmin && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#D91C24] text-white text-[10px] font-bold uppercase tracking-wider">
                    SUPERADMIN
                  </span>
                )}
              </div>
              <p className="text-xs text-[#575551]">
                {customer
                  ? `${customer.email} · Istoric comenzi și status în timp real`
                  : 'Opțional — creează cont sau autentifică-te pentru a urmări comenzile tale'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {customer && isSuperadmin && onOpenAdminDashboard && (
              <button
                type="button"
                onClick={onOpenAdminDashboard}
                className="px-3.5 py-1.5 rounded-xl bg-[#141413] hover:bg-[#D91C24] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#D91C24]" />
                <span>Admin Dashboard</span>
              </button>
            )}
            {customer && (
              <button
                type="button"
                onClick={() => onCustomerChange(null)}
                className="px-3 py-1.5 rounded-xl bg-[#F6F4F0] hover:bg-[#D91C24] text-[#141413] hover:text-white border border-[#141413]/15 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Deconectare</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Închide fereastra Contul Meu"
              className="w-9 h-9 rounded-full bg-[#F6F4F0] hover:bg-[#141413] text-[#141413] hover:text-white border border-[#141413]/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {!customer ? (
            <>
              {/* Reassuring Optional Notice */}
              <div className="p-3.5 rounded-2xl bg-[#F6F4F0] border border-[#141413]/12 flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-[#D91C24] shrink-0 mt-0.5" />
                <p className="text-xs text-[#575551] leading-relaxed">
                  <strong className="text-[#141413]">Nu este obligatoriu să ai cont</strong> pentru a
                  plasa o comandă pe PIT YES. Totuși, dacă îți creezi un cont cu același email sau
                  număr de telefon folosit la comandă, vezi oricând ce ai comandat și în ce stadiu
                  se află livrarea.
                </p>
              </div>

              {/* Auth Mode Switcher Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#E0DDD5] rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-[#141413] text-white shadow-xs'
                      : 'text-[#575551] hover:text-[#141413]'
                  }`}
                >
                  Autentificare
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-[#141413] text-white shadow-xs'
                      : 'text-[#575551] hover:text-[#141413]'
                  }`}
                >
                  Înregistrare Cont Nou
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('track');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    authTab === 'track'
                      ? 'bg-[#141413] text-white shadow-xs'
                      : 'text-[#575551] hover:text-[#141413]'
                  }`}
                >
                  Verifică fără Cont
                </button>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-900 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}

              {authTab === 'login' && (
                <div className="space-y-5">
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                          Email sau Telefon
                        </label>
                        <input
                          type="text"
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="exemplu@email.ro sau 07xx..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm focus:outline-none focus:border-[#141413]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                          Parolă
                        </label>
                        <input
                          type="password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm focus:outline-none focus:border-[#141413]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="px-6 py-3 rounded-xl bg-[#141413] hover:bg-[#D91C24] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{isLoading ? 'Se verifică...' : 'Intră în Cont'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={isLoading}
                        className="px-5 py-3 rounded-xl bg-[#F6F4F0] hover:bg-[#141413] text-[#141413] hover:text-white border border-[#141413]/20 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#D91C24]" />
                        <span>Continuă cu Google</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {authTab === 'register' && (
                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Nume și Prenume *
                      </label>
                      <input
                        type="text"
                        value={regFullName}
                        onChange={(e) => setRegFullName(e.target.value)}
                        placeholder="Ex: Elena Dumitrescu"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm focus:outline-none focus:border-[#141413]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Adresă de Email *
                      </label>
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="elena@exemplu.ro"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm focus:outline-none focus:border-[#141413]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Telefon (pentru asocierea comenzilor) *
                      </label>
                      <input
                        type="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="0744 218 930"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm focus:outline-none focus:border-[#141413]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Parolă Cont *
                      </label>
                      <input
                        type="password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minim 4 caractere"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm focus:outline-none focus:border-[#141413]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Oraș / Localitate (Opțional)
                      </label>
                      <input
                        type="text"
                        value={regCity}
                        onChange={(e) => setRegCity(e.target.value)}
                        placeholder="Ex: Cluj-Napoca"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm focus:outline-none focus:border-[#141413]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Adresă de Livrare (Opțional)
                      </label>
                      <input
                        type="text"
                        value={regAddress}
                        onChange={(e) => setRegAddress(e.target.value)}
                        placeholder="Strada, număr, bloc, ap."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm focus:outline-none focus:border-[#141413]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="px-6 py-3 rounded-xl bg-[#D91C24] hover:bg-[#141413] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span>{isLoading ? 'Se creează contul...' : 'Creează Contul Meu'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={isLoading}
                      className="px-5 py-3 rounded-xl bg-[#F6F4F0] hover:bg-[#141413] text-[#141413] hover:text-white border border-[#141413]/20 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#D91C24]" />
                      <span>Înregistrare cu Google</span>
                    </button>
                  </div>
                </form>
              )}

              {authTab === 'track' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                      Caută după Cod Comandă (#PY-...), Număr de Telefon sau Email
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#575551] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={trackQuery}
                        onChange={(e) => setTrackQuery(e.target.value)}
                        placeholder="Ex: PY-4821 sau 0744218930 sau email..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm focus:outline-none focus:border-[#141413]"
                      />
                    </div>
                  </div>

                  {trackQuery.trim().length >= 3 && (
                    <div className="space-y-3">
                      {trackedGuestOrders.length === 0 ? (
                        <div className="p-6 rounded-2xl bg-[#F6F4F0] border border-[#141413]/10 text-center text-xs text-[#575551]">
                          Nu am găsit nicio comandă pentru <strong>{trackQuery}</strong>. Verifică
                          numărul comenzii sau telefonul introdus la plasarea comenzii.
                        </div>
                      ) : (
                        trackedGuestOrders.map(renderOrderCard)
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            /* ==================== LOGGED IN CUSTOMER VIEW ==================== */
            <div className="space-y-5">
              {/* Sub-navigation: Comenzile Mele vs Datele Mele */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#141413]/10 pb-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountTab('orders')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      accountTab === 'orders'
                        ? 'bg-[#141413] text-white'
                        : 'bg-[#E0DDD5] text-[#575551] hover:text-[#141413]'
                    }`}
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Comenzile Mele ({customerOrders.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAccountTab('profile')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      accountTab === 'profile'
                        ? 'bg-[#141413] text-white'
                        : 'bg-[#E0DDD5] text-[#575551] hover:text-[#141413]'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Datele Mele de Livrare</span>
                  </button>
                </div>

                <div className="text-xs text-[#575551] flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    <span>{customer.phone}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" />
                    <span>{customer.email}</span>
                  </span>
                </div>
              </div>

              {accountTab === 'orders' ? (
                <div className="space-y-4">
                  {customerOrders.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-[#F6F4F0] border border-[#141413]/10 text-center space-y-2">
                      <Package className="w-8 h-8 text-[#575551] mx-auto" />
                      <h3 className="font-serif text-lg font-bold text-[#141413]">
                        Nu ai încă nicio comandă asociată acestui cont
                      </h3>
                      <p className="text-xs text-[#575551] max-w-md mx-auto">
                        Comenzile plasate cu email-ul <strong>{customer.email}</strong> sau cu
                        telefonul <strong>{customer.phone}</strong> vor apărea automat aici,
                        împreună cu starea livrării în timp real.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">{customerOrders.map(renderOrderCard)}</div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Nume și Prenume
                      </label>
                      <input
                        type="text"
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Telefon (pentru urmărirea comenzilor)
                      </label>
                      <input
                        type="tel"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Oraș / Localitate
                      </label>
                      <input
                        type="text"
                        value={editCity}
                        onChange={(e) => setEditCity(e.target.value)}
                        placeholder="Ex: București, Cluj-Napoca, Satu Mare..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#575551] mb-1.5">
                        Adresă Completă de Livrare
                      </label>
                      <input
                        type="text"
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder="Strada, număr, bloc, apartament"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F4F0] border border-[#141413]/15 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="px-6 py-2.5 rounded-xl bg-[#141413] hover:bg-[#D91C24] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      {isLoading ? 'Se salvează...' : 'Salvează Datele de Livrare'}
                    </button>
                    {profileSavedMsg && (
                      <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Datele au fost salvate și se vor completa automat la comandă!</span>
                      </span>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
