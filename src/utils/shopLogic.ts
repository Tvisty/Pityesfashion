export type GarmentCategory =
  | 'toate'
  | 'paltoane-barbati'
  | 'costume-barbati'
  | 'paltoane-femei';

export type GarmentStyle =
  | 'double-coat'
  | 'single-coat'
  | 'belted-coat'
  | 'short-jacket'
  | 'double-blazer'
  | 'single-blazer'
  | 'tuxedo-blazer'
  | 'vesta'
  | 'womens-fur-coat'
  | 'womens-belted-coat'
  | 'womens-tailored-coat';

export type GarmentViewSide = 'fata' | 'spate';

export interface ColorVariant {
  id: string;
  name: string;
  code: string;
  fabricHex: string;
  fabricDarkHex: string;
  lapelHex: string;
  buttonHex: string;
  liningHex: string;
  stitchHex: string;
  furHex?: string;
  isLightTag?: boolean;
  frontImageUrl?: string;
  backImageUrl?: string;
  frontImageOffsetY?: number;
  backImageOffsetY?: number;
  imageFilter?: string;
}

export interface SizeOption {
  code: string;
  label: string;
  inStock: boolean;
  stock: number;
}

export type OrderStatus = 'noua' | 'confirmata' | 'expediata' | 'livrata' | 'anulata';

export type PaymentStatus = 'platita' | 'in_asteptare' | 'ramburs';

export interface OrderItemRecord {
  productId: string;
  name: string;
  categoryLabel: string;
  sizeCode: string;
  sizeLabel: string;
  quantity: number;
  priceRon: number;
  colorId?: string;
  colorName?: string;
  colorHex?: string;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  status: OrderStatus;
  customer: CheckoutFormInput;
  items: OrderItemRecord[];
  subtotalRon: number;
  shippingRon: number;
  totalRon: number;
  paymentStatus?: PaymentStatus;
  stripePaymentIntentId?: string;
}

export interface SizeChartMeasurementRow {
  label: string;
  valuesBySize: Record<string, number>;
}

export interface ProductSizeChart {
  sizes: string[];
  rows: SizeChartMeasurementRow[];
}

export interface ProductItem {
  id: string;
  index: string;
  name: string;
  categoryLabel: string;
  category: Exclude<GarmentCategory, 'toate'>;
  style: GarmentStyle;
  priceRon: number;
  sizeRangeLabel: string;
  minSize: number;
  maxSize: number;
  composition: string;
  fitNote?: string;
  frontImageUrl?: string;
  backImageUrl?: string;
  colors: ColorVariant[];
  sizes: SizeOption[];
  /** Independent per-color size stock map keyed by color.id. */
  colorSizes?: Record<string, SizeOption[]>;
  sizeChart?: ProductSizeChart;
  /** Whether this model is active and visible to storefront customers (defaults to true). */
  isActive?: boolean;
  /** Optional list of deactivated color IDs hidden from storefront customers. */
  hiddenColorIds?: string[];
}

export interface CartItem {
  key: string;
  productId: string;
  productIndex: string;
  name: string;
  categoryLabel: string;
  category: Exclude<GarmentCategory, 'toate'>;
  style: GarmentStyle;
  priceRon: number;
  color: ColorVariant;
  sizeCode: string;
  sizeLabel: string;
  quantity: number;
}

export interface CheckoutFormInput {
  fullName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  paymentMethod: 'card' | 'ramburs';
  notes?: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof CheckoutFormInput, string>>;
}

export const FREE_SHIPPING_THRESHOLD_RON = 1500;
export const STANDARD_SHIPPING_RON = 35;

/**
 * Generates European sizes stepping by 2 (e.g., 38, 40, 42 ... 56) without fake mockup stock
 */
export function generateSizeRange(min: number, max: number, defaultStock = 0): SizeOption[] {
  const safeDefault = Math.max(0, Math.round(Number(defaultStock) || 0));
  const sizes: SizeOption[] = [];
  for (let s = min; s <= max; s += 2) {
    sizes.push({
      code: String(s),
      label: String(s),
      inStock: safeDefault > 0,
      stock: safeDefault,
    });
  }
  return sizes;
}

const PALETTE = {
  onyx: {
    id: 'onyx',
    name: 'Negru Onyx',
    code: 'BLK',
    fabricHex: '#18181A',
    fabricDarkHex: '#0E0E10',
    lapelHex: '#222226',
    buttonHex: '#2E2B27',
    liningHex: '#231F20',
    stitchHex: '#343438',
    isLightTag: false,
  },
  camel: {
    id: 'camel',
    name: 'Camel Cașmir',
    code: 'CML',
    fabricHex: '#C29B6F',
    fabricDarkHex: '#A57E52',
    lapelHex: '#CCA67B',
    buttonHex: '#4F3722',
    liningHex: '#8C6843',
    stitchHex: '#946F46',
    isLightTag: true,
  },
  antracit: {
    id: 'antracit',
    name: 'Gri Antracit',
    code: 'GRY',
    fabricHex: '#3A3D42',
    fabricDarkHex: '#282A2E',
    lapelHex: '#44484E',
    buttonHex: '#1C1D1F',
    liningHex: '#2B2D31',
    stitchHex: '#52565E',
    isLightTag: false,
  },
  navy: {
    id: 'navy',
    name: 'Bleumarin',
    code: 'NVY',
    fabricHex: '#1B263B',
    fabricDarkHex: '#111929',
    lapelHex: '#22304A',
    buttonHex: '#5C4730',
    liningHex: '#151E30',
    stitchHex: '#314263',
    isLightTag: false,
  },
  ivory: {
    id: 'ivory',
    name: 'Alb Fildeș',
    code: 'IVR',
    fabricHex: '#EFECE4',
    fabricDarkHex: '#D8D2C5',
    lapelHex: '#F7F5F0',
    buttonHex: '#B69362',
    liningHex: '#E2DDD2',
    stitchHex: '#C7BFAEE',
    furHex: '#FAF8F5',
    isLightTag: true,
  },
  espresso: {
    id: 'espresso',
    name: 'Brun Espresso',
    code: 'ESP',
    fabricHex: '#3B2B23',
    fabricDarkHex: '#291D17',
    lapelHex: '#47342B',
    buttonHex: '#211610',
    liningHex: '#2E2019',
    stitchHex: '#594237',
    isLightTag: false,
  },
  burgundy: {
    id: 'burgundy',
    name: 'Bordo Regale',
    code: 'BRG',
    fabricHex: '#541E26',
    fabricDarkHex: '#3B1319',
    lapelHex: '#63242E',
    buttonHex: '#2B1517',
    liningHex: '#3D151B',
    stitchHex: '#782F3A',
    isLightTag: false,
  },
  taupe: {
    id: 'taupe',
    name: 'Bej Taupe',
    code: 'TPE',
    fabricHex: '#9C8B7A',
    fabricDarkHex: '#7D6E5F',
    lapelHex: '#A89786',
    buttonHex: '#4A3B2C',
    liningHex: '#857667',
    stitchHex: '#6E6052',
    furHex: '#F3EFEA',
    isLightTag: true,
  },
  forest: {
    id: 'forest',
    name: 'Verde Imperial',
    code: 'GRN',
    fabricHex: '#23362C',
    fabricDarkHex: '#16241D',
    lapelHex: '#2B4236',
    buttonHex: '#33261B',
    liningHex: '#1D2B23',
    stitchHex: '#3D5447',
    isLightTag: false,
  },
  crimson: {
    id: 'crimson',
    name: 'Roșu PIT YES',
    code: 'RED',
    fabricHex: '#9E1B22',
    fabricDarkHex: '#781217',
    lapelHex: '#B02028',
    buttonHex: '#2B1113',
    liningHex: '#661014',
    stitchHex: '#85161C',
    isLightTag: false,
  },
};

