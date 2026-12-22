import React, { useEffect, useState } from 'react';
import { BadgeCheck, Mountain, X } from 'lucide-react';
import { getInitials } from '../utils/activityRules';

export function Avatar({
  name,
  color = '#1A5B47',
  src,
  size = 'md',
  isOnline = false,
  className = '',
}: {
  name: string;
  color?: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const sizeClass = {
    xs: 'w-7 h-7 text-[11px]',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-24 h-24 text-2xl',
  }[size];

  return (
    <div className={`relative shrink-0 inline-flex items-center justify-center rounded-full ${sizeClass} ${className}`}>
      {src && !imgError ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover rounded-full bg-[#E6ECE9] dark:bg-[#1E252C]"
        />
      ) : (
        <div
          className="w-full h-full rounded-full flex items-center justify-center font-display font-semibold text-white select-none"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        >
          {getInitials(name)}
        </div>
      )}
      {isOnline && (
        <span
          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-2 ring-white dark:ring-[#13171C]"
          title="Online now"
        />
      )}
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1A5B47]/15 via-[#2E6A7D]/10 to-[#111820]/10 dark:from-[#1A5B47]/30 dark:via-[#1C242C] dark:to-[#0F1419] text-[#355248] dark:text-[#9DB6AD] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Mountain className="w-7 h-7 opacity-70" />
        {fallbackTitle && <span className="text-xs font-medium tracking-tight opacity-85 max-w-[18ch]">{fallbackTitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function VerifiedMark({
  title = 'Verified member',
  organiser = false,
}: {
  title?: string;
  organiser?: boolean;
}) {
  return (
    <BadgeCheck
      className={`w-4 h-4 shrink-0 ${organiser ? 'text-[#B45309] dark:text-[#F59E0B]' : 'text-[#1A5B47] dark:text-[#34A882]'}`}
      aria-label={title}
    />
  );
}

export function ModalSheet({
  open,
  onClose,
  title,
  maxWidth = 'max-w-xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 md:p-6 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[92vh] flex flex-col rounded-t-3xl md:rounded-2xl bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] text-[#111820] dark:text-[#EDF2F0] shadow-2xl overflow-hidden animate-sheet-up`}
      >
        <div className="md:hidden w-10 h-1 rounded-full bg-[#CBD3CE] dark:bg-[#313A44] mx-auto mt-2.5 shrink-0" />
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#EAEFEA] dark:border-[#1E242B] shrink-0">
          <h2 className="font-display text-base font-semibold tracking-tight truncate">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-full text-[#54625D] dark:text-[#98A6A1] hover:bg-[#F0F4F2] dark:hover:bg-[#1D232A] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain flex-1">{children}</div>
      </div>
    </div>
  );
}

export function FeedSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading feed">
      <div className="flex gap-4 overflow-hidden py-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex flex-col items-center gap-2 shrink-0">
            <div className="w-16 h-16 rounded-full skeleton-shimmer" />
            <div className="w-12 h-2.5 rounded skeleton-shimmer" />
          </div>
        ))}
      </div>
      {[1, 2].map((i) => (
        <div key={i} className="rounded-2xl bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] overflow-hidden">
          <div className="flex items-center gap-3 p-4">
            <div className="w-10 h-10 rounded-full skeleton-shimmer" />
            <div className="space-y-2 flex-1">
              <div className="w-32 h-3 rounded skeleton-shimmer" />
              <div className="w-24 h-2.5 rounded skeleton-shimmer" />
            </div>
          </div>
          <div className="aspect-[4/3] w-full skeleton-shimmer" />
          <div className="p-4 space-y-2">
            <div className="w-3/4 h-3 rounded skeleton-shimmer" />
            <div className="w-1/2 h-3 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] p-8 text-center flex flex-col items-center gap-3">
      <div className="w-12 h-12 rounded-full bg-[#EEF3F0] dark:bg-[#1A2128] text-[#1A5B47] dark:text-[#34A882] flex items-center justify-center">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold text-[#111820] dark:text-[#EDF2F0]">{title}</h3>
      <p className="text-sm text-[#5A6762] dark:text-[#98A6A1] max-w-sm leading-relaxed">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
