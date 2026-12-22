import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, MapPin, X } from 'lucide-react';
import type { StoryItem } from '../types';
import { Avatar, SafeImage } from './Primitives';
import { formatRelativeTime } from '../utils/activityRules';

export function StoryViewer({
  stories,
  activeIndex,
  onChangeIndex,
  onClose,
  onOpenProfile,
}: {
  stories: StoryItem[];
  activeIndex: number | null;
  onChangeIndex: (idx: number | null) => void;
  onClose: () => void;
  onOpenProfile: (username: string) => void;
}) {
  const story = activeIndex !== null ? stories[activeIndex] : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        onChangeIndex(activeIndex < stories.length - 1 ? activeIndex + 1 : null);
      }
      if (e.key === 'ArrowLeft') {
        onChangeIndex(activeIndex > 0 ? activeIndex - 1 : 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, stories.length, onClose, onChangeIndex]);

  if (activeIndex === null || !story) return null;

  const goPrev = () => onChangeIndex(activeIndex > 0 ? activeIndex - 1 : 0);
  const goNext = () => onChangeIndex(activeIndex < stories.length - 1 ? activeIndex + 1 : null);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-0 md:p-6 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Story by ${story.author.displayName}`}
    >
      <div className="relative w-full h-full md:h-[88vh] md:max-w-[430px] md:rounded-3xl overflow-hidden bg-[#0D1115] flex flex-col">
        {/* Progress bar */}
        <div className="absolute top-3 left-3 right-3 z-20 flex gap-1.5">
          {stories.map((s, idx) => (
            <div key={s.id} className="h-0.5 flex-1 rounded-full bg-white/30 overflow-hidden">
              <div
                className={`h-full bg-white transition-all duration-200 ${
                  idx < activeIndex ? 'w-full' : idx === activeIndex ? 'w-full opacity-95' : 'w-0'
                }`}
              />
            </div>
          ))}
        </div>

        {/* Author bar */}
        <div className="absolute top-6 left-3 right-3 z-20 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProfile(story.author.username);
            }}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <Avatar name={story.author.displayName} color={story.author.avatarColor} src={story.author.avatarUrl} size="sm" />
            <div className="min-w-0 text-white">
              <p className="text-sm font-semibold leading-tight truncate">{story.author.displayName}</p>
              <p className="text-xs text-white/80 truncate">
                {story.location} · {formatRelativeTime(story.createdAt)}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close story viewer"
            className="min-h-[44px] min-w-[44px] rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Media */}
        <div className="relative flex-1 bg-black">
          {story.mediaType === 'video' ? (
            <video src={story.mediaUrl} controls autoPlay playsInline className="w-full h-full object-cover" />
          ) : (
            <SafeImage
              src={story.mediaUrl}
              alt={story.caption || `${story.author.displayName} story`}
              className="w-full h-full object-cover"
              fallbackTitle={story.location}
            />
          )}

          {/* Contrast scrim bottom */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

          {/* Prev/Next controls */}
          {activeIndex > 0 && (
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous story"
              className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/65 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={goNext}
            aria-label={activeIndex < stories.length - 1 ? 'Next story' : 'Finish stories'}
            className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/65 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Caption */}
          <div className="absolute bottom-6 inset-x-5 text-white space-y-2">
            <div className="flex items-center gap-1.5 text-xs text-white/85">
              <MapPin className="w-3.5 h-3.5" />
              <span>{story.location}</span>
              <span aria-hidden="true">·</span>
              <span>{story.category}</span>
            </div>
            {story.caption && <p className="text-sm leading-relaxed text-white/95">{story.caption}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