export const PRODUCTS: ProductItem[] = [
  // ==================== 1. PALTOANE / JACHETE BĂRBAȚI ====================
  {
    id: 'palton-alex',
    index: '01',
    name: 'Alex',
    categoryLabel: 'Palton / Jachetă Bărbați',
    category: 'paltoane-barbati',
    style: 'double-coat',
    priceRon: 1490,
    sizeRangeLabel: '46–62',
    minSize: 46,
    maxSize: 62,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    colors: [PALETTE.onyx],
    sizes: generateSizeRange(46, 62),
  },
  {
    id: 'palton-calin',
    index: '02',
    name: 'Calin',
    categoryLabel: 'Palton / Jachetă Bărbați',
    category: 'paltoane-barbati',
    style: 'single-coat',
    priceRon: 1450,
    sizeRangeLabel: '46–62',
    minSize: 46,
    maxSize: 62,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    frontImageUrl: '/fata%20Calin%20Maro.webp',
    backImageUrl: '/spate%20Calin%20Maro.webp',
    colors: [
      {
        ...PALETTE.camel,
        id: 'calin-maro',
        name: 'Maro',
        code: 'BRW',
        fabricHex: '#8E6346',
        frontImageUrl: '/fata%20Calin%20Maro.webp',
        backImageUrl: '/spate%20Calin%20Maro.webp',
        frontImageOffsetY: -10,
        backImageOffsetY: -3,
      },
      {
        ...PALETTE.espresso,
        id: 'calin-maro-inchis',
        name: 'Maro Închis',
        code: 'DBR',
        fabricHex: '#433934',
        frontImageUrl: '/fata%20Calin%20MaroInchis.webp',
        backImageUrl: '/spate%20Calin%20MaroInchis.webp',
        frontImageOffsetY: -6,
        backImageOffsetY: -10,
      },
    ],
    sizes: generateSizeRange(46, 62),
    sizeChart: {
      sizes: ['46', '48', '50', '52', '54', '56', '58', '60', '62'],
      rows: [
        {
          label: 'Bust',
          valuesBySize: {
            '46': 110,
            '48': 112,
            '50': 114,
            '52': 116,
            '54': 118,
            '56': 120,
            '58': 122,
            '60': 124,
            '62': 126,
          },
        },
        {
          label: 'Talie',
          valuesBySize: {
            '46': 102,
            '48': 106,
            '50': 110,
            '52': 114,
            '54': 118,
            '56': 122,
            '58': 126,
            '60': 130,
            '62': 134,
          },
        },
        {
          label: 'Lungime',
          valuesBySize: {
            '46': 82,
            '48': 82,
            '50': 82,
            '52': 82,
            '54': 82,
            '56': 83,
            '58': 83,
            '60': 83,
            '62': 83,
          },
        },
        {
          label: 'Lungime mânecă',
          valuesBySize: {
            '46': 64,
            '48': 64,
            '50': 64,
            '52': 64,
            '54': 64,
            '56': 65,
            '58': 65,
            '60': 65,
            '62': 65,
          },
        },
      ],
    },
  },
  {
    id: 'palton-ioan',
    index: '03',
    name: 'Ioan',
    categoryLabel: 'Palton / Jachetă Bărbați',
    category: 'paltoane-barbati',
    style: 'belted-coat',
    priceRon: 1550,
    sizeRangeLabel: '46–60',
    minSize: 46,
    maxSize: 60,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    colors: [PALETTE.camel],
    sizes: generateSizeRange(46, 60),
  },
  {
    id: 'jacheta-paul',
    index: '04',
    name: 'Paul',
    categoryLabel: 'Palton / Jachetă Bărbați',
    category: 'paltoane-barbati',
    style: 'short-jacket',
    priceRon: 1290,
    sizeRangeLabel: '46–60',
    minSize: 46,
    maxSize: 60,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    frontImageUrl: '/fata%20Paul%20Albastru-1.webp',
    backImageUrl: '/spate%20Paul%20Albastru.webp',
    colors: [
      {
        ...PALETTE.navy,
        id: 'paul-albastru',
        name: 'Albastru',
        code: 'BLU',
        fabricHex: '#4E5F78',
        frontImageUrl: '/fata%20Paul%20Albastru-1.webp',
        backImageUrl: '/spate%20Paul%20Albastru.webp',
        frontImageOffsetY: -8,
        backImageOffsetY: -16,
      },
      {
        ...PALETTE.navy,
        id: 'paul-bleumarin',
        name: 'Bleumarin Închis',
        code: 'NVY',
        fabricHex: '#1B2538',
        frontImageUrl: '/fata%20Paul%20Bluemarin.webp',
        backImageUrl: '/spate%20Paul%20Bluemarin.webp',
        frontImageOffsetY: -28,
        backImageOffsetY: -36,
      },
    ],
    sizes: generateSizeRange(46, 60),
    sizeChart: {
      sizes: ['46', '48', '50', '52', '54', '56', '58', '60'],
      rows: [
        {
          label: 'Bust',
          valuesBySize: {
            '46': 92,
            '48': 98,
            '50': 104,
            '52': 110,
            '54': 116,
            '56': 122,
            '58': 128,
            '60': 134,
          },
        },
        {
          label: 'Talie',
          valuesBySize: {
            '46': 90,
            '48': 96,
            '50': 102,
            '52': 108,
            '54': 114,
            '56': 120,
            '58': 126,
            '60': 132,
          },
        },
        {
          label: 'Lungime',
          valuesBySize: {
            '46': 90,
            '48': 90,
            '50': 90,
            '52': 90,
            '54': 91,
            '56': 91,
            '58': 91,
            '60': 91,
          },
        },
        {
          label: 'Lungime mânecă',
          valuesBySize: {
            '46': 65,
            '48': 65,
            '50': 65,
            '52': 65,
            '54': 65,
            '56': 66,
            '58': 66,
            '60': 66,
          },
        },
      ],
    },
  },

  // ==================== 2. COSTUME BĂRBAȚI ====================
  {
    id: 'costum-slim-fit-1',
    index: '05',
    name: 'Slim Fit 1',
    categoryLabel: 'Costum Bărbați',
    category: 'costume-barbati',
    style: 'single-blazer',
    priceRon: 1690,
    sizeRangeLabel: '44–66',
    minSize: 44,
    maxSize: 66,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    colors: [PALETTE.navy],
    sizes: generateSizeRange(44, 66),
  },
  {
    id: 'costum-slim-fit-2',
    index: '06',
    name: 'Slim Fit 2',
    categoryLabel: 'Costum Bărbați',
    category: 'costume-barbati',
    style: 'double-blazer',
    priceRon: 1790,
    sizeRangeLabel: '44–66',
    minSize: 44,
    maxSize: 66,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    colors: [PALETTE.antracit],
    sizes: generateSizeRange(44, 66),
  },
  {
    id: 'costum-talia-ii',
    index: '07',
    name: 'Talia II',
    categoryLabel: 'Costum Bărbați',
    category: 'costume-barbati',
    style: 'single-blazer',
    priceRon: 1750,
    sizeRangeLabel: '44–66',
    minSize: 44,
    maxSize: 66,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    colors: [PALETTE.onyx],
    sizes: generateSizeRange(44, 66),
  },
  {
    id: 'costum-ultra-slim-fit',
    index: '08',
    name: 'Ultra Slim Fit',
    categoryLabel: 'Costum Bărbați',
    category: 'costume-barbati',
    style: 'tuxedo-blazer',
    priceRon: 1850,
    sizeRangeLabel: '42–64',
    minSize: 42,
    maxSize: 64,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    colors: [PALETTE.onyx],
    sizes: generateSizeRange(42, 64),
  },
  {
    id: 'vesta-barbati',
    index: '09',
    name: 'Vestă',
    categoryLabel: 'Costume Bărbați',
    category: 'costume-barbati',
    style: 'vesta',
    priceRon: 590,
    sizeRangeLabel: '42–66',
    minSize: 42,
    maxSize: 66,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    colors: [PALETTE.onyx],
    sizes: generateSizeRange(42, 66),
  },

  // ==================== 3. PALTOANE / JACHETE FEMEI ====================
  {
    id: 'palton-femei-delia',
    index: '10',
    name: 'Delia',
    categoryLabel: 'Palton / Jachetă Femei',
    category: 'paltoane-femei',
    style: 'womens-fur-coat',
    priceRon: 1590,
    sizeRangeLabel: '34–52',
    minSize: 34,
    maxSize: 52,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    frontImageUrl: '/fata%20Delia%20Alb.webp',
    backImageUrl: '/spate%20Delia%20Alb.webp',
    colors: [
      {
        ...PALETTE.ivory,
        id: 'delia-alb',
        name: 'Alb',
        code: 'WHT',
        fabricHex: '#F5F2EB',
        frontImageUrl: '/fata%20Delia%20Alb.webp',
        backImageUrl: '/spate%20Delia%20Alb.webp',
        frontImageOffsetY: -4,
        backImageOffsetY: -14,
      },
      {
        ...PALETTE.ivory,
        id: 'delia-crem',
        name: 'Crem',
        code: 'CRM',
        fabricHex: '#DFCFBA',
        frontImageUrl: '/fata%20Delia%20Crem-1.webp',
        backImageUrl: '/spate%20Delia%20Crem.webp',
        frontImageOffsetY: -21,
        backImageOffsetY: -4,
      },
    ],
    sizes: generateSizeRange(34, 52),
    sizeChart: {
      sizes: ['34', '36', '38', '40', '42', '44', '46', '48', '50', '52'],
      rows: [
        {
          label: 'Bust',
          valuesBySize: {
            '34': 80,
            '36': 84,
            '38': 88,
            '40': 92,
            '42': 96,
            '44': 100,
            '46': 104,
            '48': 108,
            '50': 112,
            '52': 116,
          },
        },
        {
          label: 'Talie',
          valuesBySize: {
            '34': 74,
            '36': 78,
            '38': 82,
            '40': 86,
            '42': 90,
            '44': 92,
            '46': 96,
            '48': 100,
            '50': 104,
            '52': 108,
          },
        },
        {
          label: 'Lungime',
          valuesBySize: {
            '34': 85,
            '36': 85,
            '38': 85,
            '40': 85,
            '42': 85,
            '44': 85,
            '46': 86,
            '48': 86,
            '50': 86,
            '52': 86,
          },
        },
        {
          label: 'Lungime mânecă',
          valuesBySize: {
            '34': 61,
            '36': 61,
            '38': 61,
            '40': 61,
            '42': 61,
            '44': 61,
            '46': 62,
            '48': 62,
            '50': 62,
            '52': 62,
          },
        },
      ],
    },
  },
  {
    id: 'palton-femei-antonia',
    index: '11',
    name: 'Antonia',
    categoryLabel: 'Palton / Jachetă Femei',
    category: 'paltoane-femei',
    style: 'womens-fur-coat',
    priceRon: 1550,
    sizeRangeLabel: '38–56',
    minSize: 38,
    maxSize: 56,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    fitNote: 'Croială mare',
    frontImageUrl: '/fata%20Antonia%20Negru.webp',
    backImageUrl: '/spate%20Antonia%20Negru.webp',
    colors: [
      {
        ...PALETTE.onyx,
        id: 'antonia-negru',
        name: 'Negru',
        code: 'BLK',
        fabricHex: '#18181A',
        frontImageUrl: '/fata%20Antonia%20Negru.webp',
        backImageUrl: '/spate%20Antonia%20Negru.webp',
        frontImageOffsetY: 8,
        backImageOffsetY: -10,
      },
      {
        ...PALETTE.camel,
        id: 'antonia-maro',
        name: 'Maro',
        code: 'BRW',
        fabricHex: '#9A714C',
        frontImageUrl: '/fata%20Antonia%20Maro.webp',
        backImageUrl: '/spate%20Antonia%20Maro.webp',
        frontImageOffsetY: -29,
        backImageOffsetY: -11,
      },
    ],
    sizes: generateSizeRange(38, 56),
    sizeChart: {
      sizes: ['38', '40', '42', '44', '46', '48', '50', '52', '54', '56'],
      rows: [
        {
          label: 'Bust',
          valuesBySize: {
            '38': 84,
            '40': 90,
            '42': 96,
            '44': 102,
            '46': 108,
            '48': 114,
            '50': 120,
            '52': 126,
            '54': 132,
            '56': 138,
          },
        },
        {
          label: 'Talie',
          valuesBySize: {
            '38': 82,
            '40': 88,
            '42': 94,
            '44': 100,
            '46': 106,
            '48': 112,
            '50': 118,
            '52': 124,
            '54': 130,
            '56': 136,
          },
        },
        {
          label: 'Lungime',
          valuesBySize: {
            '38': 85,
            '40': 85,
            '42': 85,
            '44': 85,
            '46': 85,
            '48': 86,
            '50': 86,
            '52': 86,
            '54': 86,
            '56': 86,
          },
        },
        {
          label: 'Lungime mânecă',
          valuesBySize: {
            '38': 64,
            '40': 64,
            '42': 64,
            '44': 64,
            '46': 64,
            '48': 65,
            '50': 65,
            '52': 65,
            '54': 65,
            '56': 65,
          },
        },
      ],
    },
  },
  {
    id: 'palton-femei-vera',
    index: '12',
    name: 'Vera',
    categoryLabel: 'Palton / Jachetă Femei',
    category: 'paltoane-femei',
    style: 'womens-fur-coat',
    priceRon: 1490,
    sizeRangeLabel: '34–52',
    minSize: 34,
    maxSize: 52,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    frontImageUrl: '/fata%20Vera%20Albastru.webp',
    backImageUrl: '/spate%20Vera%20Albastru.webp',
    colors: [
      {
        ...PALETTE.navy,
        id: 'vera-albastru',
        name: 'Albastru',
        code: 'NVY',
        fabricHex: '#1F2C44',
        frontImageUrl: '/fata%20Vera%20Albastru.webp',
        backImageUrl: '/spate%20Vera%20Albastru.webp',
        frontImageOffsetY: 3,
        backImageOffsetY: 4,
      },
      {
        ...PALETTE.navy,
        id: 'vera-albastru-deschis',
        name: 'Albastru Deschis',
        code: 'LBL',
        fabricHex: '#ADC4DD',
        frontImageUrl: '/fata%20Vera%20BabyBlue.webp',
        backImageUrl: '/spate%20Vera%20BabyBlue.webp',
        frontImageOffsetY: -23,
        backImageOffsetY: -40,
      },
      {
        ...PALETTE.ivory,
        id: 'vera-crem',
        name: 'Crem',
        code: 'CRM',
        fabricHex: '#D8C7B8',
        frontImageUrl: '/fata%20Vera%20Crem.webp',
        backImageUrl: '/spate%20Vera%20Crem.webp',
        frontImageOffsetY: -23,
        backImageOffsetY: -36,
      },
      {
        ...PALETTE.onyx,
        id: 'vera-negru',
        name: 'Negru',
        code: 'BLK',
        fabricHex: '#202124',
        frontImageUrl: '/fata%20Vera%20Negru-1.webp',
        backImageUrl: '/spate%20Vera%20Negru.webp',
        frontImageOffsetY: -12,
        backImageOffsetY: -22,
      },
      {
        ...PALETTE.burgundy,
        id: 'vera-bordo',
        name: 'Bordo',
        code: 'BRD',
        fabricHex: '#6E2C3E',
        frontImageUrl: '/fata%20Vera%20bordou-1.webp',
        backImageUrl: '/spate%20Vera%20bordou.webp',
        frontImageOffsetY: -22,
        backImageOffsetY: -6,
      },
    ],
    sizes: generateSizeRange(34, 52),
    sizeChart: {
      sizes: ['34', '36', '38', '40', '42', '44', '46', '48', '50', '52'],
      rows: [
        {
          label: 'Bust',
          valuesBySize: {
            '34': 80,
            '36': 84,
            '38': 88,
            '40': 92,
            '42': 96,
            '44': 100,
            '46': 104,
            '48': 108,
            '50': 112,
            '52': 116,
          },
        },
        {
          label: 'Talie',
          valuesBySize: {
            '34': 74,
            '36': 78,
            '38': 82,
            '40': 86,
            '42': 90,
            '44': 94,
            '46': 98,
            '48': 102,
            '50': 104,
            '52': 108,
          },
        },
        {
          label: 'Lungime',
          valuesBySize: {
            '34': 96,
            '36': 96,
            '38': 96,
            '40': 96,
            '42': 96,
            '44': 96,
            '46': 97,
            '48': 97,
            '50': 97,
            '52': 97,
          },
        },
        {
          label: 'Lungime mânecă',
          valuesBySize: {
            '34': 61,
            '36': 61,
            '38': 61,
            '40': 61,
            '42': 61,
            '44': 61,
            '46': 62,
            '48': 62,
            '50': 62,
            '52': 62,
          },
        },
      ],
    },
  },
  {
    id: 'palton-femei-sofia',
    index: '13',
    name: 'Sofia',
    categoryLabel: 'Palton / Jachetă Femei',
    category: 'paltoane-femei',
    style: 'womens-fur-coat',
    priceRon: 1580,
    sizeRangeLabel: '38–54',
    minSize: 38,
    maxSize: 54,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    fitNote: 'Croială mare',
    frontImageUrl: '/fata%20Sofia%20Negru-1.webp',
    backImageUrl: '/spate%20Sofia%20Negru.webp',
    colors: [
      {
        ...PALETTE.onyx,
        id: 'sofia-negru',
        name: 'Negru',
        code: 'BLK',
        fabricHex: '#1F1E1D',
        frontImageUrl: '/fata%20Sofia%20Negru-1.webp',
        backImageUrl: '/spate%20Sofia%20Negru.webp',
        frontImageOffsetY: -7,
        backImageOffsetY: -25,
      },
      {
        ...PALETTE.camel,
        id: 'sofia-maro',
        name: 'Maro',
        code: 'BRW',
        fabricHex: '#9A714C',
        frontImageUrl: '/fata%20Sofia%20Maro-1.webp',
        backImageUrl: '/spate%20Sofia%20Maro.webp',
        frontImageOffsetY: -19,
        backImageOffsetY: -12,
      },
    ],
    sizes: generateSizeRange(38, 54),
    sizeChart: {
      sizes: ['38', '40', '42', '44', '46', '48', '50', '52', '54'],
      rows: [
        {
          label: 'Bust',
          valuesBySize: {
            '38': 98,
            '40': 102,
            '42': 106,
            '44': 110,
            '46': 114,
            '48': 118,
            '50': 122,
            '52': 126,
            '54': 130,
          },
        },
        {
          label: 'Talie',
          valuesBySize: {
            '38': 86,
            '40': 92,
            '42': 98,
            '44': 104,
            '46': 110,
            '48': 116,
            '50': 122,
            '52': 128,
            '54': 134,
          },
        },
        {
          label: 'Lungime',
          valuesBySize: {
            '38': 94,
            '40': 94,
            '42': 94,
            '44': 94,
            '46': 94,
            '48': 95,
            '50': 95,
            '52': 95,
            '54': 95,
          },
        },
        {
          label: 'Lungime mânecă',
          valuesBySize: {
            '38': 62,
            '40': 62,
            '42': 62,
            '44': 62,
            '46': 62,
            '48': 63,
            '50': 63,
            '52': 63,
            '54': 63,
          },
        },
      ],
    },
  },
  {
    id: 'palton-femei-alexa',
    index: '14',
    name: 'Alexa',
    categoryLabel: 'Palton / Jachetă Femei',
    category: 'paltoane-femei',
    style: 'womens-fur-coat',
    priceRon: 1590,
    sizeRangeLabel: '38–56',
    minSize: 38,
    maxSize: 56,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    fitNote: 'Croială mare',
    frontImageUrl: '/fata%20Alexa%20Maro.webp',
    backImageUrl: '/spate%20Alexa%20Maro.webp',
    colors: [
      {
        ...PALETTE.camel,
        id: 'alexa-maro',
        name: 'Maro',
        code: 'BRW',
        fabricHex: '#9A714C',
        frontImageUrl: '/fata%20Alexa%20Maro.webp',
        backImageUrl: '/spate%20Alexa%20Maro.webp',
        frontImageOffsetY: -17,
        backImageOffsetY: -31,
      },
    ],
    sizes: generateSizeRange(38, 56),
    sizeChart: {
      sizes: ['38', '40', '42', '44', '46', '48', '50', '52', '54', '56'],
      rows: [
        {
          label: 'Bust',
          valuesBySize: {
            '38': 100,
            '40': 104,
            '42': 108,
            '44': 112,
            '46': 116,
            '48': 120,
            '50': 124,
            '52': 128,
            '54': 132,
            '56': 136,
          },
        },
        {
          label: 'Talie',
          valuesBySize: {
            '38': 88,
            '40': 94,
            '42': 100,
            '44': 106,
            '46': 112,
            '48': 118,
            '50': 124,
            '52': 130,
            '54': 136,
            '56': 142,
          },
        },
        {
          label: 'Lungime',
          valuesBySize: {
            '38': 85,
            '40': 85,
            '42': 85,
            '44': 85,
            '46': 86,
            '48': 86,
            '50': 86,
            '52': 86,
            '54': 87,
            '56': 87,
          },
        },
        {
          label: 'Lungime mânecă',
          valuesBySize: {
            '38': 66,
            '40': 66,
            '42': 66,
            '44': 66,
            '46': 67,
            '48': 67,
            '50': 67,
            '52': 67,
            '54': 68,
            '56': 68,
          },
        },
      ],
    },
  },
  {
    id: 'palton-femei-hanna',
    index: '15',
    name: 'Hanna',
    categoryLabel: 'Palton / Jachetă Femei',
    category: 'paltoane-femei',
    style: 'womens-belted-coat',
    priceRon: 1520,
    sizeRangeLabel: '38–56',
    minSize: 38,
    maxSize: 56,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    colors: [PALETTE.onyx],
    sizes: generateSizeRange(38, 56),
  },
  {
    id: 'palton-femei-loredana',
    index: '16',
    name: 'Loredana',
    categoryLabel: 'Palton / Jachetă Femei',
    category: 'paltoane-femei',
    style: 'womens-tailored-coat',
    priceRon: 1420,
    sizeRangeLabel: '34–50',
    minSize: 34,
    maxSize: 50,
    composition: 'Stofă · 80% Lână, 20% Poliester',
    colors: [PALETTE.burgundy],
    sizes: generateSizeRange(34, 50),
  },
];

