import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X, Check, ShoppingBag, ZoomIn, ZoomOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ProductItem,
  ColorVariant,
  SizeOption,
  CartItem,
  GarmentViewSide,
  formatRon,
  isSizeOrderable,
  getCartQuantityForProductSize,
  getSizesForColor,
  getTotalStockForColor,
} from '../utils/shopLogic';
import { GarmentHangerSvg } from './GarmentHangerSvg';

interface ProductFocusModalProps {
  product: ProductItem;
  totalCount: number;
  initialColor?: ColorVariant;
  cartItems?: CartItem[];
  onClose: () => void;
  onNavigate: (direction: 'prev' | 'next') => void;
  onAddToCart: (product: ProductItem, color: ColorVariant, size: SizeOption) => void;
}

export const ProductFocusModal: React.FC<ProductFocusModalProps> = ({
  product,
  totalCount,
  initialColor,
  cartItems = [],
  onClose,
  onNavigate,
  onAddToCart,
}) => {
  const modalScrollRef = useRef<HTMLDivElement>(null);
  const [selectedColor, setSelectedColor] = useState<ColorVariant>(
    initialColor || product.colors[0]
  );
  const activeColorSizes = getSizesForColor(product, selectedColor?.id);
  const firstAvailableSize =
    activeColorSizes.find((s) => isSizeOrderable(s)) || activeColorSizes[0];
  const [selectedSize, setSelectedSize] = useState<SizeOption>(firstAvailableSize);
  const [viewSide, setViewSide] = useState<GarmentViewSide>('fata');
  const [isExtraZoomed, setIsExtraZoomed] = useState<boolean>(false);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    const nextColor = initialColor || product.colors[0];
    setSelectedColor(nextColor);
    const nextSizes = getSizesForColor(product, nextColor?.id);
    const available = nextSizes.find((s) => isSizeOrderable(s)) || nextSizes[0];
    setSelectedSize(available);
    setViewSide('fata');
    setIsExtraZoomed(false);
    setJustAdded(false);
    if (modalScrollRef.current) {
      modalScrollRef.current.scrollTop = 0;
    }
  }, [product.id, initialColor?.id]);

  // Keep selectedSize in sync when switching color or when live stock updates
  useEffect(() => {
    const colorSizes = getSizesForColor(product, selectedColor?.id);
    const sameSize = colorSizes.find((s) => s.code === selectedSize?.code);
    if (sameSize && isSizeOrderable(sameSize)) {
      setSelectedSize(sameSize);
    } else {
      const firstAvail = colorSizes.find((s) => isSizeOrderable(s)) || sameSize || colorSizes[0];
      if (firstAvail) setSelectedSize(firstAvail);
    }
  }, [product, selectedColor?.id, selectedSize?.code]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onNavigate('prev');
      if (e.key === 'ArrowRight') onNavigate('next');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onNavigate]);

  const hasAnyOrderableSize = activeColorSizes.some((s) => isSizeOrderable(s));
  const isSelectedSizeAvailable = isSizeOrderable(selectedSize);
  const inCartForSelectedSize = selectedSize
    ? getCartQuantityForProductSize(cartItems, product.id, selectedSize.code, selectedColor?.id)
    : 0;
  const remainingCanAdd = isSelectedSizeAvailable
    ? Math.max(0, selectedSize.stock - inCartForSelectedSize)
    : 0;
  const canAddSelectedSize = isSelectedSizeAvailable && remainingCanAdd > 0;

  const handleBuy = () => {
    if (!canAddSelectedSize) return;
    onAddToCart(product, selectedColor, selectedSize);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <motion.div
      ref={modalScrollRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-40 block lg:flex lg:items-center lg:justify-center bg-[#ECEAE4]/96 backdrop-blur-2xl overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-product-title"
    >
      <div className="relative w-full max-w-[1580px] lg:min-h-[94vh] mx-auto flex flex-col justify-between px-4 sm:px-10 lg:px-16 pb-10 pt-3 sm:py-8">
        {/* Sticky Mobile & Desktop Top Bar */}
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="sticky top-0 lg:static z-30 flex items-center justify-between gap-2 py-2.5 px-2 -mx-2 sm:mx-0 sm:px-0 bg-[#ECEAE4]/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none border-b border-[#141413]/10 lg:border-none"
        >
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-[#141413] bg-[#E2DFD7] hover:bg-[#141413] hover:text-white rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            aria-label="Înapoi la bara de umerașe"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>Înapoi</span>
            <span className="hidden sm:inline">la Umerașe</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="inline-flex items-center rounded-xl border border-[#141413]/12 bg-[#E2DFD7] p-0.5 sm:p-1">
              <button
                type="button"
                onClick={() => onNavigate('prev')}
                aria-label="Produsul anterior"
                className="p-1.5 sm:p-2 text-[#141413] hover:bg-[#141413] hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <span className="px-2.5 sm:px-3.5 font-mono text-xs sm:text-sm font-semibold text-[#141413] tabular-nums">
                {product.index} / {String(totalCount).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('next')}
                aria-label="Produsul următor"
                className="p-1.5 sm:p-2 text-[#141413] hover:bg-[#141413] hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-[#141413] bg-[#E2DFD7] hover:bg-[#141413] hover:text-white rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Închide vizualizarea produsului"
            >
              <span>ÎNCHIDE</span>
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </motion.div>

        {/* Mobile Compact Title & Price Bar (Visible right above the photo on mobile screens) */}
        <div className="lg:hidden pt-3 pb-1 flex items-baseline justify-between gap-3 border-b border-[#141413]/10">
          <div>
            <span className="font-mono text-[10px] text-[#D91C24] font-bold uppercase tracking-widest block">
              {product.categoryLabel}
            </span>
            <p className="font-serif text-2xl font-bold text-[#141413] leading-tight">
              {product.name}
            </p>
          </div>
          <div className="text-right flex flex-col items-end gap-1">
            <p className="inline-flex items-baseline gap-1.5 px-3 py-1.5 rounded-xl bg-[#141413] text-white font-sans text-lg font-extrabold tracking-tight tabular-nums shadow-xs">
              <span>{formatRon(product.priceRon)}</span>
              <span className="text-[10px] font-medium text-white/80 whitespace-nowrap">
                (TVA inclus)
              </span>
            </p>
            <span className="text-[11px] text-[#575551] font-mono">
              Mărimi {product.sizeRangeLabel}
            </span>
          </div>
        </div>

        {/* Main 3-Column Showcase — Oversized Photo & Typography */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center my-auto py-3 sm:py-2">
          {/* LEFT: Large Editorial Model Info + Per-Model CM Size Chart */}
          <motion.div
            key={`info-${product.id}`}
            initial={{ opacity: 0, x: -24, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className={`${
              product.sizeChart ? 'lg:col-span-4' : 'lg:col-span-3'
            } flex flex-col justify-center space-y-3 sm:space-y-4 order-2 lg:order-1 text-center lg:text-left`}
          >
            <span className="hidden lg:block font-mono text-sm sm:text-base text-[#D91C24] font-bold uppercase tracking-widest">
              {product.categoryLabel}
            </span>

            <h2
              id="focus-product-title"
              className="hidden lg:block font-serif text-4xl sm:text-5xl font-bold text-[#141413] tracking-tight leading-[1.1]"
            >
              {product.name}
            </h2>

            <div className="hidden lg:block pt-1">
              <p className="inline-flex items-baseline flex-wrap gap-x-2.5 gap-y-0.5 px-4 py-2.5 rounded-2xl bg-[#141413] text-white shadow-sm">
                <span className="font-sans text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums leading-none">
                  {formatRon(product.priceRon)}
                </span>
                <span className="font-sans text-xs sm:text-sm font-medium text-white/80 whitespace-nowrap">
                  (TVA inclus)
                </span>
              </p>
            </div>

            <div className="pt-2 lg:pt-4 lg:border-t border-[#141413]/15 space-y-1.5 sm:space-y-2 text-xs sm:text-base text-[#575551]">
              <p>
                Grilă mărimi:{' '}
                <strong className="font-mono font-bold text-[#141413]">
                  {product.sizeRangeLabel}
                </strong>{' '}
                (din 2 în 2)
              </p>
              <p className="leading-relaxed">
                Material:{' '}
                <strong className="font-semibold text-[#141413]">
                  {product.composition}
                </strong>
              </p>
              <p className="leading-relaxed">
                Husă de Protecție:{' '}
                <strong className="font-semibold text-emerald-800">
                  Inclusă GRATUIT
                </strong>
              </p>
              {product.fitNote && (
                <p className="leading-relaxed">
                  Tipar:{' '}
                  <strong className="font-semibold text-[#D91C24]">
                    {product.fitNote}
                  </strong>
                </p>
              )}
            </div>

            {product.sizeChart && (
              <div className="pt-2 sm:pt-3 text-left">
                <div className="rounded-2xl bg-[#E4E1D9] border border-[#141413]/14 overflow-hidden shadow-xs">
                  <div className="px-3.5 py-2 bg-[#141413] text-white flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider">
                      Grilă Mărimi Model {product.name}
                    </span>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-white/80">
                      Dimensiuni în cm
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table
                      className="w-full text-[10px] sm:text-xs border-collapse"
                      aria-label={`Tabel dimensiuni în cm pentru modelul ${product.name}`}
                    >
                      <thead>
                        <tr className="border-b border-[#141413]/12 bg-[#DCD8CE]">
                          <th className="py-1.5 sm:py-2 px-1.5 sm:px-2 text-left font-bold uppercase tracking-wider text-[9px] sm:text-[10px] text-[#141413] whitespace-nowrap">
                            Mărime
                          </th>
                          {product.sizeChart.sizes.map((szCode) => {
                            const isCurrent = selectedSize?.code === szCode;
                            return (
                              <th
                                key={szCode}
                                onClick={() => {
                                  const match = activeColorSizes.find(
                                    (s) => s.code === szCode && isSizeOrderable(s)
                                  );
                                  if (match) setSelectedSize(match);
                                }}
                                className={`py-1.5 sm:py-2 px-0.5 sm:px-1.5 text-center font-mono font-bold tabular-nums cursor-pointer transition-colors ${
                                  isCurrent
                                    ? 'bg-[#D91C24] text-white'
                                    : 'text-[#141413] hover:bg-[#141413]/10'
                                }`}
                              >
                                {szCode}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#141413]/10 bg-[#F6F4F0]">
                        {product.sizeChart.rows.map((row) => (
                          <tr key={row.label} className="hover:bg-[#ECEAE3]/70 transition-colors">
                            <td className="py-1.5 sm:py-2 px-1.5 sm:px-2 font-bold text-[9px] sm:text-[11px] uppercase tracking-wide text-[#141413] whitespace-nowrap bg-[#ECEAE3]/50">
                              {row.label}
                            </td>
                            {product.sizeChart!.sizes.map((szCode) => {
                              const isCurrent = selectedSize?.code === szCode;
                              const val = row.valuesBySize[szCode];
                              return (
                                <td
                                  key={`${row.label}-${szCode}`}
                                  className={`py-1.5 sm:py-2 px-0.5 sm:px-1.5 text-center font-mono tabular-nums ${
                                    isCurrent
                                      ? 'bg-[#D91C24]/12 font-bold text-[#141413]'
                                      : 'text-[#575551] font-medium'
                                  }`}
                                >
                                  {val !== undefined ? val : '—'}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="px-3.5 py-1.5 bg-[#DCD8CE] border-t border-[#141413]/10 text-[11px] text-[#575551] font-medium">
                    +/- 2–3 cm, depinde de material
                  </div>
                </div>
              </div>
            )}
          </motion.div>

          {/* CENTER: Oversized Zoomed Garment on Hanger + Front/Back + Detail Zoom */}
          <div
            className={`${
              product.sizeChart ? 'lg:col-span-4' : 'lg:col-span-5'
            } flex flex-col items-center justify-center relative order-1 lg:order-2 pt-2 lg:pt-0`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={`${product.id}-${selectedColor.id}-${viewSide}`}
                initial={{ scale: 0.88, y: 16, opacity: 0 }}
                animate={{
                  scale: isExtraZoomed ? 1.18 : 1,
                  y: isExtraZoomed ? -6 : 0,
                  opacity: 1,
                }}
                exit={{
                  scale: 0.9,
                  y: 10,
                  opacity: 0,
                  transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] },
                }}
                transition={{
                  duration: 0.55,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="relative flex flex-col items-center justify-center w-full"
              >
                {/* Horizontal Rack Bar aligned directly through the hanger hook (3.6% from top of SVG) */}
                <div
                  className="w-[88%] max-w-[520px] h-[3px] bg-[#141413] rounded-full absolute top-[3.6%] left-1/2 -translate-x-1/2 z-10 pointer-events-none"
                  aria-hidden="true"
                >
                  <div className="w-[2.5px] h-4 bg-[#141413] absolute left-0 -top-[6px]" />
                  <div className="w-[2.5px] h-4 bg-[#141413] absolute right-0 -top-[6px]" />
                </div>

                {/* Large Click-to-Zoom Garment Container (Sized properly for mobile & desktop) */}
                <button
                  type="button"
                  onClick={() => setIsExtraZoomed((z) => !z)}
                  aria-label={
                    isExtraZoomed ? 'Micșorează zoom-ul pe model' : 'Mărește detaliul pe model'
                  }
                  className={`relative w-[275px] sm:w-[400px] lg:w-[480px] h-[380px] sm:h-[550px] lg:h-[650px] flex items-start justify-center focus:outline-none ${
                    isExtraZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                >
                  <GarmentHangerSvg
                    style={product.style}
                    color={selectedColor}
                    side={viewSide}
                    className="w-full h-full"
                  />
                </button>
              </motion.div>
            </AnimatePresence>

            {/* Front / Back Toggle + Extra Detail Zoom Button */}
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 z-20">
              <div
                className="inline-flex items-center p-1 sm:p-1.5 bg-[#E2DFD7] rounded-xl border border-[#141413]/12 shadow-xs"
                role="group"
                aria-label="Comută vedere față sau spate"
              >
                <button
                  type="button"
                  onClick={() => setViewSide('fata')}
                  className={`px-4 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    viewSide === 'fata'
                      ? 'bg-[#141413] text-white shadow-xs'
                      : 'text-[#575551] hover:text-[#141413]'
                  }`}
                >
                  Față
                </button>
                <button
                  type="button"
                  onClick={() => setViewSide('spate')}
                  className={`px-4 sm:px-6 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    viewSide === 'spate'
                      ? 'bg-[#141413] text-white shadow-xs'
                      : 'text-[#575551] hover:text-[#141413]'
                  }`}
                >
                  Spate
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsExtraZoomed((z) => !z)}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                  isExtraZoomed
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-[#E2DFD7] text-[#141413] border-[#141413]/12 hover:bg-[#141413] hover:text-white'
                }`}
              >
                {isExtraZoomed ? (
                  <>
                    <ZoomOut className="w-4 h-4" />
                    <span>Zoom Normal</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="w-4 h-4" />
                    <span>Apropie +</span>
                  </>
                )}
              </button>
            </div>

            {/* Mobile Quick Color Circles right below the Garment Photo */}
            {product.colors.length > 1 && (
              <div className="lg:hidden mt-3 flex flex-wrap items-center justify-center gap-2.5 px-3 py-2 rounded-2xl bg-[#E4E1D9] border border-[#141413]/10">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#575551] mr-1">
                  Culoare ({selectedColor.name}):
                </span>
                {product.colors.map((colorObj) => {
                  const isColorSelected = selectedColor.id === colorObj.id;
                  return (
                    <button
                      key={`mob-color-${colorObj.id}`}
                      type="button"
                      onClick={() => setSelectedColor(colorObj)}
                      aria-label={`Selectează culoarea ${colorObj.name}`}
                      aria-pressed={isColorSelected}
                      className={`w-7 h-7 rounded-full transition-all cursor-pointer flex items-center justify-center ${
                        isColorSelected
                          ? 'ring-2 ring-offset-2 ring-offset-[#E4E1D9] ring-[#141413] scale-110 shadow-xs'
                          : 'ring-1 ring-[#141413]/30 opacity-85'
                      }`}
                      style={{ backgroundColor: colorObj.fabricHex }}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT: Color Palette (if multiple colors) + Large Step-by-2 Size Selector Grid & Add to Cart */}
          <motion.div
            key={`sizes-${product.id}`}
            initial={{ opacity: 0, x: 24, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-4 flex flex-col justify-center bg-[#E4E1D9] p-5 sm:p-8 rounded-3xl border border-[#141413]/12 space-y-5 sm:space-y-6 order-3 shadow-sm"
          >
            {product.colors.length > 1 && (
              <div className="pb-4 sm:pb-5 border-b border-[#141413]/12 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <span className="font-bold uppercase tracking-wider text-[#141413]">
                    Selectează Culoarea
                  </span>
                  <span className="font-semibold text-[#141413]">{selectedColor.name}</span>
                </div>

                <div
                  className="flex flex-wrap items-center gap-2 sm:gap-3"
                  role="radiogroup"
                  aria-label="Culori disponibile"
                >
                  {product.colors.map((colorObj) => {
                    const isColorSelected = selectedColor.id === colorObj.id;
                    const colorStock = getTotalStockForColor(product, colorObj.id);
                    return (
                      <button
                        key={colorObj.id}
                        type="button"
                        onClick={() => setSelectedColor(colorObj)}
                        aria-label={`Culoare ${colorObj.name}${colorStock === 0 ? ' (Stoc epuizat)' : ''}`}
                        aria-pressed={isColorSelected}
                        className={`inline-flex items-center gap-2 pl-1.5 sm:pl-2 pr-3 sm:pr-4 py-1.5 sm:py-2 rounded-full border transition-all cursor-pointer ${
                          isColorSelected
                            ? 'bg-[#141413] text-white border-[#141413] shadow-sm'
                            : colorStock === 0
                            ? 'bg-[#EAE7DF] text-[#575551] border-[#141413]/12 hover:border-[#141413]/40'
                            : 'bg-[#F6F4F0] text-[#141413] border-[#141413]/15 hover:border-[#141413]'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full shrink-0 ${
                            isColorSelected
                              ? 'ring-2 ring-white'
                              : 'ring-1 ring-[#141413]/25'
                          }`}
                          style={{ backgroundColor: colorObj.fabricHex }}
                        />
                        <span className="text-xs sm:text-sm font-bold">{colorObj.name}</span>
                        {colorStock === 0 && (
                          <span
                            className={`text-[10px] font-semibold ${
                              isColorSelected ? 'text-rose-300' : 'text-[#D91C24]/80'
                            }`}
                          >
                            (0)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-bold uppercase tracking-wider text-[#141413] whitespace-nowrap">
                Selectează Mărimea ({product.sizeRangeLabel})
              </span>
              <span
                className={`font-mono text-xs font-semibold whitespace-nowrap ${
                  !isSelectedSizeAvailable
                    ? 'text-[#D91C24]'
                    : selectedSize.stock === 1
                    ? 'text-amber-800'
                    : 'text-emerald-800'
                }`}
              >
                {!hasAnyOrderableSize
                  ? 'Stoc epuizat'
                  : !isSelectedSizeAvailable
                  ? 'Stoc epuizat'
                  : selectedSize.stock === 1
                  ? 'Ultima bucată'
                  : `În stoc (${selectedSize.stock} buc.)`}
              </span>
            </div>

            <div
              className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3"
              role="radiogroup"
              aria-label="Mărimi disponibile"
            >
              {activeColorSizes.map((sizeObj) => {
                const isSelected = selectedSize.code === sizeObj.code;
                const available = isSizeOrderable(sizeObj);
                return (
                  <button
                    key={sizeObj.code}
                    type="button"
                    disabled={!available}
                    onClick={() => available && setSelectedSize(sizeObj)}
                    aria-pressed={isSelected}
                    className={`py-2.5 sm:py-3.5 px-2 sm:px-2.5 rounded-xl text-sm sm:text-base font-mono font-bold tabular-nums transition-all whitespace-nowrap flex flex-col items-center justify-center ${
                      !available
                        ? 'bg-[#EAE7DF] text-[#575551]/45 line-through cursor-not-allowed border border-[#141413]/8'
                        : isSelected
                        ? 'bg-[#141413] text-white shadow-sm scale-[1.03] cursor-pointer'
                        : 'bg-[#F6F4F0] text-[#141413] hover:bg-[#D8D4C8] border border-[#141413]/12 cursor-pointer'
                    }`}
                  >
                    <span>{sizeObj.label}</span>
                    {!available && (
                      <span className="text-[10px] font-sans font-semibold leading-none mt-1 text-[#D91C24]/70 no-underline">
                        Epuizat
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!canAddSelectedSize}
              onClick={handleBuy}
              className={`w-full py-3.5 sm:py-5 px-4 sm:px-6 rounded-2xl font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 text-center leading-snug transition-all shadow-md ${
                !canAddSelectedSize
                  ? 'bg-[#CFCBC1] text-[#575551] cursor-not-allowed'
                  : justAdded
                  ? 'bg-emerald-700 text-white cursor-pointer'
                  : 'bg-[#D91C24] hover:bg-[#B8141B] text-white cursor-pointer'
              }`}
            >
              {!hasAnyOrderableSize ? (
                <span>Stoc Epuizat — Indisponibil</span>
              ) : !isSelectedSizeAvailable ? (
                <span>Mărimea {selectedSize?.label} — Epuizat</span>
              ) : remainingCanAdd <= 0 ? (
                <span>Stoc Maxim în Coș ({selectedSize.stock} buc.)</span>
              ) : justAdded ? (
                <>
                  <Check className="w-5 h-5 shrink-0" />
                  <span>Adăugat în Coș</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-5 h-5 shrink-0" />
                  <span>Adaugă în Coș — Mărimea {selectedSize.label}</span>
                </>
              )}
            </button>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
};
