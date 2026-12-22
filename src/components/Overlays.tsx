import React, { useState } from 'react';
import { Bell, CheckCheck, Shield, Sparkles, X } from 'lucide-react';
import type { NotificationItem } from '../types';
import { Avatar, EmptyState, ModalSheet } from './Primitives';
import { formatRelativeTime } from '../utils/activityRules';

export function AuthModal({
  open,
  onClose,
  onSignIn,
  reason,
}: {
  open: boolean;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  reason?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await onSignIn();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in was cancelled. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalSheet open={open} onClose={onClose} title="Join Vaat Maharashtra" maxWidth="max-w-md">
      <div className="p-6 space-y-5">
        <div className="space-y-2">
          <h3 className="font-display text-xl font-bold tracking-tight text-[#111820] dark:text-[#EDF2F0]">
            Real people. Small groups. Shared trails.
          </h3>
          <p className="text-sm text-[#54625D] dark:text-[#98A6A1] leading-relaxed">
            {reason ||
              'Sign in to post stories, request spots on Maharashtra treks and rides, join private group chats, and register for local events.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full min-h-[48px] px-5 rounded-xl bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] dark:hover:bg-[#2B9371] text-white dark:text-[#0B0E11] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
        >
          <span>{loading ? 'Opening Google Sign-In…' : 'Continue with Google'}</span>
        </button>

        {error && (
          <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#3F1D1D] px-3 py-2.5 rounded-lg">
            {error}
          </p>
        )}

        <div className="border-t border-[#EAEFEA] dark:border-[#1E242B] pt-4 text-xs text-[#64736E] dark:text-[#8E9C97] space-y-1.5 leading-relaxed">
          <p className="font-medium text-[#111820] dark:text-[#EDF2F0]">Privacy-first by default</p>
          <p>
            Exact live GPS locations are never shared on Vaat. Profiles display city-level regions and optional phone verification is managed in your profile settings.
          </p>
        </div>
      </div>
    </ModalSheet>
  );
}

export function NotificationsDrawer({
  open,
  onClose,
  notifications,
  onMarkAllRead,
  onSelectNotification,
}: {
  open: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onSelectNotification: (n: NotificationItem) => void;
}) {
  return (
    <ModalSheet open={open} onClose={onClose} title="Notifications" maxWidth="max-w-lg">
      <div className="p-4 space-y-3">
        {notifications.length > 0 && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1A5B47] dark:text-[#34A882] hover:underline px-2 py-1"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all read
            </button>
          </div>
        )}

        {notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-5 h-5" />}
            title="You are all caught up"
            description="Likes, comments, join request updates, and group chat alerts will show up right here."
          />
        ) : (
          <div className="divide-y divide-[#EAEFEA] dark:divide-[#1E242B]">
            {notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNotification(n)}
                className={`w-full text-left flex items-start gap-3 py-3.5 px-2 rounded-xl transition-colors hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128] ${
                  !n.isRead ? 'bg-[#1A5B47]/[0.04] dark:bg-[#34A882]/[0.06]' : ''
                }`}
              >
                {n.actor ? (
                  <Avatar
                    name={n.actor.displayName}
                    color={n.actor.avatarColor}
                    src={n.actor.avatarUrl}
                    size="sm"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#EEF3F0] dark:bg-[#1E252C] flex items-center justify-center shrink-0 text-[#1A5B47] dark:text-[#34A882]">
                    <Bell className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#111820] dark:text-[#EDF2F0] truncate">
                      {n.title}
                    </span>
                    <span className="text-xs text-[#64736E] dark:text-[#8E9C97] shrink-0 font-mono-num">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#54625D] dark:text-[#98A6A1] leading-relaxed">{n.body}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </ModalSheet>
  );
}

export function ReportModal({
  target,
  onClose,
  onSubmit,
}: {
  target: { type: 'user' | 'post' | 'plan' | 'event'; id: number; label: string } | null;
  onClose: () => void;
  onSubmit: (payload: { targetType: 'user' | 'post' | 'plan' | 'event'; targetId: number; reason: string; details: string }) => Promise<void>;
}) {
  const [reason, setReason] = useState('Safety concern');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!target) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({ targetType: target.type, targetId: target.id, reason, details });
      setDetails('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalSheet open={Boolean(target)} onClose={onClose} title={`Report ${target.type}`} maxWidth="max-w-md">
      <form onSubmit={handleSave} className="p-5 space-y-4">
        <p className="text-sm text-[#54625D] dark:text-[#98A6A1]">
          Help keep Maharashtra outdoor groups safe. Reporting <span className="font-medium text-[#111820] dark:text-[#EDF2F0]">{target.label}</span> sends this directly to our moderation queue.
        </p>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[#3A4742] dark:text-[#B4C1BC]">Reason</span>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full min-h-[44px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37] focus:outline-none focus:ring-2 focus:ring-[#1A5B47]/40"
          >
            <option>Safety concern</option>
            <option>Harassment or unwanted contact</option>
            <option>Misleading trek / event info</option>
            <option>Spam or commercial promotion</option>
            <option>Inappropriate content</option>
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[#3A4742] dark:text-[#B4C1BC]">Additional details (optional)</span>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            placeholder="Share context so moderators can review accurately…"
            className="w-full rounded-xl p-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37] focus:outline-none focus:ring-2 focus:ring-[#1A5B47]/40"
          />
        </label>

        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] text-sm font-medium hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 min-h-[44px] rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold disabled:opacity-60"
          >
            {submitting ? 'Submitting…' : 'Submit report'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}

export function SafetyGuidelinesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <ModalSheet open={open} onClose={onClose} title="Safety & Community Guidelines" maxWidth="max-w-lg">
      <div className="p-6 space-y-5 text-sm leading-relaxed text-[#46544F] dark:text-[#A4B2AD]">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-[#1A5B47] dark:text-[#34A882] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-display font-semibold text-[#111820] dark:text-[#EDF2F0]">No live location tracking</h3>
            <p className="mt-1">Vaat never broadcasts real-time GPS coordinates. Profiles display city-level hubs, and activity plans use public landmarks for meetups.</p>
          </div>
        </div>
        <div className="border-t border-[#EAEFEA] dark:border-[#1E242B] pt-4 space-y-3">
          <h3 className="font-display font-semibold text-[#111820] dark:text-[#EDF2F0]">Small-group expectations</h3>
          <ul className="space-y-2 list-disc pl-5">
            <li>Respect women-only and women-friendly activity designations strictly.</li>
            <li>Carry essentials (water, ID, basic first aid, headlamp for sunrise treks).</li>
            <li>Practice Leave No Trace across Sahyadri forts, lakes, and Konkan beaches.</li>
            <li>Notify a friend or family member of your meetup landmark and return time.</li>
            <li>Report unsafe conduct immediately using the report menu on any profile, post, or plan.</li>
          </ul>
        </div>
      </div>
    </ModalSheet>
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { id: number; message: string; tone: 'info' | 'error' } | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  return (
    <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] animate-sheet-up">
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg text-sm font-medium border ${
          toast.tone === 'error'
            ? 'bg-[#FEF2F2] dark:bg-[#3A1919] text-[#991B1B] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#7F1D1D]'
            : 'bg-[#111820] dark:bg-[#EDF2F0] text-white dark:text-[#0B0E11] border-transparent'
        }`}
        role="status"
      >
        <Sparkles className="w-4 h-4 shrink-0 hidden" />
        <span>{toast.message}</span>
        <button type="button" onClick={onDismiss} aria-label="Dismiss message" className="opacity-70 hover:opacity-100">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