export function filterProductsByCategory(
  products: ProductItem[],
  category: GarmentCategory
): ProductItem[] {
  if (category === 'toate') {
    return products;
  }
  return products.filter((item) => item.category === category);
}

export function getAdjacentProduct(
  products: ProductItem[],
  currentProductId: string,
  direction: 'prev' | 'next'
): ProductItem | null {
  if (products.length === 0) return null;
  const idx = products.findIndex((p) => p.id === currentProductId);
  if (idx === -1) return products[0];
  if (direction === 'next') {
    return products[(idx + 1) % products.length];
  }
  return products[(idx - 1 + products.length) % products.length];
}

export function buildCartItemKey(productId: string, colorId: string, sizeCode: string): string {
  return `${productId}__${colorId}__${sizeCode}`;
}

export function isSizeOrderable(size: SizeOption | null | undefined): boolean {
  if (!size) return false;
  return (size.stock ?? 0) > 0 && size.inStock !== false;
}

export function resolveColorIdForProduct(
  product: ProductItem,
  colorId?: string,
  colorName?: string
): string {
  if (colorId && product.colors.some((c) => c.id === colorId)) {
    return colorId;
  }
  if (colorName) {
    const normalized = colorName.trim().toLowerCase();
    const byName = product.colors.find((c) => c.name.trim().toLowerCase() === normalized);
    if (byName) return byName.id;
  }
  return product.colors[0]?.id || 'default';
}

