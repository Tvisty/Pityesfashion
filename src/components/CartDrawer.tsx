import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ShoppingBag,
  Truck,
  ShieldCheck,
  Sparkles,
  CreditCard,
  Lock,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { loadStripe, Stripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';
import {
  ProductItem,
  CartItem,
  CheckoutFormInput,
  OrderRecord,
  FREE_SHIPPING_THRESHOLD_RON,
  calculateCartTotals,
  formatRon,
  validateCheckoutForm,
  getAvailableStockForSize,
  getCartQuantityForProductSize,
  validateCartStock,
} from '../utils/shopLogic';
import { GarmentHangerSvg } from './GarmentHangerSvg';
import { CustomerProfile, verifyOrderStockInDb } from '../firebase';

export const PENDING_STRIPE_ORDER_KEY = 'pityes_pending_stripe_order_v1';

interface StripeConfigResponse {
  configured: boolean;
  hasSecretKey?: boolean;
  hasPublishableKey?: boolean;
  publishableKey: string | null;
  mode: 'live' | 'test' | null;
}

interface PendingStripeSession {
  clientSecret: string;
  paymentIntentId: string;
  orderId: string;
  totalRon: number;
  subtotalRon: number;
  shippingRon: number;
  draftOrder: OrderRecord;
}

interface StripeCardPaymentFormProps {
  orderId: string;
  totalRon: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerCity: string;
  onSuccess: (paymentIntentId: string) => Promise<void>;
}

const StripeCardPaymentForm: React.FC<StripeCardPaymentFormProps> = ({
  orderId,
  totalRon,
  customerName,
  customerEmail,
  customerPhone,
  customerCity,
  onSuccess,
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [elementReady, setElementReady] = useState(false);

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements || submitting) return;

    setSubmitting(true);
    setCardError(null);

    try {
      const returnUrl = `${window.location.origin}${window.location.pathname}`;
      const result = await stripe.confirmPayment({
        elements,
        redirect: 'if_required',
        confirmParams: {
          return_url: returnUrl,
          receipt_email: customerEmail || undefined,
        },
      });

      if (result.error) {
        setCardError(
          result.error.message ||
            'Plata nu a putut fi procesată. Verifică datele cardului și încearcă din nou.'
        );
        setSubmitting(false);
        return;
      }

      if (
        result.paymentIntent &&
        (result.paymentIntent.status === 'succeeded' ||
          result.paymentIntent.status === 'processing' ||
          result.paymentIntent.status === 'requires_capture')
      ) {
        await onSuccess(result.paymentIntent.id);
      } else {
        setCardError(
          `Plata necesită confirmare suplimentară (${result.paymentIntent?.status || 'necunoscut'}).`
        );
        setSubmitting(false);
      }
    } catch (err) {
      setCardError(
        err instanceof Error
          ? err.message
          : 'A apărut o eroare la comunicarea cu Stripe.'
      );
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handlePaySubmit} className="space-y-4">
      <div className="p-4 rounded-2xl bg-white border border-[#141413]/15 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-[#141413]/10 pb-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#141413]">
            <CreditCard className="w-4 h-4 text-[#D91C24]" />
            <span>Plată Securizată Stripe</span>
          </div>
          <span className="text-[11px] font-mono font-semibold text-[#575551]">
            #{orderId}
          </span>
        </div>

        {!elementReady && (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#575551]">
            <Loader2 className="w-4 h-4 animate-spin text-[#141413]" />
            <span>Se încarcă formularul securizat Stripe...</span>
          </div>
        )}

        <PaymentElement
          onReady={() => setElementReady(true)}
          options={{
            layout: 'tabs',
            defaultValues: {
              billingDetails: {
                name: customerName || undefined,
                email: customerEmail || undefined,
                phone: customerPhone || undefined,
                address: {
                  country: 'RO',
                  city: customerCity || undefined,
                },
              },
            },
          }}
        />
      </div>

      {cardError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-semibold flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-[#D91C24] shrink-0 mt-0.5" />
          <span>{cardError}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={!stripe || !elements || !elementReady || submitting}
        className="w-full py-4 px-6 bg-[#D91C24] hover:bg-[#B8141B] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-widest rounded-full flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap shadow-md"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Se procesează plata Stripe...</span>
          </>
        ) : (
          <>
            <Lock className="w-4 h-4" />
            <span>Plătește cu Cardul — {formatRon(totalRon)}</span>
          </>
        )}
      </button>
    </form>
  );
};

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  products: ProductItem[];
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onPlaceOrder?: (order: OrderRecord) => void;
  customerProfile?: CustomerProfile | null;
  onOpenAccount?: () => void;
  externalConfirmedOrder?: OrderRecord | null;
  onClearExternalConfirmedOrder?: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  products,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onPlaceOrder,
  customerProfile,
  onOpenAccount,
  externalConfirmedOrder,
  onClearExternalConfirmedOrder,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'stripe_payment' | 'confirmed'>('cart');
  const [orderId, setOrderId] = useState<string>('');
  const [confirmedSummary, setConfirmedSummary] = useState<{
    totalRon: number;
    customerName: string;
    city: string;
    itemCount: number;
    paymentMethod: 'card' | 'ramburs';
    stripePaymentIntentId?: string;
  } | null>(null);

  useEffect(() => {
    if (externalConfirmedOrder) {
      setOrderId(externalConfirmedOrder.id);
      setConfirmedSummary({
        totalRon: externalConfirmedOrder.totalRon,
        customerName: externalConfirmedOrder.customer.fullName,
        city: externalConfirmedOrder.customer.city,
        itemCount: externalConfirmedOrder.items.reduce((acc, i) => acc + i.quantity, 0),
        paymentMethod: externalConfirmedOrder.customer.paymentMethod,
        stripePaymentIntentId: externalConfirmedOrder.stripePaymentIntentId,
      });
      setStep('confirmed');
      onClearExternalConfirmedOrder?.();
    }
  }, [externalConfirmedOrder, onClearExternalConfirmedOrder]);

  const [stripeConfig, setStripeConfig] = useState<StripeConfigResponse>({
    configured: false,
    publishableKey: null,
    mode: null,
  });
  const [stripeLoading, setStripeLoading] = useState<boolean>(false);
  const [verifyingStock, setVerifyingStock] = useState<boolean>(false);
  const [stockError, setStockError] = useState<string | null>(null);
  const [stripeInitError, setStripeInitError] = useState<string | null>(null);
  const [pendingStripe, setPendingStripe] = useState<PendingStripeSession | null>(null);

  const stripePromise = useMemo<Promise<Stripe | null> | null>(() => {
    if (!stripeConfig.configured || !stripeConfig.publishableKey) return null;
    return loadStripe(stripeConfig.publishableKey);
  }, [stripeConfig.configured, stripeConfig.publishableKey]);

  useEffect(() => {
    let active = true;
    fetch('/api/stripe/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StripeConfigResponse | null) => {
        if (active && data && typeof data.configured === 'boolean') {
          setStripeConfig(data);
        }
      })
      .catch(() => {
        // Ignore network errors while checking Stripe configuration
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const [form, setForm] = useState<CheckoutFormInput>({
    fullName: customerProfile?.fullName || '',
    phone: customerProfile?.phone || '',
    email: customerProfile?.email || '',
    city: customerProfile?.city || '',
    address: customerProfile?.address || '',
    paymentMethod: 'card',
    notes: '',
  });

  useEffect(() => {
    if (customerProfile) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || customerProfile.fullName || '',
        phone: prev.phone || customerProfile.phone || '',
        email: prev.email || customerProfile.email || '',
        city: prev.city || customerProfile.city || '',
        address: prev.address || customerProfile.address || '',
      }));
    }
  }, [customerProfile]);

  const [errors, setErrors] = useState<Partial<Record<keyof CheckoutFormInput, string>>>({});

  const totals = calculateCartTotals(items);
  const stockValidation = useMemo(() => validateCartStock(items, products), [items, products]);
  const shippingProgressPct = Math.min(
    100,
    Math.round((totals.subtotalRon / FREE_SHIPPING_THRESHOLD_RON) * 100)
  );

  const buildOrderDraft = (
    newOrderId: string,
    paymentStatus: 'platita' | 'in_asteptare' | 'ramburs',
    stripePaymentIntentId?: string
  ): OrderRecord => {
    const nowStr = new Date().toLocaleString('ro-RO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    return {
      id: newOrderId,
      createdAt: nowStr,
      status: 'noua',
      customer: {
        ...form,
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        city: form.city.trim(),
        address: form.address.trim(),
      },
      items: items.map((item) => ({
        productId: item.productId,
        name: item.name,
        categoryLabel: item.categoryLabel,
        sizeCode: item.sizeCode,
        sizeLabel: item.sizeLabel,
        quantity: item.quantity,
        priceRon: item.priceRon,
        colorId: item.color.id,
        colorName: item.color.name,
        colorHex: item.color.fabricHex,
      })),
      subtotalRon: totals.subtotalRon,
      shippingRon: totals.shippingRon,
      totalRon: totals.totalRon,
      paymentStatus,
      ...(stripePaymentIntentId ? { stripePaymentIntentId } : {}),
    };
  };

  const finalizePlacedOrder = (order: OrderRecord) => {
    if (onPlaceOrder) {
      onPlaceOrder(order);
    }
    setOrderId(order.id);
    setConfirmedSummary({
      totalRon: order.totalRon,
      customerName: order.customer.fullName,
      city: order.customer.city,
      itemCount: order.items.reduce((acc, i) => acc + i.quantity, 0),
      paymentMethod: order.customer.paymentMethod,
      stripePaymentIntentId: order.stripePaymentIntentId,
    });
    setPendingStripe(null);
    try {
      sessionStorage.removeItem(PENDING_STRIPE_ORDER_KEY);
    } catch {
      // Ignore storage errors
    }
    onClearCart();
    setStep('confirmed');
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCheckoutForm(form);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setStripeInitError(null);
    setStockError(null);

    const localStockCheck = validateCartStock(items, products);
    if (!localStockCheck.valid) {
      setStockError(localStockCheck.issues[0] || 'Stoc insuficient pentru produsele din coș.');
      return;
    }

    setVerifyingStock(true);
    try {
      const dbStockCheck = await verifyOrderStockInDb(
        items.map((item) => ({
          productId: item.productId,
          name: item.name,
          categoryLabel: item.categoryLabel,
          sizeCode: item.sizeCode,
          sizeLabel: item.sizeLabel,
          quantity: item.quantity,
          priceRon: item.priceRon,
          colorId: item.color.id,
          colorName: item.color.name,
          colorHex: item.color.fabricHex,
        }))
      );
      if (!dbStockCheck.valid) {
        setStockError(
          dbStockCheck.error || 'Stocul s-a epuizat pentru unul dintre produsele selectate.'
        );
        return;
      }
    } finally {
      setVerifyingStock(false);
    }

    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const newOrderId = `PY-${randomCode}`;

    if (form.paymentMethod === 'ramburs') {
      const rambursOrder = buildOrderDraft(newOrderId, 'ramburs');
      finalizePlacedOrder(rambursOrder);
      return;
    }

    // Card Online via Stripe PaymentIntent
    setStripeLoading(true);
    try {
      const response = await fetch('/api/stripe/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: newOrderId,
          customer: {
            ...form,
            fullName: form.fullName.trim(),
            phone: form.phone.trim(),
            email: form.email.trim(),
            city: form.city.trim(),
            address: form.address.trim(),
          },
          items: items.map((item) => ({
            productId: item.productId,
            sizeCode: item.sizeCode,
            quantity: item.quantity,
            colorId: item.color.id,
            colorName: item.color.name,
          })),
        }),
      });

      const payload = (await response.json()) as {
        clientSecret?: string;
        paymentIntentId?: string;
        orderId?: string;
        subtotalRon?: number;
        shippingRon?: number;
        totalRon?: number;
        error?: string;
      };

      if (!response.ok || !payload.clientSecret || !payload.paymentIntentId) {
        setStripeInitError(
          payload.error || 'Nu am putut inițializa plata securizată Stripe.'
        );
        setStripeLoading(false);
        return;
      }

      const resolvedOrderId = payload.orderId || newOrderId;
      const draftOrder = buildOrderDraft(
        resolvedOrderId,
        'in_asteptare',
        payload.paymentIntentId
      );

      const sessionObj: PendingStripeSession = {
        clientSecret: payload.clientSecret,
        paymentIntentId: payload.paymentIntentId,
        orderId: resolvedOrderId,
        totalRon: payload.totalRon ?? totals.totalRon,
        subtotalRon: payload.subtotalRon ?? totals.subtotalRon,
        shippingRon: payload.shippingRon ?? totals.shippingRon,
        draftOrder,
      };

      try {
        sessionStorage.setItem(PENDING_STRIPE_ORDER_KEY, JSON.stringify(draftOrder));
      } catch {
        // Ignore storage errors
      }

      setPendingStripe(sessionObj);
      setStep('stripe_payment');
    } catch {
      setStripeInitError(
        'Eroare de conexiune la inițierea plății Stripe. Încearcă din nou.'
      );
    } finally {
      setStripeLoading(false);
    }
  };

  const handleStripePaymentSuccess = async (paymentIntentId: string) => {
    try {
      const verifyRes = await fetch('/api/stripe/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentIntentId }),
      });
      const verifyData = (await verifyRes.json()) as {
        verified?: boolean;
        error?: string;
      };

      if (!verifyRes.ok || !verifyData.verified) {
        throw new Error(
          verifyData.error || 'Confirmarea plății Stripe nu a putut fi verificată.'
        );
      }
    } catch (err) {
      setStripeInitError(
        err instanceof Error ? err.message : 'Verificarea plății Stripe a eșuat.'
      );
      return;
    }

    const baseDraft =
      pendingStripe?.draftOrder ||
      buildOrderDraft(`PY-${Math.floor(1000 + Math.random() * 9000)}`, 'platita', paymentIntentId);

    const paidOrder: OrderRecord = {
      ...baseDraft,
      status: 'confirmata',
      paymentStatus: 'platita',
      stripePaymentIntentId: paymentIntentId,
    };
    finalizePlacedOrder(paidOrder);
  };

  const handleCloseDrawer = () => {
    if (step === 'confirmed') {
      setStep('cart');
    } else if (step === 'stripe_payment') {
      setStep('checkout');
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-50 flex justify-end bg-[#141413]/45 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-drawer-title"
        >
          {/* Backdrop click to close */}
          <div className="flex-1" onClick={handleCloseDrawer} aria-hidden="true" />

          {/* Slide-Over Boutique Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-[470px] bg-[#F5F3EE] text-[#141413] h-full shadow-2xl border-l border-[#141413]/12 flex flex-col justify-between overflow-hidden"
          >
            {/* ==================== DRAWER HEADER ==================== */}
            <div className="px-6 pt-5 pb-4 border-b border-[#141413]/10 bg-[#ECEAE3]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {step === 'checkout' || step === 'stripe_payment' ? (
                    <button
                      type="button"
                      onClick={() => setStep(step === 'stripe_payment' ? 'checkout' : 'cart')}
                      aria-label={step === 'stripe_payment' ? 'Înapoi la datele de livrare' : 'Înapoi la coș'}
                      className="w-9 h-9 rounded-full bg-[#E0DDD4] hover:bg-[#141413] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#141413] text-white flex items-center justify-center shadow-xs">
                      <ShoppingBag className="w-4 h-4" />
                    </div>
                  )}

                  <div>
                    <div className="flex items-center gap-2">
                      <h2
                        id="cart-drawer-title"
                        className="font-serif text-2xl font-bold tracking-tight text-[#141413]"
                      >
                        {step === 'cart' && 'Coșul Tău'}
                        {step === 'checkout' && 'Date Livrare'}
                        {step === 'stripe_payment' && 'Plată cu Cardul'}
                        {step === 'confirmed' && 'Comandă Confirmată'}
                      </h2>
                      {step === 'cart' && (
                        <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-[#D91C24] text-white tabular-nums">
                          {totals.itemCount} {totals.itemCount === 1 ? 'piesă' : 'piese'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#575551]">
                      {step === 'cart' && 'Showroom & Atelier PIT YES'}
                      {step === 'checkout' && 'Expediere în husă sartorială de protecție'}
                      {step === 'stripe_payment' && 'Procesare criptată prin Stripe · RON'}
                      {step === 'confirmed' && 'Vă mulțumim pentru alegerea făcută'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  aria-label="Închide coșul"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider bg-[#E2DFD6] hover:bg-[#141413] hover:text-white rounded-full transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Închide</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* ==================== DRAWER BODY ==================== */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {step === 'cart' && (
                <>
                  {items.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-5">
                      <div className="w-20 h-20 rounded-full bg-[#EAE7DF] border border-[#141413]/10 flex items-center justify-center text-[#141413] shadow-inner">
                        <ShoppingBag className="w-8 h-8 stroke-[1.6]" />
                      </div>
                      <div className="space-y-2 max-w-xs">
                        <h3 className="font-serif text-3xl font-bold text-[#141413]">
                          Coșul este gol
                        </h3>
                        <p className="text-sm text-[#575551] leading-relaxed">
                          Alege un palton sau costum de pe bara de umerașe, selectează mărimea potrivită și adaugă-l în coș.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCloseDrawer}
                        className="px-6 py-3 text-xs font-bold uppercase tracking-widest bg-[#141413] text-white rounded-full hover:bg-[#D91C24] transition-colors cursor-pointer whitespace-nowrap shadow-sm"
                      >
                        Explorează Umerașele
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {/* Free Sartorial Delivery Progress Card */}
                      <div className="p-4 rounded-2xl bg-[#EAE7DF] border border-[#141413]/10 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 font-semibold text-[#141413]">
                            <Truck className="w-4 h-4 text-[#D91C24] shrink-0" />
                            {totals.qualifiesForFreeShipping ? (
                              <span>Livrare Gratuită + Husă de Protecție GRATUITĂ</span>
                            ) : (
                              <span>
                                Mai adaugă{' '}
                                <strong className="font-bold text-[#D91C24]">
                                  {formatRon(totals.remainingForFreeShippingRon)}
                                </strong>{' '}
                                pentru livrare gratuită · Husă de Protecție GRATUITĂ
                              </span>
                            )}
                          </div>
                          <span className="font-bold text-[#141413] tabular-nums">
                            {shippingProgressPct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#D6D2C7] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#141413] transition-all duration-500"
                            style={{ width: `${shippingProgressPct}%` }}
                          />
                        </div>
                      </div>

                      {/* Stock Issue Alert Banner in Cart */}
                      {!stockValidation.valid && stockValidation.issues.length > 0 && (
                        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-semibold space-y-1">
                          {stockValidation.issues.map((issue, idx) => (
                            <p key={idx} className="flex items-start gap-2">
                              <AlertCircle className="w-4 h-4 text-[#D91C24] shrink-0 mt-0.5" />
                              <span>{issue}</span>
                            </p>
                          ))}
                        </div>
                      )}

                      {/* Itemized Boutique Cards */}
                      <ul className="space-y-3.5">
                        {items.map((item) => {
                          const availableStock = getAvailableStockForSize(
                            products,
                            item.productId,
                            item.sizeCode,
                            item.color.id
                          );
                          const totalInCartForSize = getCartQuantityForProductSize(
                            items,
                            item.productId,
                            item.sizeCode,
                            item.color.id
                          );
                          const isAtStockLimit =
                            availableStock <= 0 || totalInCartForSize >= availableStock;

                          return (
                          <li
                            key={item.key}
                            className="group p-3.5 rounded-2xl bg-white/85 border border-[#141413]/10 shadow-xs hover:border-[#141413]/25 transition-all flex gap-4 items-center"
                          >
                            {/* Miniature Garment on Hanger */}
                            <div className="w-24 h-32 rounded-xl bg-[#ECEAE3] border border-[#141413]/8 p-1.5 shrink-0 flex items-center justify-center overflow-hidden">
                              <GarmentHangerSvg
                                style={item.style}
                                color={item.color}
                                side="fata"
                                showHangerHook={false}
                                className="w-full h-full"
                              />
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col justify-between h-32 py-0.5">
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#D91C24]">
                                      {item.categoryLabel}
                                    </p>
                                    <h3 className="font-serif text-xl font-bold text-[#141413] truncate">
                                      {item.name}
                                    </h3>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveItem(item.key)}
                                    aria-label={`Șterge ${item.name} din coș`}
                                    className="w-7 h-7 rounded-full text-[#575551] hover:text-white hover:bg-[#D91C24] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#ECEAE3] text-xs font-semibold text-[#141413]">
                                    <span>Mărimea {item.sizeLabel}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#ECEAE3] text-xs font-semibold text-[#141413]">
                                    <span
                                      className="w-3 h-3 rounded-full ring-1 ring-[#141413]/25 shrink-0"
                                      style={{ backgroundColor: item.color.fabricHex }}
                                    />
                                    <span>{item.color.name}</span>
                                  </span>
                                  {availableStock <= 0 ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-rose-100 text-[10px] font-bold text-[#D91C24]">
                                      Stoc epuizat
                                    </span>
                                  ) : isAtStockLimit ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 text-[10px] font-bold text-amber-900">
                                      Max {availableStock} buc.
                                    </span>
                                  ) : null}
                                </div>
                              </div>

                              <div className="pt-2 flex items-center justify-between border-t border-[#141413]/8">
                                {/* Sleek Pill Quantity Stepper */}
                                <div className="inline-flex items-center rounded-full border border-[#141413]/15 bg-[#F7F5F0] p-0.5">
                                  <button
                                    type="button"
                                    onClick={() => onUpdateQty(item.key, -1)}
                                    aria-label={`Scade cantitatea pentru ${item.name}`}
                                    className="w-7 h-7 rounded-full text-[#141413] hover:bg-[#141413] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="px-3 text-xs font-bold tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isAtStockLimit}
                                    onClick={() => onUpdateQty(item.key, 1)}
                                    aria-label={`Crește cantitatea pentru ${item.name}`}
                                    title={
                                      isAtStockLimit
                                        ? `Stoc maxim disponibil: ${availableStock} buc.`
                                        : 'Crește cantitatea'
                                    }
                                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                                      isAtStockLimit
                                        ? 'text-[#575551]/40 cursor-not-allowed'
                                        : 'text-[#141413] hover:bg-[#141413] hover:text-white cursor-pointer'
                                    }`}
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>

                                <span className="text-base font-bold text-[#141413] tabular-nums">
                                  {formatRon(item.priceRon * item.quantity)}
                                </span>
                              </div>
                            </div>
                          </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </>
              )}

              {step === 'checkout' && (
                <form
                  id="checkout-form"
                  onSubmit={handleSubmitOrder}
                  className="space-y-4"
                  noValidate
                >
                  {(stockError || (!stockValidation.valid && stockValidation.issues[0])) && (
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-semibold flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-[#D91C24] shrink-0 mt-0.5" />
                      <span>{stockError || stockValidation.issues[0]}</span>
                    </div>
                  )}
                  <div>
                    <label
                      htmlFor="checkout-fullName"
                      className="block text-xs font-bold uppercase tracking-wider text-[#141413] mb-1.5"
                    >
                      Nume și Prenume *
                    </label>
                    <input
                      id="checkout-fullName"
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="ex: Alexandru Ionescu"
                      className="w-full px-4 py-3 text-sm bg-white border border-[#141413]/18 rounded-xl focus:outline-none focus:border-[#141413]"
                    />
                    {errors.fullName && (
                      <p className="mt-1 text-xs text-[#D91C24] font-semibold">{errors.fullName}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="block text-xs font-bold uppercase tracking-wider text-[#141413] mb-1.5"
                      >
                        Telefon *
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="0722 123 456"
                        className="w-full px-4 py-3 text-sm bg-white border border-[#141413]/18 rounded-xl focus:outline-none focus:border-[#141413]"
                      />
                      {errors.phone && (
                        <p className="mt-1 text-xs text-[#D91C24] font-semibold">{errors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-email"
                        className="block text-xs font-bold uppercase tracking-wider text-[#141413] mb-1.5"
                      >
                        Email *
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="client@exemplu.ro"
                        className="w-full px-4 py-3 text-sm bg-white border border-[#141413]/18 rounded-xl focus:outline-none focus:border-[#141413]"
                      />
                      {errors.email && (
                        <p className="mt-1 text-xs text-[#D91C24] font-semibold">{errors.email}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-city"
                      className="block text-xs font-bold uppercase tracking-wider text-[#141413] mb-1.5"
                    >
                      Oraș / Localitate *
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="ex: București, Cluj-Napoca, Timișoara"
                      className="w-full px-4 py-3 text-sm bg-white border border-[#141413]/18 rounded-xl focus:outline-none focus:border-[#141413]"
                    />
                    {errors.city && (
                      <p className="mt-1 text-xs text-[#D91C24] font-semibold">{errors.city}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-address"
                      className="block text-xs font-bold uppercase tracking-wider text-[#141413] mb-1.5"
                    >
                      Adresă completă de livrare *
                    </label>
                    <input
                      id="checkout-address"
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="Stradă, număr, bloc, apartament"
                      className="w-full px-4 py-3 text-sm bg-white border border-[#141413]/18 rounded-xl focus:outline-none focus:border-[#141413]"
                    />
                    {errors.address && (
                      <p className="mt-1 text-xs text-[#D91C24] font-semibold">{errors.address}</p>
                    )}
                  </div>

                  <div>
                    <span className="block text-xs font-bold uppercase tracking-wider text-[#141413] mb-2">
                      Metodă de Plată
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setForm({ ...form, paymentMethod: 'card' });
                          setStripeInitError(null);
                        }}
                        className={`py-3 px-3 text-xs font-bold rounded-xl border transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          form.paymentMethod === 'card'
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-white text-[#141413] border-[#141413]/20'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5 shrink-0" />
                        <span>Card Stripe (0%)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setForm({ ...form, paymentMethod: 'ramburs' });
                          setStripeInitError(null);
                        }}
                        className={`py-3 px-3 text-xs font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                          form.paymentMethod === 'ramburs'
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-white text-[#141413] border-[#141413]/20'
                        }`}
                      >
                        Ramburs la Livrare
                      </button>
                    </div>

                    {form.paymentMethod === 'card' && (
                      <div className="mt-2.5 p-3 rounded-xl bg-[#EAE7DF] border border-[#141413]/12 text-[11px] text-[#575551] space-y-1.5">
                        <div className="flex items-center justify-between font-semibold text-[#141413]">
                          <span className="inline-flex items-center gap-1.5">
                            <Lock className="w-3 h-3 text-[#D91C24]" />
                            <span>Visa · Mastercard · Apple Pay · Google Pay</span>
                          </span>
                          <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-800">
                            Stripe
                          </span>
                        </div>
                        {!stripeConfig.configured && (
                          <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
                            {stripeConfig.hasSecretKey && !stripeConfig.hasPublishableKey ? (
                              <>
                                Cheia <code className="font-mono font-bold">STRIPE_SECRET_KEY</code>{' '}
                                este detectată, dar lipsește{' '}
                                <code className="font-mono font-bold">STRIPE_PUBLISHABLE_KEY</code>{' '}
                                (<code className="font-mono">pk_test_...</code>) în{' '}
                                <strong>Settings → Secrets</strong>.
                              </>
                            ) : !stripeConfig.hasSecretKey && stripeConfig.hasPublishableKey ? (
                              <>
                                Cheia{' '}
                                <code className="font-mono font-bold">STRIPE_PUBLISHABLE_KEY</code>{' '}
                                este detectată, dar lipsește{' '}
                                <code className="font-mono font-bold">STRIPE_SECRET_KEY</code> (
                                <code className="font-mono">sk_test_...</code>) în{' '}
                                <strong>Settings → Secrets</strong>.
                              </>
                            ) : (
                              <>
                                Integrarea Stripe este pregătită. Adaugă cheile{' '}
                                <code className="font-mono font-bold">STRIPE_SECRET_KEY</code> și{' '}
                                <code className="font-mono font-bold">STRIPE_PUBLISHABLE_KEY</code>{' '}
                                în <strong>Settings → Secrets</strong> (și reîncarcă previzualizarea
                                dacă tocmai le-ai salvat).
                              </>
                            )}
                          </p>
                        )}
                      </div>
                    )}

                    {stripeInitError && (
                      <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-semibold space-y-2">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-[#D91C24] shrink-0 mt-0.5" />
                          <span>{stripeInitError}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setForm({ ...form, paymentMethod: 'ramburs' });
                            setStripeInitError(null);
                          }}
                          className="text-[11px] font-bold underline text-[#141413] hover:text-[#D91C24] cursor-pointer"
                        >
                          Comută pe Ramburs la Livrare →
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              )}

              {step === 'stripe_payment' && pendingStripe && stripePromise && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#EAE7DF] border border-[#141413]/12 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#575551]">Beneficiar livrare:</span>
                      <span className="font-bold text-[#141413]">
                        {pendingStripe.draftOrder.customer.fullName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#575551]">Destinație:</span>
                      <span className="font-semibold text-[#141413]">
                        {pendingStripe.draftOrder.customer.city}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-[#141413]/10">
                      <span className="font-bold text-[#141413]">Total autorizat server:</span>
                      <span className="font-serif text-lg font-bold text-[#141413] tabular-nums">
                        {formatRon(pendingStripe.totalRon)}
                      </span>
                    </div>
                  </div>

                  <Elements
                    stripe={stripePromise}
                    options={{
                      clientSecret: pendingStripe.clientSecret,
                      locale: 'ro',
                      appearance: {
                        theme: 'stripe',
                        variables: {
                          colorPrimary: '#141413',
                          colorBackground: '#ffffff',
                          colorText: '#141413',
                          colorDanger: '#D91C24',
                          borderRadius: '12px',
                        },
                      },
                    }}
                  >
                    <StripeCardPaymentForm
                      orderId={pendingStripe.orderId}
                      totalRon={pendingStripe.totalRon}
                      customerName={pendingStripe.draftOrder.customer.fullName}
                      customerEmail={pendingStripe.draftOrder.customer.email}
                      customerPhone={pendingStripe.draftOrder.customer.phone}
                      customerCity={pendingStripe.draftOrder.customer.city}
                      onSuccess={handleStripePaymentSuccess}
                    />
                  </Elements>
                </div>
              )}

              {step === 'confirmed' && confirmedSummary && (
                <div className="py-10 text-center space-y-5">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto shadow-xs">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-[#D91C24] uppercase tracking-widest">
                      {confirmedSummary.paymentMethod === 'card'
                        ? `PLATĂ CARD CONFIRMATĂ · #${orderId}`
                        : `COMANDA #${orderId} ÎNREGISTRATĂ`}
                    </p>
                    <h3 className="font-serif text-3xl font-bold text-[#141413]">
                      Mulțumim, {confirmedSummary.customerName}!
                    </h3>
                    <p className="text-sm text-[#575551] max-w-xs mx-auto leading-relaxed">
                      Piesele tale PIT YES sunt pregătite pe umeraș în Husă de Protecție și vor fi expediate către {confirmedSummary.city}.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-white border border-[#141413]/10 text-left text-xs space-y-2.5 shadow-xs">
                    <div className="flex justify-between">
                      <span className="text-[#575551]">Număr piese:</span>
                      <span className="font-bold">{confirmedSummary.itemCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#575551]">Metodă de plată:</span>
                      <span className="font-semibold text-emerald-800">
                        {confirmedSummary.paymentMethod === 'card'
                          ? 'Card Online Stripe (Plătită)'
                          : 'Ramburs la Livrare'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#575551]">Husă de Protecție:</span>
                      <span className="font-semibold text-emerald-800">GRATUITĂ</span>
                    </div>
                    <div className="flex justify-between items-baseline pt-2.5 border-t border-[#141413]/10 text-base font-bold">
                      <span>Total Comandă:</span>
                      <span className="tabular-nums text-right">
                        {formatRon(confirmedSummary.totalRon)}{' '}
                        <span className="text-[11px] font-normal text-[#575551]">(TVA inclus)</span>
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {onOpenAccount && (
                      <button
                        type="button"
                        onClick={() => {
                          handleCloseDrawer();
                          onOpenAccount();
                        }}
                        className="w-full py-3.5 px-5 bg-[#D91C24] text-white text-xs font-bold uppercase tracking-widest rounded-full hover:bg-[#141413] transition-colors cursor-pointer"
                      >
                        Vezi Starea Comenzii în Contul Meu
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleCloseDrawer}
                      className="w-full py-3.5 px-5 bg-[#141413] text-white text-xs font-bold uppercase tracking-widest rounded-full hover:bg-[#D91C24] transition-colors cursor-pointer"
                    >
                      Înapoi în Showroom
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ==================== DRAWER FOOTER TOTALS & CTA ==================== */}
            {items.length > 0 && step !== 'confirmed' && step !== 'stripe_payment' && (
              <div className="p-6 bg-[#ECEAE3] border-t border-[#141413]/12 space-y-4">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-[#575551]">
                    <span>Subtotal ({totals.itemCount} {totals.itemCount === 1 ? 'piesă' : 'piese'})</span>
                    <span className="font-semibold text-[#141413] tabular-nums">
                      {formatRon(totals.subtotalRon)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#575551]">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#D91C24]" />
                      <span>Husă de Protecție</span>
                    </span>
                    <span className="font-bold text-emerald-800">GRATUITĂ</span>
                  </div>
                  <div className="flex justify-between text-[#575551]">
                    <span>Livrare prin Curier</span>
                    <span className="font-bold text-emerald-800 tabular-nums">
                      {totals.shippingRon === 0 ? 'GRATUITĂ' : formatRon(totals.shippingRon)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 pt-3 border-t border-[#141413]/12">
                    <span className="font-serif text-lg font-bold text-[#141413]">
                      Total de Plată
                    </span>
                    <span className="text-right">
                      <span className="font-serif text-2xl font-bold text-[#141413] tabular-nums">
                        {formatRon(totals.totalRon)}
                      </span>{' '}
                      <span className="text-[11px] font-sans font-medium text-[#575551] whitespace-nowrap">
                        (TVA inclus)
                      </span>
                    </span>
                  </div>
                </div>

                {step === 'cart' ? (
                  <button
                    key="btn-goto-checkout"
                    type="button"
                    disabled={!stockValidation.valid}
                    onClick={() => {
                      setErrors({});
                      setStripeInitError(null);
                      setStockError(null);
                      setStep('checkout');
                    }}
                    className="w-full py-4 px-6 bg-[#141413] hover:bg-[#D91C24] disabled:bg-[#CFCBC1] disabled:text-[#575551] disabled:cursor-not-allowed text-white text-xs font-bold uppercase tracking-widest rounded-full flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap shadow-md"
                  >
                    <span>
                      {stockValidation.valid ? 'Finalizează Comanda' : 'Verifică Stocul din Coș'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    key="btn-submit-checkout"
                    type="submit"
                    form="checkout-form"
                    disabled={stripeLoading || verifyingStock || !stockValidation.valid}
                    className="w-full py-4 px-6 bg-[#D91C24] hover:bg-[#B8141B] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold uppercase tracking-widest rounded-full flex items-center justify-center gap-2.5 transition-all cursor-pointer whitespace-nowrap shadow-md"
                  >
                    {verifyingStock ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Se verifică stocul disponibil...</span>
                      </>
                    ) : stripeLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Se inițiază plata Stripe...</span>
                      </>
                    ) : form.paymentMethod === 'card' ? (
                      <>
                        <CreditCard className="w-4 h-4" />
                        <span>Continuă la Plata Stripe — {formatRon(totals.totalRon)}</span>
                      </>
                    ) : (
                      <>
                        <span>Trimite Comanda — {formatRon(totals.totalRon)}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                )}

                <div className="flex items-center justify-center gap-2 text-[11px] text-[#575551]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#141413]" />
                  <span>Verificare colet la livrare & schimb de mărime gratuit</span>
                </div>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
