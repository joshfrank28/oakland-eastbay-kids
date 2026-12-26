export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export type GradeBand = 'K-5' | '6-8' | '9-12';

export type GradeLevel = 'K' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | '11' | '12';

export type CostTier = 'free' | '$' | '$$' | '$$$' | '$$$$' | 'low' | 'moderate' | 'premium';
export type CostTierFilter = 'FREE' | '$' | '$$' | '$$$' | '$$$$';

export type ProgramType = 'after_school' | 'day_camp';

export type BreakType = 'single_day' | 'thanksgiving' | 'winter' | 'spring';

export type BreakTypeFilter = 'all' | BreakType;

export type CampSeason = 'summer' | 'school_break' | 'both';

export type PrimaryCategory =
  | 'Multi-Activity'
  | 'Arts & Crafts'
  | 'Music & Performing Arts'
  | 'Sports & Aquatics'
  | 'Martial Arts & Climbing'
  | 'STEM & Coding'
  | 'Outdoor & Nature'
  | 'Full After-School Care'
  | 'Language'
  | 'Academic & Chess'
  | 'Free Library & City Rec';

export interface ScrapedReview {
  id: string;
  author: string;
  source: string;
  sourceUrl: string;
  sentiment: 'positive' | 'mixed' | 'caution';
  rating: number | null;
  text: string;
}

export interface ReviewSource {
  name: string;
  url: string;
}

export interface Activity {
  id: string;
  name: string;
  organization: string;
  city: string;
  region: string;
  programType: ProgramType;
  campSeason?: CampSeason;
  breakTypes?: BreakType[];
  neighborhood: string;
  address: string;
  lat: number;
  lng: number;
  primaryCategory: PrimaryCategory;
  categories: string[];
  gradeBands: GradeBand[];
  grades: GradeLevel[];
  ages: {
    min: number;
    max: number;
    label: string;
  };
  schedule: {
    days: DayOfWeek[];
    hours: string;
    latestEndHour: number;
    season: string;
    schoolPickup: boolean;
    extendedCare: boolean;
    pickupNotes?: string;
  };
  cost: {
    display: string;
    monthlyEstimate: number | null;
    tier: CostTier;
    isFree: boolean;
    financialAid: boolean;
    aidNotes: string;
  };
  registration: {
    status: string;
    notes: string;
    url: string;
  };
  contact?: {
    phone?: string;
    email?: string;
    website?: string;
  };
  description: string;
  tags: string[];
  verifiedAt: string;
  verificationStatus: 'verified' | 'community_submitted';
  reviewsSummary: {
    publicRating: number | null;
    publicReviewCount: number;
    vibeSummary: string;
    lovedFor: string[];
    watchOuts: string[];
    sources: ReviewSource[];
  };
  scrapedReviews: ScrapedReview[];
}

export interface DistanceOrigin {
  query: string;
  label: string;
  lat: number;
  lng: number;
}

export type GradeMatchMode = 'any' | 'all';
export type SortOption =
  | 'alpha'
  | 'nearest'
  | 'lowest_cost'
  | 'youngest_first'
  | 'oldest_first';

export interface FilterState {
  search: string;
  category: string;
  subcategories: string[];
  neighborhoods: string[];
  selectedGrades: GradeLevel[];
  gradeMatchMode: GradeMatchMode;
  costTiers: CostTierFilter[];
  distanceOrigin: DistanceOrigin | null;
  radiusMiles: number;
  breakType: BreakTypeFilter;
  hasReviews: boolean;
  sort: SortOption;
  searchAsMapMoves: boolean;
}

export interface MapBoundsBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface NewReviewPayload {
  rating: number;
  reviewerName: string;
  childAge?: string;
  attendedTerm?: string;
  lovedFor?: string;
  watchOuts?: string;
  comment: string;
}

export interface NewActivityPayload {
  name: string;
  organization: string;
  programType?: ProgramType;
  campSeason?: CampSeason;
  breakTypes?: BreakType[];
  neighborhood: string;
  primaryCategory: PrimaryCategory;
  address: string;
  ageMin: number;
  ageMax: number;
  days: DayOfWeek[];
  hours: string;
  costDisplay: string;
  isFree: boolean;
  financialAid: boolean;
  schoolPickup: boolean;
  extendedCare: boolean;
  url: string;
  contactPhone?: string;
  contactEmail?: string;
  submitterEmail?: string;
  submitterNotes?: string;
  description: string;
}

export interface PendingSubmission extends Activity {
  status: 'pending';
  submittedAt: string;
  submitterEmail?: string;
  submitterNotes?: string;
}
