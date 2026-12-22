import React, { useState } from 'react';
import { Calendar, Check, Clock, Flag, MapPin, MessageCircle, ShieldCheck, Users } from 'lucide-react';
import type { ActivityPlanItem, PublicUser } from '../types';
import { Avatar, ModalSheet, SafeImage, VerifiedMark } from './Primitives';
import { canRequestToJoin } from '../utils/activityRules';

export function PlanDetailModal({
  plan,
  me,
  onClose,
  onOpenProfile,
  onRequestJoin,
  onRespondRequest,
  onOpenChat,
  onReport,
}: {
  plan: ActivityPlanItem | null;
  me: PublicUser | null;
  onClose: () => void;
  onOpenProfile: (username: string) => void;
  onRequestJoin: (planId: number, note: string) => Promise<void>;
  onRespondRequest: (planId: number, requestId: number, decision: 'accepted' | 'rejected') => Promise<void>;
  onOpenChat: (conversationId: number) => void;
  onReport: (target: { type: 'plan'; id: number; label: string }) => void;
}) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!plan) return null;

  const isCreator = me?.id === plan.creator.id;
  const eligibility = canRequestToJoin({
    isCreator,
    availableSpots: plan.availableSpots,
    existingStatus: plan.myRequestStatus,
    womenOnly: plan.womenOnly,
    userGender: me?.gender ?? null,
  });

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onRequestJoin(plan.id, note);
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalSheet open={Boolean(plan)} onClose={onClose} title={plan.title} maxWidth="max-w-2xl">
      <div>
        <div className="relative aspect-[16/9] w-full bg-[#E6ECE9] dark:bg-[#192026]">
          <SafeImage src={plan.imageUrl} alt={plan.destination} className="w-full h-full object-cover" fallbackTitle={plan.destination} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 text-white">
            <p className="text-xs text-white/85">
              {plan.category} · {plan.region} · {plan.difficulty}
              {plan.womenOnly ? ' · Women only' : plan.womenFriendly ? ' · Women friendly' : ''}
            </p>
            <h3 className="font-display text-2xl font-bold tracking-tight mt-1">{plan.destination}</h3>
          </div>
        </div>

        <div className="p-5 md:p-6 space-y-6">
          {/* Clean unboxed spec row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[#EAEFEA] dark:border-[#1E242B]">
            <div>
              <p className="text-xs text-[#64736E] dark:text-[#8E9C97] flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Date
              </p>
              <p className="text-sm font-semibold font-mono-num mt-1">{plan.planDate}</p>
            </div>
            <div>
              <p className="text-xs text-[#64736E] dark:text-[#8E9C97] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Start
              </p>
              <p className="text-sm font-semibold font-mono-num mt-1">{plan.planTime}</p>
            </div>
            <div>
              <p className="text-xs text-[#64736E] dark:text-[#8E9C97] flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Group
              </p>
              <p className="text-sm font-semibold font-mono-num mt-1">
                {plan.acceptedCount} / {plan.groupSize} joined
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">Open spots</p>
              <p
                className={`text-sm font-semibold font-mono-num mt-1 ${
                  plan.availableSpots > 0 ? 'text-[#1A5B47] dark:text-[#34A882]' : 'text-[#B45309] dark:text-[#F59E0B]'
                }`}
              >
                {plan.availableSpots > 0 ? `${plan.availableSpots} left` : 'Full'}
              </p>
            </div>
          </div>

          {/* Creator row */}
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile(plan.creator.username);
              }}
              className="flex items-center gap-3 text-left min-w-0"
            >
              <Avatar name={plan.creator.displayName} color={plan.creator.avatarColor} src={plan.creator.avatarUrl} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display font-semibold text-sm truncate">{plan.creator.displayName}</span>
                  {plan.creator.isVerified && <VerifiedMark organiser={plan.creator.isOrganiserVerified} />}
                </div>
                <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">
                  Host · {plan.creator.city} · {plan.creator.experienceLevel}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onReport({ type: 'plan', id: plan.id, label: plan.title })}
              className="min-h-[40px] px-3 rounded-lg text-xs text-[#64736E] dark:text-[#8E9C97] hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128] flex items-center gap-1.5"
            >
              <Flag className="w-3.5 h-3.5" /> Report
            </button>
          </div>

          {/* Plan details */}
          <div className="space-y-3 text-sm leading-relaxed text-[#33413C] dark:text-[#C0CCC7]">
            <p>{plan.description}</p>
            <div className="flex items-start gap-2 text-xs text-[#54625D] dark:text-[#98A6A1] pt-1">
              <MapPin className="w-4 h-4 shrink-0 text-[#1A5B47] dark:text-[#34A882] mt-0.5" />
              <span>
                <strong className="text-[#111820] dark:text-[#EDF2F0]">Public meetup landmark:</strong> {plan.meetingPoint} ({plan.distanceKm} km from hub — exact personal locations are never shared)
              </span>
            </div>
            {(plan.womenOnly || plan.womenFriendly) && (
              <div className="flex items-center gap-2 text-xs text-[#1A5B47] dark:text-[#34A882]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{plan.womenOnly ? 'Women-only group designated by host.' : 'Women-friendly group welcome.'}</span>
              </div>
            )}
          </div>

          {/* Creator approval queue */}
          {isCreator && (
            <div className="border-t border-[#EAEFEA] dark:border-[#1E242B] pt-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-semibold">Join requests</h4>
                {plan.conversationId && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenChat(plan.conversationId!);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A5B47] dark:text-[#34A882] hover:underline"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Open group chat
                  </button>
                )}
              </div>
              {(!plan.requests || plan.requests.length === 0) ? (
                <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">No requests yet. Share this plan to gather your group.</p>
              ) : (
                <div className="divide-y divide-[#EAEFEA] dark:divide-[#1E242B]">
                  {plan.requests.map((jr) => (
                    <div key={jr.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={jr.user.displayName} color={jr.user.avatarColor} src={jr.user.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {jr.user.displayName} · <span className="text-xs text-[#64736E] dark:text-[#8E9C97]">{jr.user.city}</span>
                          </p>
                          {jr.note && <p className="text-xs text-[#54625D] dark:text-[#98A6A1] truncate">"{jr.note}"</p>}
                        </div>
                      </div>
                      {jr.status === 'pending' ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onRespondRequest(plan.id, jr.id, 'rejected')}
                            className="min-h-[36px] px-3 rounded-lg border border-[#DCE3DF] dark:border-[#2A333C] text-xs font-medium hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128]"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondRequest(plan.id, jr.id, 'accepted')}
                            className="min-h-[36px] px-3 rounded-lg bg-[#1A5B47] hover:bg-[#144737] text-white text-xs font-semibold"
                          >
                            Approve
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-[#64736E] dark:text-[#8E9C97] capitalize shrink-0">{jr.status}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Participant action */}
          {!isCreator && (
            <div className="border-t border-[#EAEFEA] dark:border-[#1E242B] pt-5">
              {plan.myRequestStatus === 'accepted' && plan.conversationId ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#1A5B47] dark:text-[#34A882]">
                    <Check className="w-4 h-4" /> You are confirmed for this plan.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenChat(plan.conversationId!);
                    }}
                    className="min-h-[44px] px-5 rounded-xl bg-[#1A5B47] hover:bg-[#144737] text-white text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" /> Open group chat
                  </button>
                </div>
              ) : plan.myRequestStatus === 'pending' ? (
                <p className="text-sm text-[#B45309] dark:text-[#F59E0B] font-medium">
                  Your request is waiting for {plan.creator.displayName} to approve. Once accepted, the private group chat unlocks automatically.
                </p>
              ) : (
                <form onSubmit={handleJoin} className="space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#46544F] dark:text-[#A4B2AD]">
                      Quick intro note for the host (optional)
                    </span>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Your pace, gear, or where you are joining from…"
                      className="w-full min-h-[44px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37] focus:outline-none focus:ring-2 focus:ring-[#1A5B47]/40"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={submitting || (Boolean(me) && !eligibility.allowed)}
                    className="w-full min-h-[48px] rounded-xl bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] dark:hover:bg-[#2B9371] text-white dark:text-[#0B0E11] font-semibold text-sm transition-colors disabled:opacity-55"
                  >
                    {submitting
                      ? 'Sending request…'
                      : me && !eligibility.allowed
                      ? eligibility.reason
                      : 'Request to join group'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </ModalSheet>
  );
}
