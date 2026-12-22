import React, { useRef, useState } from 'react';
import { Calendar, Eye, Image as ImageIcon, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { SafeImage } from './Primitives';
import {
  ACTIVITY_CATEGORIES,
  DIFFICULTY_LEVELS,
  MAHARASHTRA_CITIES,
  extractHashtags,
} from '../utils/activityRules';

type CreateTab = 'post' | 'story' | 'plan' | 'event';

export function CreateView({
  defaultTab = 'post',
  onUploadImage,
  onCreatePost,
  onCreateStory,
  onCreatePlan,
  onCreateEvent,
}: {
  defaultTab?: CreateTab;
  onUploadImage: (dataUrl: string) => Promise<string>;
  onCreatePost: (payload: {
    caption: string;
    location: string;
    city: string;
    category: string;
    hashtags: string;
    media: Array<{ url: string; type: 'image' | 'video' }>;
    postType: 'post' | 'activity_update';
  }) => Promise<void>;
  onCreateStory: (payload: {
    mediaUrl: string;
    mediaType: 'image' | 'video';
    caption: string;
    location: string;
    category: string;
  }) => Promise<void>;
  onCreatePlan: (payload: {
    title: string;
    destination: string;
    region: string;
    category: string;
    planDate: string;
    planTime: string;
    groupSize: number;
    difficulty: 'Easy' | 'Moderate' | 'Challenging';
    distanceKm: number;
    womenOnly: boolean;
    womenFriendly: boolean;
    description: string;
    meetingPoint: string;
    imageUrl: string | null;
  }) => Promise<void>;
  onCreateEvent: (payload: {
    title: string;
    destination: string;
    city: string;
    category: string;
    eventDate: string;
    eventTime: string;
    totalSlots: number;
    feeInr: number;
    description: string;
    posterUrl: string | null;
  }) => Promise<void>;
}) {
  const [tab, setTab] = useState<CreateTab>(defaultTab);
  const [previewMode, setPreviewMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Shared photo URLs uploaded by user
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);

  // Post fields
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('Harishchandragad');
  const [city, setCity] = useState<string>('Pune');
  const [category, setCategory] = useState<string>('Trekking');
  const [hashtags, setHashtags] = useState('#sahyadri #maharashtra');
  const [postType, setPostType] = useState<'post' | 'activity_update'>('post');

  // Plan fields
  const [planTitle, setPlanTitle] = useState('');
  const [planDate, setPlanDate] = useState('2027-01-16');
  const [planTime, setPlanTime] = useState('06:00 AM');
  const [groupSize, setGroupSize] = useState(5);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Moderate' | 'Challenging'>('Moderate');
  const [distanceKm, setDistanceKm] = useState(40);
  const [meetingPoint, setMeetingPoint] = useState('Shivajinagar Metro Plaza, Pune');
  const [womenOnly, setWomenOnly] = useState(false);
  const [womenFriendly, setWomenFriendly] = useState(true);

  // Event fields
  const [totalSlots, setTotalSlots] = useState(20);
  const [feeInr, setFeeInr] = useState(500);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      for (const file of files.slice(0, 4)) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          setError('Please choose JPEG, PNG, or WebP images.');
          continue;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Could not read file.'));
          reader.readAsDataURL(file);
        });
        const uploadedUrl = await onUploadImage(dataUrl);
        setMediaUrls((prev) => [...prev, uploadedUrl].slice(0, 6));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (tab === 'post') {
        if (caption.trim().length < 2) throw new Error('Please write a caption.');
        await onCreatePost({
          caption: caption.trim(),
          location: location.trim() || city,
          city,
          category,
          hashtags,
          media: mediaUrls.map((url) => ({ url, type: 'image' })),
          postType,
        });
      } else if (tab === 'story') {
        const cover = mediaUrls[0];
        if (!cover) throw new Error('Please upload a photo for your story.');
        await onCreateStory({
          mediaUrl: cover,
          mediaType: 'image',
          caption: caption.trim(),
          location: location.trim() || city,
          category,
        });
      } else if (tab === 'plan') {
        if (planTitle.trim().length < 3 || caption.trim().length < 10) {
          throw new Error('Add a clear title and brief description (at least 10 characters).');
        }
        await onCreatePlan({
          title: planTitle.trim(),
          destination: location.trim() || city,
          region: city,
          category,
          planDate,
          planTime,
          groupSize,
          difficulty,
          distanceKm,
          womenOnly,
          womenFriendly,
          description: caption.trim(),
          meetingPoint: meetingPoint.trim(),
          imageUrl: mediaUrls[0] ?? null,
        });
      } else {
        if (planTitle.trim().length < 3 || caption.trim().length < 10) {
          throw new Error('Add an event name and description (at least 10 characters).');
        }
        await onCreateEvent({
          title: planTitle.trim(),
          destination: location.trim() || city,
          city,
          category,
          eventDate: planDate,
          eventTime: planTime,
          totalSlots,
          feeInr,
          description: caption.trim(),
          posterUrl: mediaUrls[0] ?? null,
        });
      }
      setCaption('');
      setPlanTitle('');
      setMediaUrls([]);
      setPreviewMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish.');
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: CreateTab; label: string }> = [
    { id: 'post', label: 'Post' },
    { id: 'story', label: 'Story' },
    { id: 'plan', label: 'Activity Plan' },
    { id: 'event', label: 'Event' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">Create & share</h1>
          <p className="text-sm text-[#54625D] dark:text-[#98A6A1] mt-1">
            Publish trail stories, multi-photo posts, or organize a small-group outing across Maharashtra.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewMode((p) => !p)}
          className="min-h-[40px] px-4 rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Eye className="w-4 h-4" /> {previewMode ? 'Back to edit' : 'Preview'}
        </button>
      </div>

      {/* Mode selector */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setError(null);
            }}
            className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap truncate ${
              tab === t.id
                ? 'bg-[#111820] text-white dark:bg-[#EDF2F0] dark:text-[#0B0E11]'
                : 'text-[#54625D] dark:text-[#98A6A1] hover:text-[#111820] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {previewMode ? (
        <div className="rounded-2xl bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] overflow-hidden">
          {mediaUrls[0] && (
            <div className="aspect-[16/10] w-full">
              <SafeImage src={mediaUrls[0]} alt="Preview" className="w-full h-full object-cover" />
            </div>
          )}
          <div className="p-6 space-y-2.5">
            <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">
              {category} · {location || city} · {city}
              {tab === 'plan' ? ` · ${difficulty} · ${groupSize} people` : ''}
            </p>
            {(tab === 'plan' || tab === 'event') && (
              <h2 className="font-display text-xl font-bold">{planTitle || 'Untitled outing'}</h2>
            )}
            <p className="text-sm leading-relaxed text-[#2A3632] dark:text-[#D1DDD8]">
              {caption || 'Your caption will appear here.'}
            </p>
            {tab === 'post' && (
              <p className="text-xs text-[#1A5B47] dark:text-[#34A882]">
                {extractHashtags(hashtags).map((h) => `#${h}`).join('  ')}
              </p>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-5 md:p-6 space-y-5">
          {/* Media uploader */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#2A3632] dark:text-[#CBD5D1] flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4" /> Photos ({mediaUrls.length}/{tab === 'story' ? 1 : 6})
              </span>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple={tab === 'post'}
                onChange={handleFiles}
                className="sr-only"
                id="vaat-image-upload"
              />
              <label
                htmlFor="vaat-image-upload"
                className="min-h-[38px] px-3.5 rounded-xl bg-[#EEF3F0] dark:bg-[#1C232A] text-xs font-semibold text-[#1A5B47] dark:text-[#34A882] flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              >
                <Upload className="w-3.5 h-3.5" /> {uploading ? 'Uploading…' : 'Upload photos'}
              </label>
            </div>

            {mediaUrls.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {mediaUrls.map((url, idx) => (
                  <div key={url} className="relative aspect-square rounded-xl overflow-hidden bg-[#E6ECE9] dark:bg-[#1A2128]">
                    <SafeImage src={url} alt={`Uploaded ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setMediaUrls((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove photo ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full py-8 rounded-2xl border border-dashed border-[#C7D2CD] dark:border-[#2E3842] text-xs text-[#64736E] dark:text-[#8E9C97] flex flex-col items-center gap-1.5 hover:border-[#1A5B47] dark:hover:border-[#34A882] transition-colors"
              >
                <Plus className="w-5 h-5" />
                <span>Add JPEG, PNG, or WebP photos from your device (up to 3.5 MB each)</span>
              </button>
            )}
          </div>

          {(tab === 'plan' || tab === 'event') && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">
                {tab === 'plan' ? 'Plan title' : 'Event name'}
              </span>
              <input
                type="text"
                required
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                placeholder={tab === 'plan' ? 'Harishchandragad Sunrise Trek' : 'Pune Dawn Century Ride'}
                className="w-full min-h-[44px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37] focus:outline-none focus:ring-2 focus:ring-[#1A5B47]/40"
              />
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]"
              >
                {ACTIVITY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">City / region</span>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[44px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]"
              >
                {MAHARASHTRA_CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">Destination</span>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Rajmachi Fort"
                className="w-full min-h-[44px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]"
              />
            </label>
          </div>

          {tab === 'plan' && (
            <div className="space-y-4 border-y border-[#EAEFEA] dark:border-[#1E242B] py-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="space-y-1">
                  <span className="text-xs text-[#54625D] dark:text-[#98A6A1] flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Date
                  </span>
                  <input type="date" value={planDate} onChange={(e) => setPlanDate(e.target.value)} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#54625D] dark:text-[#98A6A1]">Time</span>
                  <input type="text" value={planTime} onChange={(e) => setPlanTime(e.target.value)} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#54625D] dark:text-[#98A6A1]">Group size</span>
                  <input type="number" min={2} max={30} value={groupSize} onChange={(e) => setGroupSize(Number(e.target.value))} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#54625D] dark:text-[#98A6A1]">Difficulty</span>
                  <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'Easy' | 'Moderate' | 'Challenging')} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]">
                    {DIFFICULTY_LEVELS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 space-y-1">
                  <span className="text-xs text-[#54625D] dark:text-[#98A6A1]">Public meetup landmark (no private address)</span>
                  <input type="text" value={meetingPoint} onChange={(e) => setMeetingPoint(e.target.value)} className="w-full min-h-[42px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#54625D] dark:text-[#98A6A1]">Distance (km)</span>
                  <input type="number" min={1} max={500} value={distanceKm} onChange={(e) => setDistanceKm(Number(e.target.value))} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
                </label>
              </div>
              <div className="flex flex-wrap gap-5 text-xs font-medium text-[#2A3632] dark:text-[#CBD5D1]">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={womenFriendly} onChange={(e) => setWomenFriendly(e.target.checked)} className="accent-[#1A5B47]" />
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1A5B47] dark:text-[#34A882]" /> Women-friendly group
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={womenOnly} onChange={(e) => setWomenOnly(e.target.checked)} className="accent-[#1A5B47]" />
                  Women-only activity plan
                </label>
              </div>
            </div>
          )}

          {tab === 'event' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-[#EAEFEA] dark:border-[#1E242B] py-4">
              <label className="space-y-1">
                <span className="text-xs text-[#54625D] dark:text-[#98A6A1]">Date</span>
                <input type="date" value={planDate} onChange={(e) => setPlanDate(e.target.value)} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#54625D] dark:text-[#98A6A1]">Time</span>
                <input type="text" value={planTime} onChange={(e) => setPlanTime(e.target.value)} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#54625D] dark:text-[#98A6A1]">Available slots</span>
                <input type="number" min={2} max={500} value={totalSlots} onChange={(e) => setTotalSlots(Number(e.target.value))} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#54625D] dark:text-[#98A6A1]">Fee (INR, 0 = Free)</span>
                <input type="number" min={0} max={50000} value={feeInr} onChange={(e) => setFeeInr(Number(e.target.value))} className="w-full min-h-[42px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]" />
              </label>
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">
              {tab === 'post' || tab === 'story' ? 'Caption' : 'Plan / event overview'}
            </span>
            <textarea
              rows={4}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Share route tips, pace, gear reminders, or why you love this spot…"
              className="w-full rounded-xl p-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37] focus:outline-none focus:ring-2 focus:ring-[#1A5B47]/40"
            />
          </label>

          {tab === 'post' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">Hashtags</span>
                <input
                  type="text"
                  value={hashtags}
                  onChange={(e) => setHashtags(e.target.value)}
                  placeholder="#sahyadri #lonavala"
                  className="w-full min-h-[44px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">Post type</span>
                <select
                  value={postType}
                  onChange={(e) => setPostType(e.target.value as 'post' | 'activity_update')}
                  className="w-full min-h-[44px] rounded-xl px-3 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37]"
                >
                  <option value="post">Photo post</option>
                  <option value="activity_update">Activity update</option>
                </select>
              </label>
            </div>
          )}

          {error && (
            <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#3F1D1D] px-3.5 py-2.5 rounded-xl">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || uploading}
            className="w-full min-h-[48px] rounded-xl bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] dark:hover:bg-[#2B9371] text-white dark:text-[#0B0E11] text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Publishing…'
              : tab === 'post'
              ? 'Publish post'
              : tab === 'story'
              ? 'Share story'
              : tab === 'plan'
              ? 'Create activity plan'
              : 'Publish event'}
          </button>
        </form>
      )}
    </div>
  );
}
