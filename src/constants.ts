import type { CostTierFilter, DayOfWeek, GradeLevel, PrimaryCategory } from './types';

export const ALL_GRADES: GradeLevel[] = [
  'K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12',
];

export const GRADE_BLOCKS: Record<'K-5' | '6-8' | '9-12', GradeLevel[]> = {
  'K-5': ['K', '1', '2', '3', '4', '5'],
  '6-8': ['6', '7', '8'],
  '9-12': ['9', '10', '11', '12'],
};

export function formatGradeSpan(grades?: GradeLevel[]): string {
  if (!grades || grades.length === 0) return 'Grades K–12';
  const indices = grades
    .map((g) => ALL_GRADES.indexOf(g))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b);
  if (indices.length === 0) return 'Grades K–12';
  // Check contiguous
  const contiguous = indices.every((v, idx) => idx === 0 || v === indices[idx - 1] + 1);
  if (indices.length === 1) return `Grade ${ALL_GRADES[indices[0]]}`;
  if (contiguous) return `Grades ${ALL_GRADES[indices[0]]}–${ALL_GRADES[indices[indices.length - 1]]}`;
  return `Grades ${indices.map((i) => ALL_GRADES[i]).join(', ')}`;
}

export const CATEGORY_COLORS: Record<PrimaryCategory, { hex: string; bg: string; text: string; border: string; short: string }> = {
  'Multi-Activity': {
    hex: '#D97724',
    bg: '#FDF3E7',
    text: '#9A4F10',
    border: '#F2D2B0',
    short: 'Multi-Activity',
  },
  'Arts & Crafts': {
    hex: '#C85A32',
    bg: '#FBF0EC',
    text: '#9B3F1E',
    border: '#F0CFC3',
    short: 'Arts',
  },
  'Music & Performing Arts': {
    hex: '#8C4A7D',
    bg: '#F6EEF4',
    text: '#6A335E',
    border: '#E2C9DC',
    short: 'Music & Theater',
  },
  'Sports & Aquatics': {
    hex: '#1A6B6D',
    bg: '#EAF4F4',
    text: '#134F51',
    border: '#C0DFE0',
    short: 'Sports & Swim',
  },
  'Martial Arts & Climbing': {
    hex: '#B34D3D',
    bg: '#FAEEEB',
    text: '#883427',
    border: '#EAC7C1',
    short: 'Martial Arts',
  },
  'STEM & Coding': {
    hex: '#2E5B9A',
    bg: '#EDF2F9',
    text: '#204271',
    border: '#C6D6EC',
    short: 'STEM & Code',
  },
  'Outdoor & Nature': {
    hex: '#3F7D4C',
    bg: '#EDF6EF',
    text: '#2C5B36',
    border: '#C3DFC8',
    short: 'Nature',
  },
  'Full After-School Care': {
    hex: '#C9821E',
    bg: '#FBF4E8',
    text: '#8E590F',
    border: '#EFD8B2',
    short: 'Full Care',
  },
  'Language': {
    hex: '#0E7C9E',
    bg: '#E9F5F9',
    text: '#0A566E',
    border: '#B8DFEC',
    short: 'Language',
  },
  'Academic & Chess': {
    hex: '#5F558D',
    bg: '#F1EFF8',
    text: '#443C68',
    border: '#D4CEE6',
    short: 'Academic & Chess',
  },
  'Free Library & City Rec': {
    hex: '#2A7B5F',
    bg: '#EAF6F1',
    text: '#1D5944',
    border: '#BCE0D2',
    short: 'Library Programs',
  },
};

export const ALL_CATEGORIES: PrimaryCategory[] = [
  'Multi-Activity',
  'Arts & Crafts',
  'Music & Performing Arts',
  'Sports & Aquatics',
  'Martial Arts & Climbing',
  'STEM & Coding',
  'Outdoor & Nature',
  'Language',
  'Academic & Chess',
  'Free Library & City Rec',
  'Full After-School Care',
];

