import React, { useState } from 'react';
import { Calendar, Check, Clock, MapPin, MessageCircle, Plus, Users } from 'lucide-react';
import type { EventItem } from '../types';
import { Avatar, EmptyState, ModalSheet, SafeImage, VerifiedMark } from './Primitives';
import { formatInrFee } from '../utils/activityRules';

export function EventsView({
  events,
  onRegister,
  onContactOrganiser,
  onOpenProfile,
  onOpenCreateEvent,
}: {
  events: EventItem[];
  onRegister: (eventId: number) => Promise<void>;
  onContactOrganiser: (organiserId: number) => Promise<void>;
  onOpenProfile: (username: string) => void;
  onOpenCreateEvent: () => void;
}) {
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('All');

  const categories = ['All', 'Trekking', 'Cycling', 'Running', 'Camping', 'Riding'];
  const filtered =
    categoryFilter === 'All' ? events : events.filter((e) => e.category === categoryFilter);

  const handleRegister = async (eventId: number) => {
    setBusyId(eventId);
    try {
      await onRegister(eventId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">Events & clubs</h1>
          <p className="text-sm text-[#54625D] dark:text-[#98A6A1] mt-1">
            Guided expeditions, endurance rides, and local community gatherings hosted by Maharashtra organisers.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreateEvent}
          className="min-h-[42px] px-4 rounded-xl bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] dark:hover:bg-[#2B9371] text-white dark:text-[#0B0E11] text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" /> Publish event
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              categoryFilter === cat
                ? 'bg-[#111820] text-white dark:bg-[#EDF2F0] dark:text-[#0B0E11]'
                : 'bg-white dark:bg-[#13171C] text-[#4C5A55] dark:text-[#98A6A1] border border-[#E2E7E4] dark:border-[#242B33]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-5 h-5" />}
          title="No upcoming events here"
          description="Check back soon or publish a meetup for your local trekking or sports club."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((evt) => (
            <article
              key={evt.id}
              className="flex flex-col rounded-2xl bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setSelectedEvent(evt)}
                className="relative aspect-[16/9] w-full text-left overflow-hidden bg-[#E6ECE9] dark:bg-[#1A2128] group"
              >
                <SafeImage
                  src={evt.posterUrl}
                  alt={evt.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  fallbackTitle={evt.destination}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-2 text-white">
                  <span className="text-xs text-white/90 truncate">
                    {evt.category} · {evt.city}
                  </span>
                  <span className="font-mono-num text-sm font-bold shrink-0">{formatInrFee(evt.feeInr)}</span>
                </div>
              </button>

              <div className="p-5 flex-1 flex flex-col gap-3">
                <button type="button" onClick={() => setSelectedEvent(evt)} className="text-left">
                  <h2 className="font-display text-lg font-bold tracking-tight hover:text-[#1A5B47] dark:hover:text-[#34A882] transition-colors">
                    {evt.title}
                  </h2>
                </button>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#54625D] dark:text-[#98A6A1]">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {evt.destination}
                  </span>
                  <span className="flex items-center gap-1 font-mono-num">
                    <Calendar className="w-3.5 h-3.5" /> {evt.eventDate} · {evt.eventTime}
                  </span>
                  <span className="flex items-center gap-1 font-mono-num">
                    <Users className="w-3.5 h-3.5" /> {evt.availableSlots} / {evt.totalSlots} slots open
                  </span>
                </div>

                <p className="text-xs text-[#4C5A55] dark:text-[#98A6A1] leading-relaxed line-clamp-2">
                  {evt.description}
                </p>

                <div className="mt-auto pt-4 border-t border-[#F0F4F2] dark:border-[#1D232A] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(evt.organiser.username)}
                    className="flex items-center gap-2 min-w-0"
                  >
                    <Avatar
                      name={evt.organiser.displayName}
                      color={evt.organiser.avatarColor}
                      src={evt.organiser.avatarUrl}
                      size="xs"
                    />
                    <span className="text-xs font-medium truncate">{evt.organiser.displayName}</span>
                    {evt.organiser.isOrganiserVerified && <VerifiedMark organiser title="Verified organiser" />}
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onContactOrganiser(evt.organiser.id)}
                      aria-label={`Message organiser ${evt.organiser.displayName}`}
                      className="min-h-[38px] min-w-[38px] rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] flex items-center justify-center hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128]"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === evt.id || (!evt.isRegistered && evt.availableSlots <= 0)}
                      onClick={() => handleRegister(evt.id)}
                      className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-55 ${
                        evt.isRegistered
                          ? 'bg-[#EEF3F0] dark:bg-[#1D242B] text-[#1A5B47] dark:text-[#34A882]'
                          : 'bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] text-white dark:text-[#0B0E11]'
                      }`}
                    >
                      {evt.isRegistered ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Registered
                        </>
                      ) : evt.availableSlots <= 0 ? (
                        'Sold out'
                      ) : (
                        'Register'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Event detail modal */}
      <ModalSheet
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title ?? 'Event'}
        maxWidth="max-w-xl"
      >
        {selectedEvent && (
          <div>
            <div className="aspect-[16/9] w-full">
              <SafeImage src={selectedEvent.posterUrl} alt={selectedEvent.title} className="w-full h-full object-cover" fallbackTitle={selectedEvent.destination} />
            </div>
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">
                    {selectedEvent.category} · {selectedEvent.city}
                  </p>
                  <h3 className="font-display text-xl font-bold mt-0.5">{selectedEvent.destination}</h3>
                </div>
                <span className="font-mono-num text-lg font-bold text-[#1A5B47] dark:text-[#34A882]">
                  {formatInrFee(selectedEvent.feeInr)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs border-y border-[#EAEFEA] dark:border-[#1E242B] py-4">
                <div className="flex items-center gap-2 font-mono-num">
                  <Calendar className="w-4 h-4 text-[#1A5B47] dark:text-[#34A882]" />
                  {selectedEvent.eventDate}
                </div>
                <div className="flex items-center gap-2 font-mono-num">
                  <Clock className="w-4 h-4 text-[#1A5B47] dark:text-[#34A882]" />
                  {selectedEvent.eventTime}
                </div>
                <div className="flex items-center gap-2 font-mono-num">
                  <Users className="w-4 h-4 text-[#1A5B47] dark:text-[#34A882]" />
                  {selectedEvent.availableSlots} of {selectedEvent.totalSlots} open
                </div>
              </div>
              <p className="text-sm leading-relaxed text-[#33413C] dark:text-[#C0CCC7]">{selectedEvent.description}</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onContactOrganiser(selectedEvent.organiser.id);
                    setSelectedEvent(null);
                  }}
                  className="flex-1 min-h-[46px] rounded-xl border border-[#DCE3DF] dark:border-[#2A333C] text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" /> Contact organiser
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleRegister(selectedEvent.id);
                    setSelectedEvent(null);
                  }}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] text-white dark:text-[#0B0E11] text-sm font-semibold"
                >
                  {selectedEvent.isRegistered ? 'Cancel registration' : 'Confirm registration'}
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalSheet>
    </div>
  );
}
