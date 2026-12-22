export const MAHARASHTRA_CITIES = [
  'Pune',
  'Mumbai',
  'Nashik',
  'Satara',
  'Ratnagiri',
  'Lonavala',
  'Bhandardara',
  'Kolhapur',
  'Aurangabad',
] as const;

export type MaharashtraCity = (typeof MAHARASHTRA_CITIES)[number];

export const ACTIVITY_CATEGORIES = [
  'Trekking',
  'Cycling',
  'Running',
  'Riding',
  'Camping',
  'Sports',
  'Photography',
] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const DIFFICULTY_LEVELS = ['Easy', 'Moderate', 'Challenging'] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];

export const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export interface PlanFilterCriteria {
  query?: string;
  category?: string;
  region?: string;
  difficulty?: string;
  maxDistanceKm?: number;
  womenOnlyOnly?: boolean;
  womenFriendlyOnly?: boolean;
}

export interface FilterablePlan {
  title: string;
  destination: string;
  region: string;
  category: string;
  difficulty: string;
  distanceKm: number;
  womenOnly: boolean;
  womenFriendly: boolean;
  description: string;
}

export function calculateAvailableSpots(groupSize: number, acceptedCount: number): number {
  const safeGroup = Number.isFinite(groupSize) ? Math.max(1, Math.floor(groupSize)) : 1;
  const safeAccepted = Number.isFinite(acceptedCount) ? Math.max(0, Math.floor(acceptedCount)) : 0;
  // Creator occupies 1 spot by default if acceptedCount represents approved members
  return Math.max(0, safeGroup - safeAccepted);
}

export function canRequestToJoin(params: {
  isCreator: boolean;
  availableSpots: number;
  existingStatus: 'none' | 'pending' | 'accepted' | 'rejected';
  womenOnly: boolean;
  userGender?: string | null;
}): { allowed: boolean; reason?: string } {
  if (params.isCreator) {
    return { allowed: false, reason: 'You are leading this plan.' };
  }
  if (params.existingStatus === 'accepted') {
    return { allowed: false, reason: 'You are already in this group.' };
  }
  if (params.existingStatus === 'pending') {
    return { allowed: false, reason: 'Your join request is awaiting approval.' };
  }
  if (params.availableSpots <= 0) {
    return { allowed: false, reason: 'This group is currently full.' };
  }
  if (params.womenOnly && params.userGender && params.userGender !== 'female') {
    return { allowed: false, reason: 'This plan is reserved for women participants.' };
  }
  return { allowed: true };
}

export function filterActivityPlans<T extends FilterablePlan>(
  plans: T[],
  criteria: PlanFilterCriteria,
): T[] {
  const needle = (criteria.query ?? '').trim().toLowerCase();
  return plans.filter((plan) => {
    if (criteria.category && criteria.category !== 'All' && plan.category !== criteria.category) {
      return false;
    }
    if (criteria.region && criteria.region !== 'All' && plan.region !== criteria.region) {
      return false;
    }
    if (criteria.difficulty && criteria.difficulty !== 'All' && plan.difficulty !== criteria.difficulty) {
      return false;
    }
    if (
      typeof criteria.maxDistanceKm === 'number' &&
      criteria.maxDistanceKm > 0 &&
      plan.distanceKm > criteria.maxDistanceKm
    ) {
      return false;
    }
    if (criteria.womenOnlyOnly && !plan.womenOnly) {
      return false;
    }
    if (criteria.womenFriendlyOnly && !plan.womenFriendly && !plan.womenOnly) {
      return false;
    }
    if (needle) {
      const haystack = `${plan.title} ${plan.destination} ${plan.region} ${plan.category} ${plan.description}`.toLowerCase();
      if (!haystack.includes(needle)) {
        return false;
      }
    }
    return true;
  });
}

export function extractHashtags(rawInput: string): string[] {
  const tokens = rawInput
    .split(/[\s,]+/)
    .map((token) => token.trim().replace(/^#+/, '').toLowerCase())
    .filter((token) => token.length >= 2 && token.length <= 32 && /^[a-z0-9_]+$/.test(token));
  return Array.from(new Set(tokens)).slice(0, 8);
}

export function isSafeMediaUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/api/uploads/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function mergeUniqueMessages<T extends { id: number }>(
  existing: T[],
  incoming: T[],
): T[] {
  const byId = new Map<number, T>();
  for (const msg of existing) {
    byId.set(msg.id, msg);
  }
  for (const msg of incoming) {
    byId.set(msg.id, msg);
  }
  return Array.from(byId.values()).sort((a, b) => a.id - b.id);
}

export function formatRelativeTime(isoOrDate: string | Date, nowMs: number = Date.now()): string {
  const ts = typeof isoOrDate === 'string' ? Date.parse(isoOrDate) : isoOrDate.getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  const date = new Date(ts);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatInrFee(feeInr: number): string {
  if (!Number.isFinite(feeInr) || feeInr <= 0) return 'Free';
  return `₹${Math.round(feeInr).toLocaleString('en-IN')}`;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