export const OAKLAND_NEIGHBORHOODS: string[] = [
  'Dimond / Laurel',
  'East Oakland',
  'Fruitvale',
  'Glenview',
  'Jack London',
  'Lake Merritt / Grand Lake',
  'Montclair',
  'Multiple Oakland Sites',
  'North Oakland / Bushrod',
  'Oakland Hills',
  'Piedmont',
  'Piedmont Ave',
  'Redwood Heights',
  'Rockridge',
  'Temescal',
  'Uptown / Downtown',
  'West Oakland',
];

export const NEIGHBORING_CITIES: string[] = [
  'Alameda',
  'Berkeley',
  'El Cerrito',
  'Emeryville',
  'Lafayette (Oakland Bus)',
  'San Leandro',
];

export const ALL_NEIGHBORHOODS: string[] = [
  'Temescal',
  'Rockridge',
  'Lake Merritt / Grand Lake',
  'Glenview',
  'Redwood Heights',
  'Montclair',
  'Piedmont Ave',
  'Dimond / Laurel',
  'Uptown / Downtown',
  'West Oakland',
  'Fruitvale',
  'East Oakland',
  'North Oakland / Bushrod',
  'Jack London',
  'Oakland Hills',
  'Multiple Oakland Sites',
  'Berkeley',
  'Emeryville',
  'Piedmont',
  'Alameda',
  'San Leandro',
  'El Cerrito',
  'Lafayette (Oakland Bus)',
];

export const BREAK_TYPE_LABELS: Record<'single_day' | 'thanksgiving' | 'winter' | 'spring', string> = {
  single_day: 'Single-Day Holidays',
  thanksgiving: 'Thanksgiving',
  winter: 'Winter Break',
  spring: 'Spring Break',
};

export const BREAK_TYPE_KEYS: ('single_day' | 'thanksgiving' | 'winter' | 'spring')[] = [
  'single_day',
  'thanksgiving',
  'winter',
  'spring',
];

export const DAYS_OF_WEEK: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const OAKLAND_CENTER: [number, number] = [37.8075, -122.248];
export const OAKLAND_ZOOM = 12;

export interface SubcategoryOption {
  key: string;
  label: string;
  patterns: RegExp[];
}

export const CATEGORY_SUBCATEGORIES: Partial<Record<PrimaryCategory, SubcategoryOption[]>> = {
  'Sports & Aquatics': [
    { key: 'swim', label: 'Swim', patterns: [/\bswim/i, /\baquatics?\b/i, /\bpool\b/i] },
    { key: 'soccer', label: 'Soccer', patterns: [/\bsoccer\b/i, /\bfutsal\b/i] },
    { key: 'gymnastics', label: 'Gymnastics & Parkour', patterns: [/\bgymnastics?\b/i, /\btumbling\b/i, /\bparkour\b/i, /\bacrobat/i] },
    { key: 'baseball', label: 'Baseball & Softball', patterns: [/\bbaseball\b/i, /\bsoftball\b/i, /\blittle[- ]league\b/i] },
    { key: 'rowing_sailing', label: 'Rowing & Sailing', patterns: [/\browing\b/i, /\bcrew\b/i, /\bsailing\b/i] },
    { key: 'ice_hockey', label: 'Ice Skating & Hockey', patterns: [/\bice[- ]?skat/i, /\bhockey\b/i, /\bfigure[- ]?skat/i] },
    { key: 'tennis', label: 'Tennis', patterns: [/\btennis\b/i] },
    { key: 'lacrosse', label: 'Lacrosse', patterns: [/\blacrosse\b/i] },
    { key: 'basketball', label: 'Basketball', patterns: [/\bbasketball\b/i] },
    { key: 'multi_sport', label: 'Multi-Sport', patterns: [/\bmulti[- ]?sport/i, /\ball[- ]?sports?\b/i] },
  ],
  Language: [
    { key: 'mandarin', label: 'Mandarin', patterns: [/\bmandarin\b/i] },
    { key: 'spanish', label: 'Spanish', patterns: [/\bspanish\b/i, /\bespañol\b/i, /\bespanol\b/i] },
    { key: 'french', label: 'French', patterns: [/\bfrench\b/i, /\bfrançais/i, /\bfrancais/i, /\bfrancophone\b/i] },
    { key: 'japanese', label: 'Japanese', patterns: [/\bjapanese\b/i, /\bkokugo\b/i] },
    { key: 'korean', label: 'Korean', patterns: [/\bkorean\b/i] },
    { key: 'cantonese', label: 'Cantonese', patterns: [/\bcantonese\b/i] },
    { key: 'german', label: 'German', patterns: [/\bgerman\b/i] },
    { key: 'hebrew', label: 'Hebrew', patterns: [/\bhebrew\b/i] },
    { key: 'italian', label: 'Italian', patterns: [/\bitalian\b/i] },
    { key: 'arabic', label: 'Arabic', patterns: [/\barabic\b/i] },
  ],
};