export function normalizeSizeArray(
  templateSizes: SizeOption[],
  rawSizes?: SizeOption[] | null
): SizeOption[] {
  return templateSizes.map((templateSz) => {
    const found = Array.isArray(rawSizes)
      ? rawSizes.find((s) => s.code === templateSz.code)
      : undefined;
    const stock =
      found && typeof found.stock === 'number' && Number.isFinite(found.stock)
        ? Math.max(0, Math.round(found.stock))
        : 0;
    return {
      code: templateSz.code,
      label: templateSz.label,
      stock,
      inStock: stock > 0,
    };
  });
}

export function getSizesForColor(product: ProductItem, colorId?: string): SizeOption[] {
  const resolvedColorId = resolveColorIdForProduct(product, colorId);
  const perColor = product.colorSizes?.[resolvedColorId];
  if (Array.isArray(perColor) && perColor.length > 0) {
    return normalizeSizeArray(product.sizes, perColor);
  }
  // Legacy fallback when colorSizes has not been persisted yet
  return normalizeSizeArray(product.sizes, product.sizes);
}

export function ensureProductColorSizes(product: ProductItem): Record<string, SizeOption[]> {
  const map: Record<string, SizeOption[]> = {};
  const hasExplicitMap =
    product.colorSizes &&
    typeof product.colorSizes === 'object' &&
    Object.keys(product.colorSizes).length > 0;

  for (const color of product.colors) {
    if (hasExplicitMap) {
      map[color.id] = normalizeSizeArray(product.sizes, product.colorSizes?.[color.id]);
    } else {
      map[color.id] = normalizeSizeArray(product.sizes, product.sizes);
    }
  }
  return map;
}

