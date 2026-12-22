import React, { useMemo, useState } from 'react';
import { Calendar, Grid, Map as MapIcon, MapPin, Search, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react';
import type { ActivityPlanItem, PublicUser } from '../types';
import { Avatar, EmptyState, SafeImage, VerifiedMark } from './Primitives';
import {
  ACTIVITY_CATEGORIES,
  DIFFICULTY_LEVELS,
  EXPERIENCE_LEVELS,
  MAHARASHTRA_CITIES,
  filterActivityPlans,
} from '../utils/activityRules';

// Approximate hub coordinates on a stylized Maharashtra SVG silhouette (never personal GPS!)
const MAHARASHTRA_HUBS: Array<{
  region: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  anchor: 'start' | 'end' | 'middle';
  subtitle: string;
}> = [
  { region: 'Mumbai', x: 112, y: 194, dx: -12, dy: 4, anchor: 'end', subtitle: 'Coastal runs & cycling' },
  { region: 'Lonavala', x: 146, y: 214, dx: -11, dy: 16, anchor: 'end', subtitle: 'Misty ghat climbs' },
  { region: 'Pune', x: 188, y: 224, dx: 12, dy: 4, anchor: 'start', subtitle: 'Sahyadri trekking hub' },
  { region: 'Nashik', x: 184, y: 112, dx: 12, dy: 4, anchor: 'start', subtitle: 'Kalsubai & camps' },
  { region: 'Bhandardara', x: 162, y: 152, dx: 12, dy: 4, anchor: 'start', subtitle: 'Lakeside & forts' },
  { region: 'Satara', x: 196, y: 282, dx: 12, dy: 4, anchor: 'start', subtitle: 'Kaas & ridges' },
  { region: 'Ratnagiri', x: 132, y: 316, dx: -12, dy: 4, anchor: 'end', subtitle: 'Konkan coastal rides' },
  { region: 'Kolhapur', x: 196, y: 340, dx: 12, dy: 4, anchor: 'start', subtitle: 'Southern ghats' },
  { region: 'Aurangabad', x: 294, y: 148, dx: 12, dy: 4, anchor: 'start', subtitle: 'Heritage & trails' },
];

export function ExploreView({
  plans,
  suggestedUsers,
  initialCategory = 'All',
  onOpenPlan,
  onOpenProfile,
  onToggleFollow,
}: {
  plans: ActivityPlanItem[];
  suggestedUsers: PublicUser[];
  initialCategory?: string;
  onOpenPlan: (plan: ActivityPlanItem) => void;
  onOpenProfile: (username: string) => void;
  onToggleFollow: (userId: number) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [region, setRegion] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const [experience, setExperience] = useState('All');
  const [maxDistance, setMaxDistance] = useState<number>(250);
  const [womenOnlyOnly, setWomenOnlyOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [showFilters, setShowFilters] = useState(false);

  const filteredPlans = useMemo(
    () =>
      filterActivityPlans(plans, {
        query,
        category,
        region,
        difficulty,
        maxDistanceKm: maxDistance,
        womenOnlyOnly,
      }),
    [plans, query, category, region, difficulty, maxDistance, womenOnlyOnly],
  );

  const filteredPeople = useMemo(() => {
    const q = query.trim().toLowerCase();
    return suggestedUsers.filter((u) => {
      if (region !== 'All' && u.city !== region) return false;
      if (experience !== 'All' && u.experienceLevel !== experience) return false;
      if (category !== 'All' && !u.interests.includes(category)) return false;
      if (q) {
        const hay = `${u.displayName} ${u.username} ${u.city} ${u.bio} ${u.interests.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [suggestedUsers, query, region, experience, category]);

  const hubCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of plans) {
      counts.set(p.region, (counts.get(p.region) ?? 0) + 1);
    }
    return counts;
  }, [plans]);

  const resetFilters = () => {
    setQuery('');
    setCategory('All');
    setRegion('All');
    setDifficulty('All');
    setExperience('All');
    setMaxDistance(250);
    setWomenOnlyOnly(false);
  };

  return (
    <div className="space-y-6">
      {/* Header + Search + Mode Switch */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-balance">
              Explore Maharashtra
            </h1>
            <p className="text-sm text-[#54625D] dark:text-[#98A6A1] mt-1">
              Discover small-group plans, verified partners, and regional hubs. Exact user locations are never shared.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#111820] text-white dark:bg-[#EDF2F0] dark:text-[#0B0E11]'
                  : 'text-[#54625D] dark:text-[#98A6A1]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" /> Discovery
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              aria-pressed={viewMode === 'map'}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'map'
                  ? 'bg-[#111820] text-white dark:bg-[#EDF2F0] dark:text-[#0B0E11]'
                  : 'text-[#54625D] dark:text-[#98A6A1]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Map view
            </button>
          </div>
        </div>

        {/* Search + Filter toggle */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64736E] dark:text-[#8E9C97] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Harishchandragad, Lonavala cycling, Mumbai runners…"
              aria-label="Search activities, destinations, and people"
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#13171C] border border-[#DCE3DF] dark:border-[#242B33] text-sm focus:outline-none focus:ring-2 focus:ring-[#1A5B47]/40"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            className={`min-h-[46px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              showFilters
                ? 'bg-[#1A5B47] text-white border-[#1A5B47] dark:bg-[#34A882] dark:text-[#0B0E11]'
                : 'bg-white dark:bg-[#13171C] border-[#DCE3DF] dark:border-[#242B33] text-[#1E2925] dark:text-[#E2EAE7]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" /> Filters
          </button>
        </div>

        {/* Category interactive tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {['All', ...ACTIVITY_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                category === cat
                  ? 'bg-[#1A5B47] text-white dark:bg-[#34A882] dark:text-[#0B0E11]'
                  : 'bg-white dark:bg-[#13171C] text-[#4C5A55] dark:text-[#98A6A1] border border-[#E2E7E4] dark:border-[#242B33]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Expandable filter panel */}
        {showFilters && (
          <div className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in">
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#54625D] dark:text-[#98A6A1]">Region</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]"
              >
                <option value="All">All Maharashtra</option>
                {MAHARASHTRA_CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-[#54625D] dark:text-[#98A6A1]">Difficulty</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]"
              >
                <option value="All">Any difficulty</option>
                {DIFFICULTY_LEVELS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-[#54625D] dark:text-[#98A6A1]">Partner experience</span>
              <select
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]"
              >
                <option value="All">Any experience</option>
                {EXPERIENCE_LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </label>

            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium text-[#54625D] dark:text-[#98A6A1]">
                <span>Max distance</span>
                <span className="font-mono-num">{maxDistance} km</span>
              </div>
              <input
                type="range"
                min={10}
                max={250}
                step={10}
                value={maxDistance}
                onChange={(e) => setMaxDistance(Number(e.target.value))}
                className="w-full accent-[#1A5B47] dark:accent-[#34A882]"
              />
              <label className="flex items-center gap-2 text-xs font-medium text-[#2A3632] dark:text-[#CBD5D1] pt-0.5">
                <input
                  type="checkbox"
                  checked={womenOnlyOnly}
                  onChange={(e) => setWomenOnlyOnly(e.target.checked)}
                  className="rounded accent-[#1A5B47]"
                />
                Women-only plans only
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Stylized Maharashtra Regional Map View */}
      {viewMode === 'map' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-5">
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Maharashtra activity hubs</h2>
              <span className="text-xs text-[#64736E] dark:text-[#8E9C97]">Approximate regional zones only</span>
            </div>
            <div className="relative rounded-2xl bg-[#EEF3F0] dark:bg-[#0E1317] border border-[#DCE3DF] dark:border-[#222A32] p-4 flex items-center justify-center">
              <svg viewBox="0 0 540 400" className="w-full max-w-[560px] h-auto" role="img" aria-label="Interactive regional map of Maharashtra activity hubs">
                {/* Stylized Maharashtra state silhouette */}
                <path
                  d="M115,65 L195,55 L285,68 L365,58 L465,68 L490,110 L465,165 L408,198 L392,248 L352,240 L315,275 L258,288 L228,358 L178,365 L142,340 L118,278 L104,218 L100,152 Z"
                  className="fill-white dark:fill-[#161D24] stroke-[#9BB0A8] dark:stroke-[#384752]"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Subtle Western Ghats contour hint */}
                <path
                  d="M132,120 Q158,195 162,250 T175,350"
                  fill="none"
                  className="stroke-[#1A5B47]/25 dark:stroke-[#34A882]/30"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                {MAHARASHTRA_HUBS.map((hub) => {
                  const count = hubCounts.get(hub.region) ?? 0;
                  const active = region === hub.region;
                  return (
                    <g
                      key={hub.region}
                      className="cursor-pointer"
                      onClick={() => setRegion(active ? 'All' : hub.region)}
                      role="button"
                      tabIndex={0}
                      aria-label={`${hub.region}: ${count} active plans`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setRegion(active ? 'All' : hub.region);
                        }
                      }}
                    >
                      <circle
                        cx={hub.x}
                        cy={hub.y}
                        r={active ? 18 : 13}
                        className={active ? 'fill-[#1A5B47]/25 dark:fill-[#34A882]/25' : 'fill-[#1A5B47]/10 dark:fill-[#34A882]/10'}
                      />
                      <circle
                        cx={hub.x}
                        cy={hub.y}
                        r={active ? 7 : 5.5}
                        className={
                          active
                            ? 'fill-[#B45309] dark:fill-[#F59E0B] stroke-white dark:stroke-[#0B0E11]'
                            : 'fill-[#1A5B47] dark:fill-[#34A882] stroke-white dark:stroke-[#0B0E11]'
                        }
                        strokeWidth="2"
                      />
                      <text
                        x={hub.x + hub.dx}
                        y={hub.y + hub.dy}
                        textAnchor={hub.anchor}
                        className="fill-[#1E2925] dark:fill-[#DCE5E1] text-[11px] font-semibold select-none"
                      >
                        {hub.region}{count > 0 ? ` (${count})` : ''}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">
                {region === 'All' ? 'All active hubs' : `${region} plans`}
              </h3>
              {region !== 'All' && (
                <button
                  type="button"
                  onClick={() => setRegion('All')}
                  className="text-xs font-semibold text-[#1A5B47] dark:text-[#34A882] hover:underline"
                >
                  Show all regions
                </button>
              )}
            </div>
            <div className="divide-y divide-[#EAEFEA] dark:divide-[#1E242B] max-h-[416px] overflow-y-auto pr-1">
              {filteredPlans.length === 0 ? (
                <p className="py-8 text-sm text-[#64736E] dark:text-[#8E9C97]">No plans listed in this hub yet.</p>
              ) : (
                filteredPlans.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => onOpenPlan(plan)}
                    className="w-full py-3 flex items-center gap-3 text-left group"
                  >
                    <div className="w-16 h-14 rounded-xl overflow-hidden shrink-0">
                      <SafeImage src={plan.imageUrl} alt={plan.destination} className="w-full h-full object-cover" fallbackTitle={plan.region} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold truncate group-hover:text-[#1A5B47] dark:group-hover:text-[#34A882]">
                        {plan.title}
                      </p>
                      <p className="text-xs text-[#54625D] dark:text-[#98A6A1] truncate">
                        {plan.region} · {plan.difficulty} · {plan.availableSpots} left
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* Visual Discovery Grid (Pinterest-inspired staggered clean presentation) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold tracking-tight">
            Small-group activity plans
            <span className="ml-2 text-sm font-normal text-[#64736E] dark:text-[#8E9C97] font-mono-num">
              ({filteredPlans.length})
            </span>
          </h2>
          {(query || category !== 'All' || region !== 'All' || difficulty !== 'All' || womenOnlyOnly) && (
            <button type="button" onClick={resetFilters} className="text-xs font-semibold text-[#1A5B47] dark:text-[#34A882] hover:underline">
              Clear filters
            </button>
          )}
        </div>

        {filteredPlans.length === 0 ? (
          <EmptyState
            icon={<MapPin className="w-5 h-5" />}
            title="No matching activity plans"
            description="Try widening your distance filter or exploring all Maharashtra regions."
            action={
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[40px] px-4 rounded-xl bg-[#1A5B47] text-white text-xs font-semibold"
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {filteredPlans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() => onOpenPlan(plan)}
                className="group flex flex-col text-left rounded-2xl bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] overflow-hidden hover:border-[#1A5B47]/50 dark:hover:border-[#34A882]/50 transition-colors"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E6ECE9] dark:bg-[#1A2128]">
                  <SafeImage
                    src={plan.imageUrl}
                    alt={plan.destination}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    fallbackTitle={plan.destination}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-white text-xs">
                    <span className="font-medium truncate">{plan.region}</span>
                    <span className="font-mono-num font-semibold">
                      {plan.availableSpots > 0 ? `${plan.availableSpots} spots left` : 'Full'}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col gap-2">
                  <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">
                    {plan.category} · {plan.difficulty}
                    {plan.womenOnly ? ' · Women only' : plan.womenFriendly ? ' · Women friendly' : ''}
                  </p>
                  <h3 className="font-display text-base font-bold leading-snug tracking-tight group-hover:text-[#1A5B47] dark:group-hover:text-[#34A882] transition-colors">
                    {plan.title}
                  </h3>
                  <p className="text-xs text-[#54625D] dark:text-[#98A6A1] line-clamp-2 leading-relaxed">
                    {plan.description}
                  </p>

                  <div className="mt-auto pt-3 border-t border-[#F0F4F2] dark:border-[#1D232A] flex items-center justify-between gap-2 text-xs text-[#4C5A55] dark:text-[#98A6A1]">
                    <span className="flex items-center gap-1.5 font-mono-num">
                      <Calendar className="w-3.5 h-3.5" /> {plan.planDate} · {plan.planTime}
                    </span>
                    <span className="flex items-center gap-1 font-mono-num">
                      <Users className="w-3.5 h-3.5" /> {plan.acceptedCount}/{plan.groupSize}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Nearby People & Partners */}
      <section className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold tracking-tight">Activity partners</h2>
          <span className="text-xs text-[#64736E] dark:text-[#8E9C97] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1A5B47] dark:text-[#34A882]" /> City-level privacy
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPeople.map((person) => (
            <div
              key={person.id}
              className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenProfile(person.username)}
                  className="flex items-center gap-3 text-left min-w-0"
                >
                  <Avatar name={person.displayName} color={person.avatarColor} src={person.avatarUrl} size="md" isOnline={person.isOnline} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="font-display text-sm font-bold truncate">{person.displayName}</span>
                      {person.isVerified && <VerifiedMark organiser={person.isOrganiserVerified} />}
                    </div>
                    <p className="text-xs text-[#64736E] dark:text-[#8E9C97] truncate">
                      {person.city} · {person.experienceLevel}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFollow(person.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                    person.isFollowing
                      ? 'bg-[#EEF3F0] dark:bg-[#1D242B] text-[#2A3632] dark:text-[#CBD5D1]'
                      : 'bg-[#1A5B47] text-white dark:bg-[#34A882] dark:text-[#0B0E11]'
                  }`}
                >
                  {person.isFollowing ? 'Following' : 'Follow'}
                </button>
              </div>
              <p className="text-xs text-[#4C5A55] dark:text-[#98A6A1] line-clamp-2 leading-relaxed">{person.bio}</p>
              <p className="text-xs text-[#1A5B47] dark:text-[#34A882] mt-auto">
                {person.interests.join(' · ')}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
