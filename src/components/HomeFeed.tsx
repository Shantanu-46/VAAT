import React, { useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Plus,
  Send,
  Share2,
} from 'lucide-react';
import type { ActivityPlanItem, PostItem, PublicUser, StoryItem } from '../types';
import { Avatar, EmptyState, SafeImage, VerifiedMark } from './Primitives';
import { ACTIVITY_CATEGORIES, formatRelativeTime } from '../utils/activityRules';

export function HomeFeed({
  stories,
  posts,
  plans,
  suggestedUsers,
  trendingActivities,
  me,
  onOpenStory,
  onOpenCreateStory,
  onOpenPlan,
  onOpenProfile,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onSharePost,
  onToggleFollow,
  onReport,
  onNavigateExploreCategory,
}: {
  stories: StoryItem[];
  posts: PostItem[];
  plans: ActivityPlanItem[];
  suggestedUsers: PublicUser[];
  trendingActivities: Array<{ label: string; region: string; count: number; category: string }>;
  me: PublicUser | null;
  onOpenStory: (idx: number) => void;
  onOpenCreateStory: () => void;
  onOpenPlan: (plan: ActivityPlanItem) => void;
  onOpenProfile: (username: string) => void;
  onToggleLike: (postId: number) => Promise<void>;
  onToggleSave: (postId: number) => Promise<void>;
  onAddComment: (postId: number, content: string) => Promise<void>;
  onSharePost: (post: PostItem) => void;
  onToggleFollow: (userId: number) => Promise<void>;
  onReport: (target: { type: 'post' | 'user'; id: number; label: string }) => void;
  onNavigateExploreCategory: (category: string) => void;
}) {
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [mediaIndex, setMediaIndex] = useState<Record<number, number>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [openComments, setOpenComments] = useState<Record<number, boolean>>({});

  const filteredPosts =
    activeCategory === 'All' ? posts : posts.filter((p) => p.category === activeCategory);

  const submitComment = async (e: React.FormEvent, postId: number) => {
    e.preventDefault();
    const text = (commentDrafts[postId] ?? '').trim();
    if (!text) return;
    await onAddComment(postId, text);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Primary feed column */}
      <div className="lg:col-span-8 space-y-6 min-w-0">
        {/* Stories strip */}
        <section aria-label="Community stories" className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-4">
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={onOpenCreateStory}
              className="flex flex-col items-center gap-1.5 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A5B47] rounded-xl"
            >
              <div className="relative w-16 h-16 rounded-full bg-[#EEF3F0] dark:bg-[#1C232A] flex items-center justify-center border border-dashed border-[#8EA39B] dark:border-[#3D4B55] group-hover:border-[#1A5B47] dark:group-hover:border-[#34A882] transition-colors">
                {me ? (
                  <Avatar name={me.displayName} color={me.avatarColor} src={me.avatarUrl} size="lg" className="opacity-85" />
                ) : (
                  <Plus className="w-6 h-6 text-[#1A5B47] dark:text-[#34A882]" />
                )}
                <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#1A5B47] dark:bg-[#34A882] text-white dark:text-[#0B0E11] flex items-center justify-center ring-2 ring-white dark:ring-[#13171C]">
                  <Plus className="w-3.5 h-3.5" />
                </span>
              </div>
              <span className="text-xs font-medium text-[#3A4742] dark:text-[#B4C1BC] w-16 text-center truncate">
                Your story
              </span>
            </button>

            {stories.map((story, idx) => (
              <button
                key={story.id}
                type="button"
                onClick={() => onOpenStory(idx)}
                className="flex flex-col items-center gap-1.5 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A5B47] rounded-xl"
                aria-label={`View story from ${story.author.displayName}`}
              >
                <div className="p-[2px] rounded-full bg-gradient-to-tr from-[#1A5B47] via-[#2E6A7D] to-[#D97706] group-hover:scale-[1.03] transition-transform">
                  <div className="p-[2px] rounded-full bg-white dark:bg-[#13171C]">
                    <div className="w-[56px] h-[56px] rounded-full overflow-hidden">
                      <SafeImage
                        src={story.mediaUrl}
                        alt={story.location}
                        className="w-full h-full object-cover"
                        fallbackTitle={story.author.displayName}
                      />
                    </div>
                  </div>
                </div>
                <span className="text-xs font-medium text-[#2A3632] dark:text-[#CBD5D1] w-16 text-center truncate">
                  {story.author.displayName.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Category segmented filter bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" role="tablist" aria-label="Filter feed by activity">
          {['All', ...ACTIVITY_CATEGORIES].map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#111820] text-white dark:bg-[#EDF2F0] dark:text-[#0B0E11]'
                    : 'bg-white dark:bg-[#13171C] text-[#4C5A55] dark:text-[#98A6A1] border border-[#E2E7E4] dark:border-[#242B33] hover:text-[#111820] dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Mobile quick upcoming plan card (visible below lg) */}
        {plans.length > 0 && (
          <section className="lg:hidden bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold">Open small-group plans</h2>
              <button
                type="button"
                onClick={() => onNavigateExploreCategory('All')}
                className="text-xs font-semibold text-[#1A5B47] dark:text-[#34A882] whitespace-nowrap"
              >
                View all
              </button>
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {plans.slice(0, 4).map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => onOpenPlan(plan)}
                  className="w-[240px] shrink-0 text-left rounded-xl overflow-hidden border border-[#E6ECE9] dark:border-[#222931] bg-[#FAFBFB] dark:bg-[#0F1317]"
                >
                  <div className="aspect-[16/10] w-full">
                    <SafeImage src={plan.imageUrl} alt={plan.destination} className="w-full h-full object-cover" fallbackTitle={plan.destination} />
                  </div>
                  <div className="p-3 space-y-1">
                    <p className="text-xs text-[#64736E] dark:text-[#8E9C97] truncate">
                      {plan.category} · {plan.difficulty} · {plan.availableSpots} left
                    </p>
                    <p className="font-display text-sm font-semibold truncate">{plan.title}</p>
                    <p className="text-xs text-[#54625D] dark:text-[#98A6A1] font-mono-num truncate">
                      {plan.planDate} · {plan.planTime}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Feed posts */}
        {filteredPosts.length === 0 ? (
          <EmptyState
            icon={<Compass className="w-5 h-5" />}
            title="No posts in this category yet"
            description="Switch to another activity or share the first trail update from your weekend in Maharashtra."
          />
        ) : (
          <div className="space-y-6">
            {filteredPosts.map((post) => {
              const currentSlide = mediaIndex[post.id] ?? 0;
              const mediaList = post.media ?? [];
              const activeMedia = mediaList[currentSlide];
              const commentsShown = openComments[post.id] ?? false;

              return (
                <article
                  key={post.id}
                  className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl overflow-hidden"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(post.author.username)}
                      className="flex items-center gap-3 text-left min-w-0"
                    >
                      <Avatar
                        name={post.author.displayName}
                        color={post.author.avatarColor}
                        src={post.author.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-display text-sm font-semibold truncate">{post.author.displayName}</span>
                          {post.author.isVerified && (
                            <VerifiedMark organiser={post.author.isOrganiserVerified} />
                          )}
                          <span className="text-[11px] text-[#64736E] dark:text-[#8E9C97] font-mono-num shrink-0 whitespace-nowrap">
                            · {formatRelativeTime(post.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-[#54625D] dark:text-[#98A6A1] flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{post.location}</span>
                          <span aria-hidden="true">·</span>
                          <span>{post.category}</span>
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onReport({ type: 'post', id: post.id, label: `post by ${post.author.displayName}` })}
                      aria-label={`Report post by ${post.author.displayName}`}
                      className="min-h-[40px] min-w-[40px] -mr-2 rounded-full flex items-center justify-center text-[#64736E] dark:text-[#8E9C97] hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128]"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Media carousel */}
                  {activeMedia && (
                    <div className="relative aspect-[4/3] bg-[#E8EEEC] dark:bg-[#181E24] overflow-hidden">
                      {activeMedia.type === 'video' ? (
                        <video src={activeMedia.url} controls playsInline className="w-full h-full object-cover" />
                      ) : (
                        <SafeImage
                          src={activeMedia.url}
                          alt={activeMedia.alt || post.caption.slice(0, 80)}
                          className="w-full h-full object-cover"
                          fallbackTitle={post.location}
                        />
                      )}

                      {mediaList.length > 1 && (
                        <>
                          {currentSlide > 0 && (
                            <button
                              type="button"
                              aria-label="Previous image"
                              onClick={() => setMediaIndex((prev) => ({ ...prev, [post.id]: currentSlide - 1 }))}
                              className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                          )}
                          {currentSlide < mediaList.length - 1 && (
                            <button
                              type="button"
                              aria-label="Next image"
                              onClick={() => setMediaIndex((prev) => ({ ...prev, [post.id]: currentSlide + 1 }))}
                              className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          )}
                          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 px-2.5 py-1 rounded-full bg-black/45">
                            {mediaList.map((_, i) => (
                              <span
                                key={i}
                                className={`w-1.5 h-1.5 rounded-full transition-opacity ${
                                  i === currentSlide ? 'bg-white opacity-100' : 'bg-white/50'
                                }`}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Actions & Caption */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleLike(post.id)}
                          aria-label={post.isLiked ? `Unlike post by ${post.author.displayName}` : `Like post by ${post.author.displayName}`}
                          aria-pressed={post.isLiked}
                          className="min-h-[42px] px-2.5 rounded-xl flex items-center gap-1.5 text-sm font-medium hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128] transition-colors"
                        >
                          <Heart
                            className={`w-5 h-5 ${
                              post.isLiked
                                ? 'fill-[#DC2626] text-[#DC2626]'
                                : 'text-[#2D3A35] dark:text-[#CBD5D1]'
                            }`}
                          />
                          <span className="font-mono-num text-xs">{post.likesCount}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpenComments((prev) => ({ ...prev, [post.id]: !commentsShown }))}
                          aria-label={`Comments for post by ${post.author.displayName}`}
                          className="min-h-[42px] px-2.5 rounded-xl flex items-center gap-1.5 text-sm font-medium hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128] transition-colors"
                        >
                          <MessageCircle className="w-5 h-5 text-[#2D3A35] dark:text-[#CBD5D1]" />
                          <span className="font-mono-num text-xs">{post.commentsCount}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSharePost(post)}
                          aria-label={`Share post by ${post.author.displayName}`}
                          className="min-h-[42px] px-2.5 rounded-xl flex items-center justify-center hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128] transition-colors"
                        >
                          <Share2 className="w-4 h-4 text-[#2D3A35] dark:text-[#CBD5D1]" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleSave(post.id)}
                        aria-label={post.isSaved ? `Remove saved post by ${post.author.displayName}` : `Save post by ${post.author.displayName}`}
                        aria-pressed={post.isSaved}
                        className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128] transition-colors"
                      >
                        <Bookmark
                          className={`w-5 h-5 ${
                            post.isSaved
                              ? 'fill-[#1A5B47] text-[#1A5B47] dark:fill-[#34A882] dark:text-[#34A882]'
                              : 'text-[#2D3A35] dark:text-[#CBD5D1]'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-sm leading-relaxed text-[#1E2925] dark:text-[#E2EAE7]">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(post.author.username)}
                          className="font-display font-semibold mr-1.5 hover:underline"
                        >
                          {post.author.username}
                        </button>
                        {post.caption}
                      </p>
                      {post.hashtags.length > 0 && (
                        <p className="text-xs text-[#1A5B47] dark:text-[#34A882] leading-relaxed">
                          {post.hashtags.map((tag) => `#${tag}`).join('  ')}
                        </p>
                      )}
                    </div>

                    {/* Recent comments preview */}
                    {(post.recentComments?.length ?? 0) > 0 && (
                      <div className="space-y-1 pt-1 border-t border-[#F0F4F2] dark:border-[#1D232A]">
                        {post.recentComments!.slice(0, commentsShown ? 10 : 2).map((c) => (
                          <p key={c.id} className="text-xs text-[#3C4A45] dark:text-[#B4C1BC] leading-relaxed">
                            <button
                              type="button"
                              onClick={() => onOpenProfile(c.author.username)}
                              className="font-semibold text-[#111820] dark:text-[#EDF2F0] mr-1.5 hover:underline"
                            >
                              {c.author.username}
                            </button>
                            {c.content}
                          </p>
                        ))}
                      </div>
                    )}

                    {/* Inline comment box */}
                    {commentsShown && (
                      <form onSubmit={(e) => submitComment(e, post.id)} className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={commentDrafts[post.id] ?? ''}
                          onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                          placeholder="Add a comment…"
                          aria-label={`Add a comment on ${post.author.displayName}'s post`}
                          className="flex-1 min-h-[40px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37] focus:outline-none focus:ring-2 focus:ring-[#1A5B47]/40"
                        />
                        <button
                          type="submit"
                          aria-label="Send comment"
                          className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] text-white dark:text-[#0B0E11] flex items-center justify-center transition-colors"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop right rail — clean whitespace & hairline dividers, no card-in-card */}
      <aside className="hidden lg:flex lg:col-span-4 flex-col gap-6 sticky top-20">
        {/* Upcoming Small-Group Plans */}
        <section className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold tracking-tight">Small-group plans</h2>
            <button
              type="button"
              onClick={() => onNavigateExploreCategory('All')}
              className="text-xs font-semibold text-[#1A5B47] dark:text-[#34A882] hover:underline whitespace-nowrap"
            >
              See all
            </button>
          </div>
          <div className="divide-y divide-[#EAEFEA] dark:divide-[#1E242B]">
            {plans.slice(0, 4).map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() => onOpenPlan(plan)}
                className="w-full py-3 first:pt-0 last:pb-0 flex items-center gap-3 text-left group"
              >
                <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-[#E6ECE9] dark:bg-[#1D232A]">
                  <SafeImage src={plan.imageUrl} alt={plan.destination} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" fallbackTitle={plan.region} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-display text-sm font-semibold truncate group-hover:text-[#1A5B47] dark:group-hover:text-[#34A882] transition-colors">
                    {plan.title}
                  </p>
                  <p className="text-xs text-[#54625D] dark:text-[#98A6A1] truncate">
                    {plan.region} · {plan.difficulty} · {plan.planDate}
                  </p>
                  <p className={`text-xs font-medium font-mono-num ${plan.availableSpots > 0 ? 'text-[#1A5B47] dark:text-[#34A882]' : 'text-[#B45309] dark:text-[#F59E0B]'}`}>
                    {plan.availableSpots > 0 ? `${plan.availableSpots} spots open` : 'Waitlist full'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Suggested people */}
        <section className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-sm font-bold tracking-tight">Active across Maharashtra</h2>
          <div className="divide-y divide-[#EAEFEA] dark:divide-[#1E242B]">
            {suggestedUsers.slice(0, 4).map((person) => (
              <div key={person.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenProfile(person.username)}
                  className="flex items-center gap-2.5 text-left min-w-0"
                >
                  <Avatar name={person.displayName} color={person.avatarColor} src={person.avatarUrl} size="sm" isOnline={person.isOnline} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="font-display text-sm font-semibold truncate">{person.displayName}</span>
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
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    person.isFollowing
                      ? 'bg-[#EEF3F0] dark:bg-[#1D242B] text-[#2A3632] dark:text-[#CBD5D1]'
                      : 'bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] text-white dark:text-[#0B0E11]'
                  }`}
                >
                  {person.isFollowing ? 'Following' : 'Follow'}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Trending activities */}
        {trendingActivities.length > 0 && (
          <section className="px-1 space-y-2.5">
            <h2 className="font-display text-xs font-semibold text-[#54625D] dark:text-[#98A6A1]">Trending routes this week</h2>
            <div className="flex flex-col divide-y divide-[#E2E7E4] dark:divide-[#1E242B]">
              {trendingActivities.map((item) => (
                <button
                  key={`${item.region}-${item.category}`}
                  type="button"
                  onClick={() => onNavigateExploreCategory(item.category)}
                  className="py-2 flex items-center justify-between text-left hover:text-[#1A5B47] dark:hover:text-[#34A882] transition-colors"
                >
                  <span className="text-sm font-medium">{item.label}</span>
                  <span className="text-xs text-[#64736E] dark:text-[#8E9C97] font-mono-num">
                    {item.count} {item.count === 1 ? 'plan' : 'plans'}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}