export function aggregateSizesFromColorSizes(
  templateSizes: SizeOption[],
  colorSizes: Record<string, SizeOption[]>,
  colorIds?: string[]
): SizeOption[] {
  const keys = colorIds && colorIds.length > 0 ? colorIds : Object.keys(colorSizes);
  return templateSizes.map((templateSz) => {
    let totalStock = 0;
    for (const cid of keys) {
      const sz = colorSizes[cid]?.find((s) => s.code === templateSz.code);
      if (sz && typeof sz.stock === 'number' && Number.isFinite(sz.stock)) {
        totalStock += Math.max(0, Math.round(sz.stock));
      }
    }
    return {
      code: templateSz.code,
      label: templateSz.label,
      stock: totalStock,
      inStock: totalStock > 0,
    };
  });
}

export function getTotalStockForColor(product: ProductItem, colorId?: string): number {
  return getSizesForColor(product, colorId).reduce((sum, sz) => sum + (sz.stock ?? 0), 0);
}

export function getAvailableStockForSize(
  products: ProductItem[],
  productId: string,
  sizeCode: string,
  colorId?: string
): number {
  const product = products.find((p) => p.id === productId);
  if (!product || product.isActive === false) return 0;
  const resolvedColorId = resolveColorIdForProduct(product, colorId);
  if (product.hiddenColorIds?.includes(resolvedColorId)) return 0;
  const colorSizes = getSizesForColor(product, resolvedColorId);
  const size = colorSizes.find((s) => s.code === sizeCode);
  if (!isSizeOrderable(size)) return 0;
  return Math.max(0, Math.round(size!.stock));
}

