import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, EyeOff, ShieldAlert, UserCheck, UserX } from 'lucide-react';
import type { AdminOverview } from '../types';
import { formatInrFee } from '../utils/activityRules';

export function AdminPanel({
  data,
  onBack,
  onModerateUser,
  onResolveReport,
  onModeratePost,
  onModerateEvent,
}: {
  data: AdminOverview;
  onBack: () => void;
  onModerateUser: (userId: number, patch: { isSuspended?: boolean; isOrganiserVerified?: boolean }) => Promise<void>;
  onResolveReport: (reportId: number, status: 'resolved' | 'dismissed') => Promise<void>;
  onModeratePost: (postId: number, isHidden: boolean) => Promise<void>;
  onModerateEvent: (eventId: number, status: 'active' | 'cancelled' | 'removed') => Promise<void>;
}) {
  const [tab, setTab] = useState<'users' | 'reports' | 'posts' | 'events'>('reports');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to profile"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] flex items-center justify-center"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#B45309] dark:text-[#F59E0B]" /> Admin moderation
            </h1>
            <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">
              Manage members, verify organisers, review reports, and moderate content.
            </p>
          </div>
        </div>
      </div>

      {/* Key metrics strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Members', value: data.stats.users },
          { label: 'Posts', value: data.stats.posts },
          { label: 'Activity plans', value: data.stats.plans },
          { label: 'Events', value: data.stats.events },
          { label: 'Open reports', value: data.stats.openReports },
          { label: 'Messages', value: data.stats.messages },
        ].map((stat) => (
          <div key={stat.label} className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-4">
            <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">{stat.label}</p>
            <p className="font-display text-2xl font-bold font-mono-num mt-1">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Tab selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {(['reports', 'users', 'posts', 'events'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold capitalize whitespace-nowrap ${
              tab === t
                ? 'bg-[#111820] text-white dark:bg-[#EDF2F0] dark:text-[#0B0E11]'
                : 'bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] text-[#54625D] dark:text-[#98A6A1]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'reports' && (
        <div className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl divide-y divide-[#EAEFEA] dark:divide-[#1E242B]">
          {data.reports.length === 0 ? (
            <p className="p-6 text-sm text-[#64736E] dark:text-[#8E9C97]">No community reports in the queue.</p>
          ) : (
            data.reports.map((rep) => (
              <div key={rep.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold">
                    {rep.reason} · <span className="text-xs font-normal text-[#64736E] dark:text-[#8E9C97] capitalize">{rep.targetType} #{rep.targetId}</span>
                  </p>
                  <p className="text-xs text-[#54625D] dark:text-[#98A6A1]">
                    Reported by {rep.reporter.displayName}{rep.details ? ` — "${rep.details}"` : ''}
                  </p>
                </div>
                {rep.status === 'open' ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onResolveReport(rep.id, 'dismissed')}
                      className="min-h-[34px] px-3 rounded-lg border border-[#DCE3DF] dark:border-[#2A333C] text-xs font-medium"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveReport(rep.id, 'resolved')}
                      className="min-h-[34px] px-3 rounded-lg bg-[#1A5B47] text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-[#64736E] dark:text-[#8E9C97] capitalize">{rep.status}</span>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[600px]">
            <thead className="border-b border-[#EAEFEA] dark:border-[#1E242B] text-xs text-[#64736E] dark:text-[#8E9C97]">
              <tr>
                <th className="py-3 px-4 font-semibold">Member</th>
                <th className="py-3 px-4 font-semibold">City</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F4F2] dark:divide-[#1C2228]">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold">{u.displayName}</p>
                    <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">@{u.username}</p>
                  </td>
                  <td className="py-3 px-4 text-xs">{u.city}</td>
                  <td className="py-3 px-4 text-xs capitalize">{u.role}</td>
                  <td className="py-3 px-4 text-xs">
                    {u.isSuspended ? 'Suspended' : u.isOrganiserVerified ? 'Verified organiser' : 'Active'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onModerateUser(u.id, { isOrganiserVerified: !u.isOrganiserVerified })}
                        className="min-h-[32px] px-2.5 rounded-lg border border-[#DCE3DF] dark:border-[#2A333C] text-xs font-medium inline-flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" /> {u.isOrganiserVerified ? 'Revoke' : 'Verify host'}
                      </button>
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => onModerateUser(u.id, { isSuspended: !u.isSuspended })}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#FEF2F2] dark:bg-[#3A1919] text-[#B91C1C] dark:text-[#FCA5A5] text-xs font-medium inline-flex items-center gap-1"
                        >
                          <UserX className="w-3.5 h-3.5" /> {u.isSuspended ? 'Restore' : 'Suspend'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'posts' && (
        <div className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl divide-y divide-[#EAEFEA] dark:divide-[#1E242B]">
          {data.posts.map((p) => (
            <div key={p.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{p.caption}</p>
                <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">
                  {p.author.displayName} · {p.city} · {p.category}{p.isHidden ? ' · Hidden' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onModeratePost(p.id, !p.isHidden)}
                className="min-h-[34px] px-3 rounded-lg border border-[#DCE3DF] dark:border-[#2A333C] text-xs font-medium flex items-center gap-1.5 shrink-0"
              >
                <EyeOff className="w-3.5 h-3.5" /> {p.isHidden ? 'Restore' : 'Hide post'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'events' && (
        <div className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl divide-y divide-[#EAEFEA] dark:divide-[#1E242B]">
          {data.events.map((evt) => (
            <div key={evt.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{evt.title}</p>
                <p className="text-xs text-[#64736E] dark:text-[#8E9C97] font-mono-num">
                  {evt.city} · {evt.eventDate} · {formatInrFee(evt.feeInr)} · {evt.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onModerateEvent(evt.id, evt.status === 'active' ? 'removed' : 'active')}
                className="min-h-[34px] px-3 rounded-lg border border-[#DCE3DF] dark:border-[#2A333C] text-xs font-medium shrink-0"
              >
                {evt.status === 'active' ? 'Remove' : 'Restore'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
