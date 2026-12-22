import React, { useState } from 'react';
import {
  Award,
  Ban,
  Bookmark,
  Flag,
  LogOut,
  MapPin,
  MessageCircle,
  Settings,
  Share2,
  Shield,
  ShieldAlert,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type { PostItem, PublicUser } from '../types';
import { Avatar, EmptyState, ModalSheet, SafeImage, VerifiedMark } from './Primitives';
import { ACTIVITY_CATEGORIES, EXPERIENCE_LEVELS, MAHARASHTRA_CITIES } from '../utils/activityRules';

export function ProfileView({
  profileUser,
  posts,
  savedPosts,
  activityHistory,
  isSelf,
  onSignInPrompt,
  onSignOut,
  onFollowToggle,
  onConnectRequest,
  onMessageUser,
  onShareProfile,
  onBlockUser,
  onReportUser,
  onUpdateProfile,
  onOpenAdmin,
  onOpenGuidelines,
}: {
  profileUser: PublicUser | null;
  posts: PostItem[];
  savedPosts: PostItem[];
  activityHistory: Array<{ id: number; title: string; destination: string; category: string; planDate: string; difficulty: string; region: string }>;
  isSelf: boolean;
  onSignInPrompt: () => void;
  onSignOut: () => void;
  onFollowToggle: (userId: number) => Promise<void>;
  onConnectRequest: (userId: number) => Promise<void>;
  onMessageUser: (userId: number) => Promise<void>;
  onShareProfile: (user: PublicUser) => void;
  onBlockUser: (userId: number) => Promise<void>;
  onReportUser: (target: { type: 'user'; id: number; label: string }) => void;
  onUpdateProfile: (payload: Record<string, unknown>) => Promise<void>;
  onOpenAdmin: () => void;
  onOpenGuidelines: () => void;
}) {
  const [subTab, setSubTab] = useState<'posts' | 'saved' | 'history' | 'badges'>('posts');
  const [editOpen, setEditOpen] = useState(false);

  // Edit form state
  const [displayName, setDisplayName] = useState(profileUser?.displayName ?? '');
  const [bio, setBio] = useState(profileUser?.bio ?? '');
  const [city, setCity] = useState(profileUser?.city ?? 'Pune');
  const [experienceLevel, setExperienceLevel] = useState(profileUser?.experienceLevel ?? 'Beginner');
  const [interests, setInterests] = useState<string[]>(profileUser?.interests ?? []);
  const [showCityOnly, setShowCityOnly] = useState(profileUser?.showCityOnly ?? true);
  const [showOnlineStatus, setShowOnlineStatus] = useState(profileUser?.showOnlineStatus ?? true);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [gender, setGender] = useState<string>(profileUser?.gender ?? 'prefer_not_to_say');
  const [saving, setSaving] = useState(false);

  if (!profileUser) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <EmptyState
          icon={<Shield className="w-6 h-6" />}
          title="Build your Maharashtra trail profile"
          description="Sign in to track your treks, earn community badges, save favourite routes, and control your location privacy settings."
          action={
            <button
              type="button"
              onClick={onSignInPrompt}
              className="min-h-[44px] px-5 rounded-xl bg-[#1A5B47] text-white text-sm font-semibold"
            >
              Sign in with Google
            </button>
          }
        />
      </div>
    );
  }

  const openEdit = () => {
    setDisplayName(profileUser.displayName);
    setBio(profileUser.bio);
    setCity(profileUser.city);
    setExperienceLevel(profileUser.experienceLevel);
    setInterests(profileUser.interests ?? []);
    setShowCityOnly(profileUser.showCityOnly);
    setShowOnlineStatus(profileUser.showOnlineStatus);
    setGender(profileUser.gender ?? 'prefer_not_to_say');
    setPhoneNumber('');
    setEditOpen(true);
  };

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item].slice(0, 6),
    );
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateProfile({
        displayName,
        bio,
        city,
        experienceLevel,
        interests,
        showCityOnly,
        showOnlineStatus,
        gender,
        ...(phoneNumber.trim() ? { phoneNumber: phoneNumber.trim() } : {}),
      });
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header card with cover & avatar */}
      <section className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl overflow-hidden">
        <div className="relative h-40 md:h-56 bg-gradient-to-br from-[#1A5B47] via-[#244E5C] to-[#111820]">
          {profileUser.coverUrl && (
            <SafeImage src={profileUser.coverUrl} alt={`${profileUser.displayName} cover`} className="w-full h-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
        </div>

        <div className="px-5 md:px-7 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 md:-mt-12 relative z-10">
            <Avatar
              name={profileUser.displayName}
              color={profileUser.avatarColor}
              src={profileUser.avatarUrl}
              size="xl"
              isOnline={profileUser.isOnline}
              className="ring-4 ring-white dark:ring-[#13171C]"
            />

            <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-0">
              {isSelf ? (
                <>
                  <button
                    type="button"
                    onClick={openEdit}
                    className="min-h-[40px] px-4 rounded-xl bg-[#111820] text-white dark:bg-[#EDF2F0] dark:text-[#0B0E11] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Settings className="w-3.5 h-3.5" /> Edit profile
                  </button>
                  {profileUser.role === 'admin' && (
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="min-h-[40px] px-4 rounded-xl bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" /> Admin panel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onShareProfile(profileUser)}
                    aria-label="Share profile"
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] flex items-center justify-center"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    aria-label="Sign out"
                    className="min-h-[40px] px-3 rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] text-xs font-medium flex items-center gap-1.5 text-[#54625D] dark:text-[#98A6A1]"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onFollowToggle(profileUser.id)}
                    className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                      profileUser.isFollowing
                        ? 'bg-[#EEF3F0] dark:bg-[#1D242B] text-[#111820] dark:text-[#EDF2F0]'
                        : 'bg-[#1A5B47] text-white dark:bg-[#34A882] dark:text-[#0B0E11]'
                    }`}
                  >
                    {profileUser.isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                    {profileUser.isFollowing ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onConnectRequest(profileUser.id)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] text-xs font-semibold"
                  >
                    {profileUser.connectionStatus === 'accepted'
                      ? 'Connected'
                      : profileUser.connectionStatus === 'pending_sent'
                      ? 'Request sent'
                      : 'Connect'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onMessageUser(profileUser.id)}
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] flex items-center justify-center"
                    aria-label={`Message ${profileUser.displayName}`}
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareProfile(profileUser)}
                    aria-label={`Share ${profileUser.displayName}'s profile`}
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] flex items-center justify-center"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReportUser({ type: 'user', id: profileUser.id, label: profileUser.displayName })}
                    aria-label={`Report ${profileUser.displayName}`}
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] flex items-center justify-center text-[#64736E] dark:text-[#8E9C97]"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onBlockUser(profileUser.id)}
                    aria-label={`Block ${profileUser.displayName}`}
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] flex items-center justify-center text-[#B91C1C]"
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="font-display text-2xl font-bold tracking-tight">{profileUser.displayName}</h1>
                {profileUser.isVerified && <VerifiedMark organiser={profileUser.isOrganiserVerified} />}
              </div>
              <p className="text-xs text-[#64736E] dark:text-[#8E9C97] flex items-center gap-1.5 flex-wrap mt-0.5">
                <span>@{profileUser.username}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {profileUser.city}, Maharashtra
                </span>
                <span aria-hidden="true">·</span>
                <span>{profileUser.experienceLevel}</span>
                {profileUser.phoneVerified && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#1A5B47] dark:text-[#34A882] font-medium">Phone verified</span>
                  </>
                )}
              </p>
            </div>

            {profileUser.bio && (
              <p className="text-sm text-[#2E3B36] dark:text-[#CFDAD5] max-w-2xl leading-relaxed">{profileUser.bio}</p>
            )}

            {profileUser.interests.length > 0 && (
              <p className="text-xs font-medium text-[#1A5B47] dark:text-[#34A882]">
                {profileUser.interests.join(' · ')}
              </p>
            )}

            {/* Stats row */}
            <div className="flex flex-wrap items-center gap-6 pt-3 border-t border-[#EAEFEA] dark:border-[#1E242B] text-sm">
              <div>
                <span className="font-display font-bold font-mono-num">{profileUser.postsCount ?? posts.length}</span>{' '}
                <span className="text-xs text-[#64736E] dark:text-[#8E9C97]">posts</span>
              </div>
              <div>
                <span className="font-display font-bold font-mono-num">{profileUser.followersCount ?? 0}</span>{' '}
                <span className="text-xs text-[#64736E] dark:text-[#8E9C97]">followers</span>
              </div>
              <div>
                <span className="font-display font-bold font-mono-num">{profileUser.followingCount ?? 0}</span>{' '}
                <span className="text-xs text-[#64736E] dark:text-[#8E9C97]">following</span>
              </div>
              {isSelf && (
                <button
                  type="button"
                  onClick={onOpenGuidelines}
                  className="ml-auto text-xs font-medium text-[#54625D] dark:text-[#98A6A1] hover:text-[#1A5B47] dark:hover:text-[#34A882] underline-offset-2 hover:underline"
                >
                  Safety guidelines
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Profile Tabs */}
      <div className="flex items-center gap-1.5 border-b border-[#E2E7E4] dark:border-[#242B33] pb-1 overflow-x-auto no-scrollbar">
        {([
          { id: 'posts', label: 'Posts' },
          ...(isSelf ? [{ id: 'saved', label: 'Saved' }] : []),
          { id: 'history', label: 'Activity history' },
          { id: 'badges', label: 'Badges' },
        ] as Array<{ id: 'posts' | 'saved' | 'history' | 'badges'; label: string }>).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              subTab === t.id
                ? 'bg-[#111820] text-white dark:bg-[#EDF2F0] dark:text-[#0B0E11]'
                : 'text-[#54625D] dark:text-[#98A6A1] hover:bg-white dark:hover:bg-[#13171C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'posts' && (
        posts.length === 0 ? (
          <EmptyState icon={<MapPin className="w-5 h-5" />} title="No posts yet" description="Trail photos and updates will appear in this gallery." />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {posts.map((p) => (
              <div key={p.id} className="group relative aspect-square rounded-2xl overflow-hidden bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33]">
                <SafeImage
                  src={p.media[0]?.url}
                  alt={p.caption}
                  className="w-full h-full object-cover"
                  fallbackTitle={p.location}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-end text-white">
                  <p className="text-xs font-semibold truncate">{p.location}</p>
                  <p className="text-[11px] opacity-85 font-mono-num">{p.likesCount} likes</p>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {subTab === 'saved' && isSelf && (
        savedPosts.length === 0 ? (
          <EmptyState icon={<Bookmark className="w-5 h-5" />} title="No saved posts yet" description="Tap the bookmark icon on any post to keep trail inspiration handy." />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {savedPosts.map((p) => (
              <div key={p.id} className="relative aspect-square rounded-2xl overflow-hidden bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33]">
                <SafeImage src={p.media[0]?.url} alt={p.caption} className="w-full h-full object-cover" fallbackTitle={p.location} />
                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/75 to-transparent text-white text-xs truncate">
                  {p.location}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {subTab === 'history' && (
        <div className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl divide-y divide-[#EAEFEA] dark:divide-[#1E242B]">
          {activityHistory.length === 0 ? (
            <p className="p-6 text-sm text-[#64736E] dark:text-[#8E9C97]">No hosted activities recorded yet.</p>
          ) : (
            activityHistory.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-display text-sm font-semibold">{item.title}</p>
                  <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">
                    {item.destination} · {item.category} · {item.difficulty}
                  </p>
                </div>
                <span className="text-xs font-mono-num text-[#54625D] dark:text-[#98A6A1] shrink-0">{item.planDate}</span>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'badges' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {profileUser.badges.map((badge) => (
            <div key={badge} className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#EEF3F0] dark:bg-[#1C232A] text-[#1A5B47] dark:text-[#34A882] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display text-sm font-bold">{badge}</p>
                <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">Community achievement</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Profile & Privacy Modal */}
      <ModalSheet open={editOpen} onClose={() => setEditOpen(false)} title="Edit profile & privacy" maxWidth="max-w-lg">
        <form onSubmit={saveProfile} className="p-5 space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">Display name</span>
            <input type="text" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full min-h-[42px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">Bio</span>
            <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full rounded-xl p-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">City</span>
              <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]">
                {MAHARASHTRA_CITIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">Experience</span>
              <select value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]">
                {EXPERIENCE_LEVELS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">Gender (used for women-only activity eligibility)</span>
            <select value={gender} onChange={(e) => setGender(e.target.value)} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]">
              <option value="prefer_not_to_say">Prefer not to say</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </select>
          </label>
          <div className="space-y-2">
            <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">Interests</span>
            <div className="flex flex-wrap gap-1.5">
              {ACTIVITY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleInterest(cat)}
                  className={`px-3 min-h-[34px] rounded-lg text-xs font-semibold ${
                    interests.includes(cat)
                      ? 'bg-[#1A5B47] text-white dark:bg-[#34A882] dark:text-[#0B0E11]'
                      : 'bg-[#EEF3F0] dark:bg-[#1C232A] text-[#4C5A55] dark:text-[#98A6A1]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">
              Optional phone number (stored masked for verification badge only)
            </span>
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder={profileUser.phoneMasked ? `Verified (${profileUser.phoneMasked})` : '+91 98XXXXXXXX'}
              className="w-full min-h-[42px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]"
            />
          </label>
          <div className="space-y-2 pt-2 border-t border-[#EAEFEA] dark:border-[#1E242B] text-xs">
            <label className="flex items-center justify-between gap-2">
              <span>Show city-level location only</span>
              <input type="checkbox" checked={showCityOnly} onChange={(e) => setShowCityOnly(e.target.checked)} className="accent-[#1A5B47]" />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span>Show online status in chat</span>
              <input type="checkbox" checked={showOnlineStatus} onChange={(e) => setShowOnlineStatus(e.target.checked)} className="accent-[#1A5B47]" />
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-[#1A5B47] hover:bg-[#144737] text-white text-sm font-semibold"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