export function getCartQuantityForProductSize(
  cart: CartItem[],
  productId: string,
  sizeCode: string,
  colorId?: string
): number {
  return cart.reduce((sum, item) => {
    if (item.productId !== productId || item.sizeCode !== sizeCode) return sum;
    if (colorId && item.color.id !== colorId) return sum;
    return sum + item.quantity;
  }, 0);
}

export function addToCartList(
  cart: CartItem[],
  product: ProductItem,
  color: ColorVariant,
  size: SizeOption,
  qty = 1
): CartItem[] {
  if (product.isActive === false || qty <= 0) return cart;
  if (product.hiddenColorIds?.includes(color.id)) return cart;
  const colorSizes = getSizesForColor(product, color.id);
  const liveSize = colorSizes.find((s) => s.code === size.code) ?? size;
  if (!isSizeOrderable(liveSize)) return cart;

  const availableStock = Math.max(0, Math.round(liveSize.stock));
  const alreadyInCart = getCartQuantityForProductSize(cart, product.id, liveSize.code, color.id);
  const remainingCanAdd = Math.max(0, availableStock - alreadyInCart);
  if (remainingCanAdd <= 0) return cart;

  const addQty = Math.min(Math.max(1, Math.round(qty)), remainingCanAdd);
  const key = buildCartItemKey(product.id, color.id, liveSize.code);
  const existingIndex = cart.findIndex((item) => item.key === key);
  if (existingIndex > -1) {
    return cart.map((item, i) =>
      i === existingIndex ? { ...item, quantity: item.quantity + addQty } : item
    );
  }
  return [
    ...cart,
    {
      key,
      productId: product.id,
      productIndex: product.index,
      name: product.name,
      categoryLabel: product.categoryLabel,
      category: product.category,
      style: product.style,
      priceRon: product.priceRon,
      color,
      sizeCode: liveSize.code,
      sizeLabel: liveSize.label,
      quantity: addQty,
    },
  ];
}

export function updateCartQuantity(
  cart: CartItem[],
  key: string,
  delta: number,
  products?: ProductItem[]
): CartItem[] {
  return cart
    .map((item) => {
      if (item.key !== key) return item;
      let nextQty = item.quantity + delta;
      if (delta > 0 && products) {
        const availableStock = getAvailableStockForSize(
          products,
          item.productId,
          item.sizeCode,
          item.color.id
        );
        nextQty = Math.min(nextQty, availableStock);
      }
      return { ...item, quantity: nextQty };
    })
    .filter((item) => item.quantity > 0);
}

export function removeCartItem(cart: CartItem[], key: string): CartItem[] {
  return cart.filter((item) => item.key !== key);
}

