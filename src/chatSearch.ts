import {
  CATEGORY_SUBCATEGORIES,
  OAKLAND_NEIGHBORHOODS,
  formatCostTier,
  formatGradeSpan,
  getActivityCategories,
  getActivitySubcategories,
  getCostTierRank,
} from './constants';
import type { Activity, GradeLevel, PrimaryCategory } from './types';

export interface CompactCatalogItem {
  id: string;
  name: string;
  programType: 'after_school' | 'day_camp';
  breakTypes?: string[];
  neighborhood: string;
  city: string;
  address: string;
  grades: string;
  ages: string;
  categories: PrimaryCategory[];
  costTier: string;
  financialAid: boolean;
  website: string;
  phone: string;
  email: string;
  description: string;
  vibeSummary: string;
  lovedFor: string[];
  watchOuts: string[];
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'in', 'on', 'at', 'to', 'of', 'with',
  'by', 'is', 'are', 'was', 'be', 'do', 'does', 'did', 'have', 'has', 'can',
  'could', 'would', 'should', 'will', 'what', 'which', 'who', 'where', 'when',
  'how', 'why', 'my', 'our', 'me', 'us', 'we', 'i', 'you', 'your', 'kid', 'kids',
  'child', 'children', 'son', 'daughter', 'near', 'around', 'close', 'about',
  'from', 'that', 'this', 'these', 'those', 'any', 'some', 'good', 'best',
  'great', 'find', 'show', 'list', 'looking', 'want', 'need', 'year', 'old',
  'years', 'grade', 'grades', 'class', 'classes', 'program', 'programs',
  'activity', 'activities', 'after', 'school', 'there', 'they', 'them', 'their',
  'say', 'parents', 'reviews', 'review', 'does', 'open', 'offer', 'offers',
]);

