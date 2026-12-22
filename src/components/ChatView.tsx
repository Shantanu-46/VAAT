import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCheck, Image as ImageIcon, MessageCircle, Send, Users } from 'lucide-react';
import type { ChatMessageItem, ConversationItem, PublicUser } from '../types';
import { Avatar, EmptyState, SafeImage } from './Primitives';
import { formatRelativeTime } from '../utils/activityRules';

export function ChatView({
  me,
  conversations,
  activeConversationId,
  messages,
  onSelectConversation,
  onSendMessage,
  onAcceptRequest,
  onUploadImage,
  onSignInPrompt,
}: {
  me: PublicUser | null;
  conversations: ConversationItem[];
  activeConversationId: number | null;
  messages: ChatMessageItem[];
  onSelectConversation: (convId: number | null) => void;
  onSendMessage: (convId: number, content: string, imageUrl?: string | null) => Promise<void>;
  onAcceptRequest: (convId: number) => Promise<void>;
  onUploadImage: (dataUrl: string) => Promise<string>;
  onSignInPrompt: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConversationId) ?? null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeConversationId]);

  if (!me) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <EmptyState
          icon={<MessageCircle className="w-6 h-6" />}
          title="Sign in for real-time messaging"
          description="Chat one-to-one with trekking partners and join private group chats once accepted into an activity plan."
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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draft.trim()) return;
    setSending(true);
    try {
      await onSendMessage(activeConv.id, draft.trim(), null);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConv) return;
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read photo'));
        reader.readAsDataURL(file);
      });
      const url = await onUploadImage(dataUrl);
      await onSendMessage(activeConv.id, '', url);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[68vh] max-h-[78vh]">
      {/* Conversations list */}
      <aside
        className={`md:col-span-4 border-r border-[#EAEFEA] dark:border-[#1E242B] flex flex-col ${
          activeConv ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="px-4 py-3.5 border-b border-[#EAEFEA] dark:border-[#1E242B]">
          <h1 className="font-display text-base font-bold">Messages</h1>
          <p className="text-xs text-[#64736E] dark:text-[#8E9C97]">Direct messages & plan group chats</p>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F0F4F2] dark:divide-[#1C2228]">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#64736E] dark:text-[#8E9C97] leading-relaxed">
              No conversations yet. Request to join a small-group plan or message an organiser to start chatting.
            </div>
          ) : (
            conversations.map((conv) => {
              const selected = conv.id === activeConversationId;
              const other = conv.members.find((m) => m.id !== me.id);
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className={`w-full px-4 py-3.5 flex items-center gap-3 text-left transition-colors hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128] ${
                    selected ? 'bg-[#1A5B47]/[0.07] dark:bg-[#34A882]/[0.1]' : ''
                  }`}
                >
                  {conv.type === 'plan_group' ? (
                    <div className="w-11 h-11 rounded-full bg-[#1A5B47] dark:bg-[#34A882] text-white dark:text-[#0B0E11] flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                  ) : (
                    <Avatar
                      name={other?.displayName ?? conv.title}
                      color={other?.avatarColor ?? '#2E6A7D'}
                      src={other?.avatarUrl}
                      size="md"
                      isOnline={Boolean(other?.isOnline)}
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold truncate">{conv.title}</span>
                      {conv.lastMessage && (
                        <span className="text-[11px] text-[#64736E] dark:text-[#8E9C97] font-mono-num shrink-0">
                          {formatRelativeTime(conv.lastMessage.createdAt)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#54625D] dark:text-[#98A6A1] truncate">
                      {conv.requestStatus === 'requested'
                        ? 'Message request · tap to review'
                        : conv.lastMessage
                        ? `${conv.lastMessage.senderName.split(' ')[0]}: ${conv.lastMessage.content || 'Photo'}`
                        : `${conv.members.length} members · Say hello`}
                    </p>
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#1A5B47] dark:bg-[#34A882] text-white dark:text-[#0B0E11] text-[11px] font-semibold font-mono-num flex items-center justify-center shrink-0">
                      {conv.unreadCount}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active chat pane */}
      <section
        className={`md:col-span-8 flex flex-col min-w-0 ${
          activeConv ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-2 text-[#64736E] dark:text-[#8E9C97]">
            <MessageCircle className="w-8 h-8 opacity-50" />
            <p className="font-display text-sm font-semibold text-[#111820] dark:text-[#EDF2F0]">Select a conversation</p>
            <p className="text-xs max-w-xs">Coordinate carpools, gear checklists, and start times live with your group.</p>
          </div>
        ) : (
          <>
            <header className="px-4 py-3 border-b border-[#EAEFEA] dark:border-[#1E242B] flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onSelectConversation(null)}
                aria-label="Back to conversations"
                className="md:hidden min-h-[40px] min-w-[40px] -ml-2 rounded-full flex items-center justify-center hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128]"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-sm font-bold truncate">{activeConv.title}</h2>
                <p className="text-xs text-[#64736E] dark:text-[#8E9C97] truncate">
                  {activeConv.type === 'plan_group' ? 'Private activity group · ' : ''}
                  {activeConv.members.length} {activeConv.members.length === 1 ? 'member' : 'members'}
                </p>
              </div>
            </header>

            {activeConv.requestStatus === 'requested' && (
              <div className="px-4 py-3 bg-[#FFFBEB] dark:bg-[#2B2314] border-b border-[#FDE68A] dark:border-[#4D3B19] flex items-center justify-between gap-3">
                <p className="text-xs text-[#92400E] dark:text-[#FCD34D]">
                  This is a message request from someone you do not follow yet.
                </p>
                <button
                  type="button"
                  onClick={() => onAcceptRequest(activeConv.id)}
                  className="min-h-[34px] px-3.5 rounded-lg bg-[#1A5B47] text-white text-xs font-semibold shrink-0"
                >
                  Accept
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFBFB] dark:bg-[#0D1115]">
              {messages.map((msg) => {
                const mine = msg.senderId === me.id;
                return (
                  <div key={msg.id} className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                    {!mine && (
                      <Avatar name={msg.sender.displayName} color={msg.sender.avatarColor} src={msg.sender.avatarUrl} size="xs" />
                    )}
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 space-y-1.5 ${
                        mine
                          ? 'bg-[#1A5B47] text-white dark:bg-[#34A882] dark:text-[#0B0E11] rounded-br-sm'
                          : 'bg-white dark:bg-[#161B22] border border-[#E2E7E4] dark:border-[#242B33] rounded-bl-sm'
                      }`}
                    >
                      {!mine && activeConv.type === 'plan_group' && (
                        <p className="text-[11px] font-semibold opacity-75">{msg.sender.displayName}</p>
                      )}
                      {msg.imageUrl && (
                        <div className="rounded-xl overflow-hidden max-w-[260px]">
                          <SafeImage src={msg.imageUrl} alt="Shared photo" className="w-full h-auto object-cover" />
                        </div>
                      )}
                      {msg.content && <p className="text-sm leading-relaxed break-words">{msg.content}</p>}
                      <div className={`flex items-center justify-end gap-1 text-[10px] font-mono-num ${mine ? 'opacity-80' : 'text-[#64736E] dark:text-[#8E9C97]'}`}>
                        <span>
                          {new Date(msg.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {mine && <CheckCheck className="w-3 h-3" aria-label="Sent" />}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            <form onSubmit={handleSend} className="p-3 border-t border-[#EAEFEA] dark:border-[#1E242B] flex items-center gap-2 shrink-0 bg-white dark:bg-[#13171C]">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="sr-only"
                id="vaat-chat-photo"
              />
              <label
                htmlFor="vaat-chat-photo"
                aria-label="Share photo in chat"
                className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-[#54625D] dark:text-[#98A6A1] hover:bg-[#F3F6F4] dark:hover:bg-[#1B2128] cursor-pointer"
              >
                <ImageIcon className={`w-5 h-5 ${uploading ? 'opacity-40' : ''}`} />
              </label>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message…"
                aria-label="Message input"
                className="flex-1 min-h-[42px] rounded-xl px-3.5 text-sm bg-[#F6F8F7] dark:bg-[#0E1216] border border-[#DCE3DF] dark:border-[#262E37] focus:outline-none focus:ring-2 focus:ring-[#1A5B47]/40"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label="Send message"
                className="min-h-[42px] min-w-[42px] rounded-xl bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] text-white dark:text-[#0B0E11] flex items-center justify-center disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