export function getActivityCategories(act: {
  primaryCategory: PrimaryCategory;
  categories?: string[];
}): PrimaryCategory[] {
  const result: PrimaryCategory[] = [];
  if (act.primaryCategory && ALL_CATEGORIES.includes(act.primaryCategory)) {
    result.push(act.primaryCategory);
  }
  for (const c of act.categories || []) {
    if (ALL_CATEGORIES.includes(c as PrimaryCategory) && !result.includes(c as PrimaryCategory)) {
      result.push(c as PrimaryCategory);
    }
  }
  return result.length > 0 ? result : [act.primaryCategory];
}

export function getActivitySubcategories(
  act: {
    primaryCategory: PrimaryCategory;
    name: string;
    categories?: string[];
    tags?: string[];
  },
  forCategory?: PrimaryCategory
): string[] {
  const targetCat = forCategory || act.primaryCategory;
  const opts = CATEGORY_SUBCATEGORIES[targetCat];
  if (!opts) return [];
  if (!getActivityCategories(act).includes(targetCat)) return [];
  const extraCats = (act.categories || []).filter((c) => !ALL_CATEGORIES.includes(c as PrimaryCategory));
  const text = [act.name, ...extraCats, ...(act.tags || [])].join(' ');
  return opts.filter((o) => o.patterns.some((re) => re.test(text))).map((o) => o.key);
}

export const COST_TIER_OPTIONS: { key: CostTierFilter; label: string; title: string }[] = [
  { key: 'FREE', label: 'Free', title: 'Free programs' },
  { key: '$', label: '$', title: 'Budget-friendly ($)' },
  { key: '$$', label: '$$', title: 'Moderate ($$)' },
  { key: '$$$', label: '$$$', title: 'Higher-cost ($$$)' },
  { key: '$$$$', label: '$$$$', title: 'Premium / 1:1 ($$$$)' },
];

export function getCostTierRank(cost: { isFree?: boolean; tier?: string }): number {
  if (cost.isFree || cost.tier === 'free') return 0;
  if (cost.tier === '$' || cost.tier === 'low' || cost.tier === 'budget') return 1;
  if (cost.tier === '$$' || cost.tier === 'moderate' || cost.tier === 'paid') return 2;
  if (cost.tier === '$$$' || cost.tier === 'high' || cost.tier === 'premium') return 3;
  if (cost.tier === '$$$$') return 4;
  return 2;
}

export function formatCostTier(cost: { isFree?: boolean; tier?: string }): 'FREE' | '$' | '$$' | '$$$' | '$$$$' {
  const rank = getCostTierRank(cost);
  if (rank === 0) return 'FREE';
  if (rank === 1) return '$';
  if (rank === 2) return '$$';
  if (rank === 3) return '$$$';
  return '$$$$';
}

export function getCostTierLabel(cost: { isFree?: boolean; tier?: string }): string {
  const rank = getCostTierRank(cost);
  if (rank === 0) return 'Free';
  if (rank === 1) return 'Budget-friendly ($)';
  if (rank === 2) return 'Moderate ($$)';
  if (rank === 3) return 'Higher-cost ($$$)';
  return 'Premium / 1:1 ($$$$)';
}

export function getCategoryColor(cat: string) {
  return (
    CATEGORY_COLORS[cat as PrimaryCategory] || {
      hex: '#1A6B6D',
      bg: '#EAF4F4',
      text: '#134F51',
      border: '#C0DFE0',
      short: cat,
    }
  );
}