export function reconcileCartWithProducts(
  cart: CartItem[],
  products: ProductItem[]
): CartItem[] {
  const allocatedByVariant = new Map<string, number>();
  const reconciled: CartItem[] = [];

  for (const item of cart) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || product.isActive === false) continue;
    if (product.hiddenColorIds?.includes(item.color.id)) continue;

    const availableStock = getAvailableStockForSize(
      products,
      item.productId,
      item.sizeCode,
      item.color.id
    );
    if (availableStock <= 0) continue;

    const variantKey = `${item.productId}::${item.color.id}::${item.sizeCode}`;
    const alreadyAllocated = allocatedByVariant.get(variantKey) ?? 0;
    const remaining = Math.max(0, availableStock - alreadyAllocated);
    if (remaining <= 0) continue;

    const safeQty = Math.min(item.quantity, remaining);
    allocatedByVariant.set(variantKey, alreadyAllocated + safeQty);

    reconciled.push({
      ...item,
      priceRon: product.priceRon,
      quantity: safeQty,
    });
  }

  return reconciled;
}

export function validateCartStock(
  cart: CartItem[],
  products: ProductItem[]
): { valid: boolean; issues: string[] } {
  if (cart.length === 0) {
    return { valid: false, issues: ['Coșul este gol.'] };
  }

  const requestedByVariant = new Map<
    string,
    {
      name: string;
      colorId: string;
      colorName: string;
      sizeLabel: string;
      productId: string;
      sizeCode: string;
      qty: number;
    }
  >();
  for (const item of cart) {
    const k = `${item.productId}::${item.color.id}::${item.sizeCode}`;
    const existing = requestedByVariant.get(k);
    if (existing) {
      existing.qty += item.quantity;
    } else {
      requestedByVariant.set(k, {
        name: item.name,
        colorId: item.color.id,
        colorName: item.color.name,
        sizeLabel: item.sizeLabel,
        productId: item.productId,
        sizeCode: item.sizeCode,
        qty: item.quantity,
      });
    }
  }

  const issues: string[] = [];
  for (const req of requestedByVariant.values()) {
    const available = getAvailableStockForSize(
      products,
      req.productId,
      req.sizeCode,
      req.colorId
    );
    if (available <= 0) {
      issues.push(
        `Modelul ${req.name} (${req.colorName}, mărimea ${req.sizeLabel}) are stoc epuizat și nu poate fi comandat.`
      );
    } else if (req.qty > available) {
      issues.push(
        `Stoc insuficient pentru ${req.name} (${req.colorName}, mărimea ${req.sizeLabel}): ai ${req.qty} buc. în coș, dar mai sunt doar ${available} buc. în stoc.`
      );
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function roundRon(amount: number): number {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function parsePriceInput(raw: string): number {
  const normalized = String(raw || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    const fallback = Number(normalized);
    if (!Number.isFinite(fallback) || fallback <= 0) return NaN;
    return roundRon(fallback);
  }
  return roundRon(parseFloat(normalized));
}

export function calculateCartTotals(cart: CartItem[]): {
  itemCount: number;
  subtotalRon: number;
  shippingRon: number;
  totalRon: number;
  qualifiesForFreeShipping: boolean;
  remainingForFreeShippingRon: number;
} {
  const itemCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const subtotalRon = roundRon(
    cart.reduce((acc, item) => acc + item.priceRon * item.quantity, 0)
  );
  const qualifiesForFreeShipping = subtotalRon >= FREE_SHIPPING_THRESHOLD_RON || subtotalRon === 0;
  const shippingRon = subtotalRon === 0 ? 0 : qualifiesForFreeShipping ? 0 : STANDARD_SHIPPING_RON;
  const totalRon = roundRon(subtotalRon + shippingRon);
  const remainingForFreeShippingRon = roundRon(
    Math.max(0, FREE_SHIPPING_THRESHOLD_RON - subtotalRon)
  );

  return {
    itemCount,
    subtotalRon,
    shippingRon,
    totalRon,
    qualifiesForFreeShipping,
    remainingForFreeShippingRon,
  };
}

export function formatRon(amount: number): string {
  const rounded = roundRon(amount);
  const hasDecimals = Math.abs(rounded - Math.round(rounded)) > 0.0001;
  return `${rounded.toLocaleString('ro-RO', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })} RON`;
}

export function validateCheckoutForm(input: CheckoutFormInput): CheckoutValidationResult {
  const errors: Partial<Record<keyof CheckoutFormInput, string>> = {};

  if (!input.fullName || input.fullName.trim().length < 3) {
    errors.fullName = 'Introdu numele complet (minim 3 caractere).';
  }

  const cleanPhone = (input.phone || '').replace(/\s+/g, '');
  if (!cleanPhone || !/^(\+?40|0)[0-9]{9}$/.test(cleanPhone)) {
    errors.phone = 'Introdu un număr de telefon valid (ex: 0722123456).';
  }

  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Introdu o adresă de email validă.';
  }

  if (!input.city || input.city.trim().length < 2) {
    errors.city = 'Introdu localitatea de livrare.';
  }

  if (!input.address || input.address.trim().length < 6) {
    errors.address = 'Introdu adresa completă (stradă, număr, bloc/apartament).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function updateProductPrice(
  products: ProductItem[],
  productId: string,
  newPriceRon: number
): ProductItem[] {
  const safePrice = Math.max(1, Math.min(100000, roundRon(Number(newPriceRon) || 0)));
  return products.map((product) =>
    product.id === productId ? { ...product, priceRon: safePrice } : product
  );
}

export function updateProductSizeStock(
  products: ProductItem[],
  productId: string,
  sizeCode: string,
  newStock: number,
  colorId?: string
): ProductItem[] {
  const safeStock = Math.max(0, Math.round(Number(newStock) || 0));
  return products.map((product) => {
    if (product.id !== productId) return product;
    const baseColorSizes = ensureProductColorSizes(product);
    const targetColorId = resolveColorIdForProduct(product, colorId);
    const updatedColorSizes: Record<string, SizeOption[]> = {
      ...baseColorSizes,
      [targetColorId]: (baseColorSizes[targetColorId] || product.sizes).map((sz) =>
        sz.code === sizeCode
          ? {
              ...sz,
              stock: safeStock,
              inStock: safeStock > 0,
            }
          : sz
      ),
    };
    return {
      ...product,
      colorSizes: updatedColorSizes,
      sizes: aggregateSizesFromColorSizes(
        product.sizes,
        updatedColorSizes,
        product.colors.map((c) => c.id)
      ),
    };
  });
}

export function setAllSizesStockForProduct(
  products: ProductItem[],
  productId: string,
  newStock: number,
  colorId?: string
): ProductItem[] {
  const safeStock = Math.max(0, Math.round(Number(newStock) || 0));
  return products.map((product) => {
    if (product.id !== productId) return product;
    const baseColorSizes = ensureProductColorSizes(product);
    const targetColorIds = colorId
      ? [resolveColorIdForProduct(product, colorId)]
      : product.colors.map((c) => c.id);
    const updatedColorSizes: Record<string, SizeOption[]> = { ...baseColorSizes };

    for (const cid of targetColorIds) {
      updatedColorSizes[cid] = (updatedColorSizes[cid] || product.sizes).map((sz) => ({
        ...sz,
        stock: safeStock,
        inStock: safeStock > 0,
      }));
    }

    return {
      ...product,
      colorSizes: updatedColorSizes,
      sizes: aggregateSizesFromColorSizes(
        product.sizes,
        updatedColorSizes,
        product.colors.map((c) => c.id)
      ),
    };
  });
}

export function setProductSizeAvailability(
  products: ProductItem[],
  productId: string,
  sizeCode: string,
  inStock: boolean,
  colorId?: string
): ProductItem[] {
  return products.map((product) => {
    if (product.id !== productId) return product;
    const baseColorSizes = ensureProductColorSizes(product);
    const targetColorId = resolveColorIdForProduct(product, colorId);
    const updatedColorSizes: Record<string, SizeOption[]> = {
      ...baseColorSizes,
      [targetColorId]: (baseColorSizes[targetColorId] || product.sizes).map((sz) => {
        if (sz.code !== sizeCode) return sz;
        const nextStock = inStock ? Math.max(1, sz.stock) : 0;
        return {
          ...sz,
          inStock: nextStock > 0,
          stock: nextStock,
        };
      }),
    };
    return {
      ...product,
      colorSizes: updatedColorSizes,
      sizes: aggregateSizesFromColorSizes(
        product.sizes,
        updatedColorSizes,
        product.colors.map((c) => c.id)
      ),
    };
  });
}

export function setAllSizesAvailabilityForProduct(
  products: ProductItem[],
  productId: string,
  inStock: boolean,
  resetStockToZero = false,
  colorId?: string
): ProductItem[] {
  return products.map((product) => {
    if (product.id !== productId) return product;
    const baseColorSizes = ensureProductColorSizes(product);
    const targetColorIds = colorId
      ? [resolveColorIdForProduct(product, colorId)]
      : product.colors.map((c) => c.id);
    const updatedColorSizes: Record<string, SizeOption[]> = { ...baseColorSizes };

    for (const cid of targetColorIds) {
      updatedColorSizes[cid] = (updatedColorSizes[cid] || product.sizes).map((sz) => {
        const nextStock = !inStock || resetStockToZero ? 0 : Math.max(1, sz.stock);
        return {
          ...sz,
          inStock: nextStock > 0,
          stock: nextStock,
        };
      });
    }

    return {
      ...product,
      colorSizes: updatedColorSizes,
      sizes: aggregateSizesFromColorSizes(
        product.sizes,
        updatedColorSizes,
        product.colors.map((c) => c.id)
      ),
    };
  });
}

export function applyOrderToStock(
  products: ProductItem[],
  items: OrderItemRecord[]
): ProductItem[] {
  let nextProducts = products;
  for (const item of items) {
    const targetProduct = nextProducts.find((p) => p.id === item.productId);
    if (!targetProduct) continue;
    const resolvedColorId = resolveColorIdForProduct(
      targetProduct,
      item.colorId,
      item.colorName
    );
    const colorSizes = getSizesForColor(targetProduct, resolvedColorId);
    const targetSize = colorSizes.find((s) => s.code === item.sizeCode);
    if (targetSize && targetSize.stock > 0) {
      const remaining = Math.max(0, targetSize.stock - item.quantity);
      nextProducts = updateProductSizeStock(
        nextProducts,
        item.productId,
        item.sizeCode,
        remaining,
        resolvedColorId
      );
    }
  }
  return nextProducts;
}

export function getTotalProductStock(product: ProductItem): number {
  const colorSizes = ensureProductColorSizes(product);
  return product.colors.reduce(
    (productSum, color) =>
      productSum +
      (colorSizes[color.id] || []).reduce((sizeSum, sz) => sizeSum + (sz.stock ?? 0), 0),
    0
  );
}

export function getVisibleColorsForProduct(product: ProductItem): ColorVariant[] {
  const hidden = product.hiddenColorIds;
  if (!hidden || hidden.length === 0) return product.colors;
  const hiddenSet = new Set(hidden);
  return product.colors.filter((c) => !hiddenSet.has(c.id));
}

export function isProductVisibleToCustomers(product: ProductItem): boolean {
  if (product.isActive === false) return false;
  return getVisibleColorsForProduct(product).length > 0;
}

export function getVisibleStorefrontProducts(products: ProductItem[]): ProductItem[] {
  const visible: ProductItem[] = [];
  for (const product of products) {
    if (product.isActive === false) continue;
    const visibleColors = getVisibleColorsForProduct(product);
    if (visibleColors.length === 0) continue;
    visible.push({
      ...product,
      colors: visibleColors,
    });
  }
  return visible;
}

export function setProductActive(
  products: ProductItem[],
  productId: string,
  isActive: boolean
): ProductItem[] {
  return products.map((product) =>
    product.id === productId ? { ...product, isActive } : product
  );
}

export function setCategoryProductsActive(
  products: ProductItem[],
  category: GarmentCategory,
  isActive: boolean
): ProductItem[] {
  return products.map((product) =>
    category === 'toate' || product.category === category
      ? { ...product, isActive }
      : product
  );
}

export function toggleProductColorVisibility(
  products: ProductItem[],
  productId: string,
  colorId: string
): ProductItem[] {
  return products.map((product) => {
    if (product.id !== productId) return product;
    if (!product.colors.some((c) => c.id === colorId)) return product;
    const currentHidden = new Set(product.hiddenColorIds ?? []);
    if (currentHidden.has(colorId)) {
      currentHidden.delete(colorId);
    } else {
      currentHidden.add(colorId);
    }
    return {
      ...product,
      hiddenColorIds: Array.from(currentHidden),
    };
  });
}

export const INITIAL_ORDERS: OrderRecord[] = [];


