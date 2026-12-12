export const TAX = {
  GST_PERCENTAGE: 3.0,
};

export const DEFAULT_RATES = {
  GOLD: {
    purity: '24K 99.9%',
    buyPricePerGram: 14370.20,
    sellPricePerGram: 14102.30,
    changeTodayPercentage: 0.8,
    changeValue: 112.30,
  },
  SILVER: {
    purity: '999 Fine Silver',
    buyPricePerGram: 92.14,
    sellPricePerGram: 87.60,
    changeTodayPercentage: 1.2,
    changeValue: 1.10,
  },
};

export const PRESET_AMOUNTS = [500, 1000, 2500, 5000, 10000, 25000];

export const PRICE_LOCK_DURATION_SECONDS = 300; // 5 minutes

export const GULLAK_CATALOG = [
  {
    id: 'house',
    prefix: 'Dream',
    title: 'House',
    cleanImageAsset: 'assets/clean_house.png',
    titleColor: '#1E1B4B',
    gradientColors: ['#EDE9FE', '#E0E7FF'],
    defaultTarget: 500000,
    description: 'Build your dream home stone by stone with gold savings',
  },
  {
    id: 'gold',
    prefix: 'My',
    title: 'Gold Savings',
    cleanImageAsset: 'assets/clean_gold_savings.png',
    titleColor: '#451A03',
    gradientColors: ['#FFFBEB', '#FEF3C7'],
    defaultTarget: 100000,
    description: 'Accumulate physical 24K 999.9 pure hallmarked gold',
  },
  {
    id: 'wedding',
    prefix: 'Perfect',
    title: 'Wedding',
    cleanImageAsset: 'assets/clean_wedding.png',
    titleColor: '#881337',
    gradientColors: ['#FFF1F2', '#FCE7F3'],
    defaultTarget: 300000,
    description: 'Save gold jewelry for the most special day of your life',
  },
  {
    id: 'gift',
    prefix: 'Gifting',
    title: 'Goal',
    cleanImageAsset: 'assets/clean_gift.png',
    titleColor: '#78350F',
    gradientColors: ['#FFFBEB', '#FEF3C7'],
    defaultTarget: 25000,
    description: 'Gift timeless pure gold to loved ones on birthdays & festivals',
  },
  {
    id: 'education',
    prefix: "Child's",
    title: 'Future',
    cleanImageAsset: 'assets/clean_education.png',
    titleColor: '#0F172A',
    gradientColors: ['#F0FDF4', '#E0F2FE'],
    defaultTarget: 200000,
    description: 'Secure higher education and future career milestones',
  },
  {
    id: 'travel',
    prefix: 'Travel',
    title: 'Dream',
    cleanImageAsset: 'assets/clean_travel.png',
    titleColor: '#0C4A6E',
    gradientColors: ['#E0F2FE', '#BAE6FD'],
    defaultTarget: 75000,
    description: 'Fund your dream international vacation without debt',
  },
  {
    id: 'emergency',
    prefix: 'Emergency',
    title: 'Fund',
    cleanImageAsset: 'assets/clean_emergency.png',
    titleColor: '#1E293B',
    gradientColors: ['#F8FAFC', '#F1F5F9'],
    defaultTarget: 150000,
    description: 'A liquid, inflation-protected safety net for rainy days',
  },
  {
    id: 'custom',
    prefix: 'Custom',
    title: 'Goal',
    cleanImageAsset: 'assets/clean_custom.png',
    titleColor: '#7C2D12',
    gradientColors: ['#FFF7ED', '#FFEDD5'],
    defaultTarget: 50000,
    description: 'Create your own personalized gold saving goal',
  },
];

export const SUPPORTED_COUNTRIES = [
  { name: 'India', code: '+91', flag: '🇮🇳', maxLength: 10 },
  { name: 'United Arab Emirates', code: '+971', flag: '🇦🇪', maxLength: 9 },
  { name: 'United States', code: '+1', flag: '🇺🇸', maxLength: 10 },
  { name: 'United Kingdom', code: '+44', flag: '🇬🇧', maxLength: 10 },
  { name: 'Singapore', code: '+65', flag: '🇸🇬', maxLength: 8 },
  { name: 'Australia', code: '+61', flag: '🇦🇺', maxLength: 9 },
  { name: 'Canada', code: '+1', flag: '🇨🇦', maxLength: 10 },
];

export default {
  TAX,
  DEFAULT_RATES,
  PRESET_AMOUNTS,
  PRICE_LOCK_DURATION_SECONDS,
  GULLAK_CATALOG,
  SUPPORTED_COUNTRIES,
};