function extractRequestedGrades(q: string): GradeLevel[] {
  const out = new Set<GradeLevel>();
  if (/\b(kindergarten|kinder|grade\s*k|\bk\b|tk\s*[-–]?\s*k|5\s*-?\s*year|5yo)\b/i.test(q)) {
    out.add('K');
  }
  const ageMatch = q.match(/\b(\d{1,2})\s*-?\s*(?:year|yr)s?\s*-?\s*old\b/i);
  if (ageMatch) {
    const age = Number(ageMatch[1]);
    const idx = age - 5;
    const grades: GradeLevel[] = ['K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
    if (idx >= 0 && idx < grades.length) out.add(grades[idx]);
    if (idx - 1 >= 0 && idx - 1 < grades.length) out.add(grades[idx - 1]);
  }
  const ordinalRe = /\b(1st|2nd|3rd|[4-9]th|1[0-2]th)\s*(?:grade|grader)?\b/gi;
  let m: RegExpExecArray | null;
  while ((m = ordinalRe.exec(q)) !== null) {
    out.add(m[1].replace(/\D/g, '') as GradeLevel);
  }
  const gradeRe = /\bgrade\s*(1[0-2]|[1-9])\b/gi;
  while ((m = gradeRe.exec(q)) !== null) {
    out.add(m[1] as GradeLevel);
  }
  if (/\belementary\b/i.test(q)) {
    (['K', '1', '2', '3', '4', '5'] as GradeLevel[]).forEach((g) => out.add(g));
  }
  if (/\bmiddle\s*school|tween\b/i.test(q)) {
    (['6', '7', '8'] as GradeLevel[]).forEach((g) => out.add(g));
  }
  if (/\bhigh\s*school|teen\b/i.test(q)) {
    (['9', '10', '11', '12'] as GradeLevel[]).forEach((g) => out.add(g));
  }
  return Array.from(out);
}

export function findRelevantActivities(
  query: string,
  activities: Activity[],
  limit = 24
): Activity[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const wantsCamp = /\b(camp|camps|break|holiday|thanksgiving|winter break|spring break|no[- ]school)\b/i.test(q);
  const wantsAfterSchool = /\b(after[- ]?school|weekly|ongoing|lessons?|tutoring)\b/i.test(q);
  const wantsFree = /\bfree\b/i.test(q);
  const wantsBudget = /\b(budget|affordable|cheap|low[- ]cost|inexpensive)\b/i.test(q) || /(?<!\$)\$(?!\$)/.test(q);
  const wantsAid = /\b(financial\s*aid|scholarship|sliding\s*scale|subsidized)\b/i.test(q);
  const wantsOakland = /\boakland\b/i.test(q);

  const requestedBreak =
    /thanksgiving/.test(q) ? 'thanksgiving'
    : /winter/.test(q) ? 'winter'
    : /spring/.test(q) ? 'spring'
    : /holiday|single[- ]day|no[- ]school|mlk|president/.test(q) ? 'single_day'
    : null;

  const requestedGrades = extractRequestedGrades(q);

  const tokens = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const oaklandSet = new Set(OAKLAND_NEIGHBORHOODS.map((n) => n.toLowerCase()));

  const requestedSubKeys = new Map<PrimaryCategory, Set<string>>();
  (Object.keys(CATEGORY_SUBCATEGORIES) as PrimaryCategory[]).forEach((cat) => {
    const opts = CATEGORY_SUBCATEGORIES[cat] || [];
    const matched = opts.filter((o) => o.patterns.some((re) => re.test(q))).map((o) => o.key);
    if (matched.length > 0) {
      requestedSubKeys.set(cat, new Set(matched));
    }
  });

  const scored = activities.map((act) => {
    let score = 0;
    const nameL = act.name.toLowerCase();
    const orgL = (act.organization || '').toLowerCase();
    const nbL = act.neighborhood.toLowerCase();
    const cityL = act.city.toLowerCase();
    const addrL = (act.address || '').toLowerCase();
    const descL = (act.description || '').toLowerCase();
    const tagsL = (act.tags || []).join(' ').toLowerCase();
    const revL = [
      act.reviewsSummary?.vibeSummary || '',
      ...(act.reviewsSummary?.lovedFor || []),
      ...(act.reviewsSummary?.watchOuts || []),
    ]
      .join(' ')
      .toLowerCase();
    const haystack = `${nameL} ${orgL} ${nbL} ${cityL} ${addrL} ${descL} ${tagsL} ${revL}`;

    // Exact phrase/name boost
    if (nameL.length >= 4 && q.includes(nameL)) score += 60;
    else if (orgL.length >= 4 && q.includes(orgL)) score += 40;

    // Program type intent
    if (wantsCamp && !wantsAfterSchool) {
      score += act.programType === 'day_camp' ? 18 : -8;
    } else if (wantsAfterSchool && !wantsCamp) {
      score += act.programType !== 'day_camp' ? 10 : -4;
    }
    if (requestedBreak && act.programType === 'day_camp') {
      if ((act.breakTypes || []).includes(requestedBreak)) score += 16;
    }

    // Location match
    if (nbL && q.includes(nbL)) score += 16;
    if (cityL && q.includes(cityL)) score += 12;
    if (wantsOakland && oaklandSet.has(nbL)) score += 7;
    if (/94602/.test(q) && /94602|glenview|dimond/.test(addrL + ' ' + nbL)) score += 14;
    if (/94611/.test(q) && /94611|montclair|piedmont/.test(addrL + ' ' + nbL)) score += 14;
    if (/94610/.test(q) && /94610|grand lake|lake merritt|piedmont/.test(addrL + ' ' + nbL)) score += 14;
    if (/94618/.test(q) && /94618|rockridge/.test(addrL + ' ' + nbL)) score += 14;
    if (/94609/.test(q) && /94609|temescal|bushrod/.test(addrL + ' ' + nbL)) score += 14;
    if (/94619/.test(q) && /94619|redwood heights|laurel/.test(addrL + ' ' + nbL)) score += 14;
    if (/94501|94502/.test(q) && /alameda/.test(cityL)) score += 14;
    if (/947\d\d/.test(q) && /berkeley/.test(cityL)) score += 14;
    if (/9457\d/.test(q) && /san leandro/.test(cityL)) score += 14;
    if (/94608/.test(q) && /emeryville/.test(cityL)) score += 14;

    // Grades / age match
    if (requestedGrades.length > 0) {
      const actGrades = act.grades || [];
      if (requestedGrades.some((g) => actGrades.includes(g))) score += 10;
      else score -= 6;
    }

    // Cost intent
    const rank = getCostTierRank(act.cost);
    if (wantsFree) score += rank === 0 ? 18 : -10;
    else if (wantsBudget) score += rank <= 1 ? 14 : -4;
    if (wantsAid && act.cost.financialAid) score += 10;

    // Category & subcategory intent
    const actCats = getActivityCategories(act);
    requestedSubKeys.forEach((keys, cat) => {
      if (actCats.includes(cat)) {
        const actSubs = getActivitySubcategories(act, cat);
        if (actSubs.some((k) => keys.has(k))) score += 20;
      }
    });

    // Keyword scoring
    for (const tok of tokens) {
      if (nameL.includes(tok)) score += 10;
      else if (orgL.includes(tok)) score += 7;
      else if (tagsL.includes(tok)) score += 6;
      else if (nbL.includes(tok) || cityL.includes(tok)) score += 5;
      else if (descL.includes(tok)) score += 3;
      else if (revL.includes(tok)) score += 2;
      else if (haystack.includes(tok)) score += 1;
    }

    // Small bump for having independent parent reviews
    if (score > 0 && (act.reviewsSummary?.vibeSummary || '').trim()) {
      score += 1;
    }

    return { act, score };
  });

  scored.sort((a, b) => b.score - a.score || a.act.name.localeCompare(b.act.name));

  const positive = scored.filter((s) => s.score > 0);
  if (positive.length > 0) {
    return positive.slice(0, limit).map((s) => s.act);
  }
  return activities.slice(0, limit);
}

export function toCompactCatalogItem(a: Activity): CompactCatalogItem {
  return {
    id: a.id,
    name: a.name,
    programType: a.programType,
    ...(a.breakTypes?.length ? { breakTypes: a.breakTypes } : {}),
    neighborhood: a.neighborhood,
    city: a.city,
    address: a.address,
    grades: formatGradeSpan(a.grades),
    ages: a.ages.label,
    categories: getActivityCategories(a),
    costTier: formatCostTier(a.cost),
    financialAid: Boolean(a.cost.financialAid),
    website: a.contact?.website || a.registration.url,
    phone: a.contact?.phone || '',
    email: a.contact?.email || '',
    description: a.description.slice(0, 260),
    vibeSummary: (a.reviewsSummary?.vibeSummary || '').slice(0, 220),
    lovedFor: (a.reviewsSummary?.lovedFor || []).slice(0, 3),
    watchOuts: (a.reviewsSummary?.watchOuts || []).slice(0, 2),
  };
}

export function buildLocalFallbackReply(query: string, matches: Activity[]): {
  reply: string;
  matchedIds: string[];
} {
  const top = matches.slice(0, 5);
  if (top.length === 0) {
    return {
      reply: `I couldn't find a direct catalog match for "${query}". Try asking with a grade (like K or 3rd), sport/activity, or neighborhood (like Glenview, Piedmont, or Berkeley).`,
      matchedIds: [],
    };
  }
  const lines = top.map(
    (a) =>
      `- **${a.name}** (${a.neighborhood}, ${formatGradeSpan(a.grades)}, ${formatCostTier(a.cost)})`
  );
  return {
    reply: [
      `Here are the closest matches from our catalog for "${query}":`,
      ...lines,
      '',
      'Click any card below to view contact info, third-party parent reviews, and the official website. (Live AI answers and real-time provider website lookups activate once the Gemini Worker URL is connected.)',
    ].join('\n'),
    matchedIds: top.map((a) => a.id),
  };
}
