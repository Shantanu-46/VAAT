import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Bell,
  Calendar,
  Compass,
  Home,
  MessageCircle,
  Moon,
  PlusSquare,
  Sun,
  User,
} from 'lucide-react';
import { apiFetch, auth, authFetch, getOptionalIdToken, logOut, signInWithGoogle } from './lib/firebase';
import type {
  ActivityPlanItem,
  AdminOverview,
  BootstrapPayload,
  ChatMessageItem,
  ConversationItem,
  EventItem,
  NotificationItem,
  PostItem,
  PublicUser,
  StoryItem,
} from './types';
import { mergeUniqueMessages } from './utils/activityRules';
import { FeedSkeleton } from './components/Primitives';
import { HomeFeed } from './components/HomeFeed';
import { ExploreView } from './components/ExploreView';
import { CreateView } from './components/CreateModal';
import { EventsView } from './components/EventsView';
import { ChatView } from './components/ChatView';
import { ProfileView } from './components/ProfileView';
import { PlanDetailModal } from './components/PlanDetailModal';
import { StoryViewer } from './components/StoryViewer';
import { AdminPanel } from './components/AdminPanel';
import {
  AuthModal,
  NotificationsDrawer,
  ReportModal,
  SafetyGuidelinesModal,
  ToastBanner,
} from './components/Overlays';

type NavTab = 'home' | 'explore' | 'create' | 'events' | 'profile' | 'chat' | 'admin';

export default function App() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('vaat-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('vaat-theme', dark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [dark]);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [createDefaultTab, setCreateDefaultTab] = useState<'post' | 'story' | 'plan' | 'event'>('post');
  const [exploreCategory, setExploreCategory] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // App state backed by PostgreSQL
  const [me, setMe] = useState<PublicUser | null>(null);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [plans, setPlans] = useState<ActivityPlanItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<PublicUser[]>([]);
  const [trendingActivities, setTrendingActivities] = useState<
    Array<{ label: string; region: string; count: number; category: string }>
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Chat & notifications state
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Profile viewing
  const [viewedProfile, setViewedProfile] = useState<{
    user: PublicUser;
    posts: PostItem[];
    activityHistory: Array<{
      id: number;
      title: string;
      destination: string;
      category: string;
      planDate: string;
      difficulty: string;
      region: string;
    }>;
  } | null>(null);

  // Admin state
  const [adminData, setAdminData] = useState<AdminOverview | null>(null);

  // Overlays
  const [activeStoryIdx, setActiveStoryIdx] = useState<number | null>(null);
  const [activePlanId, setActivePlanId] = useState<number | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);
  const [notifOpen, setNotifOpen] = useState(false);
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    type: 'user' | 'post' | 'plan' | 'event';
    id: number;
    label: string;
  } | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string; tone: 'info' | 'error' } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const activeConvIdRef = useRef<number | null>(null);
  activeConvIdRef.current = activeConvId;

  const showToast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  const promptSignIn = useCallback((reason?: string) => {
    setAuthReason(reason);
    setAuthModalOpen(true);
  }, []);

  const loadBootstrap = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await apiFetch('/api/bootstrap');
      if (!res.ok) throw new Error('Unable to reach server.');
      const data = (await res.json()) as BootstrapPayload;
      setMe(data.me);
      setStories(data.stories);
      setPosts(data.posts);
      setPlans(data.plans);
      setEvents(data.events);
      setSuggestedUsers(data.suggestedUsers);
      setTrendingActivities(data.trendingActivities);
      setUnreadCount(data.unreadNotifications);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load Vaat feed.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadConversations = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const res = await authFetch('/api/conversations');
      if (res.ok) {
        const data = (await res.json()) as { conversations: ConversationItem[] };
        setConversations(data.conversations);
      }
    } catch {
      // Quiet fallback
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const res = await authFetch('/api/notifications');
      if (res.ok) {
        const data = (await res.json()) as { notifications: NotificationItem[] };
        setNotifications(data.notifications);
        setUnreadCount(data.notifications.filter((n) => !n.isRead).length);
      }
    } catch {
      // Quiet fallback
    }
  }, []);

  // Firebase Auth state sync + real-time WebSocket connection
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      await loadBootstrap();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (!fbUser) {
        setConversations([]);
        setMessages([]);
        setNotifications([]);
        return;
      }

      loadConversations();
      loadNotifications();

      const token = await getOptionalIdToken();
      if (!token) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.addEventListener('open', () => {
        ws.send(JSON.stringify({ type: 'auth', token }));
      });
      ws.addEventListener('message', (event) => {
        try {
          const payload = JSON.parse(String(event.data)) as {
            type?: string;
            message?: ChatMessageItem;
          };
          if (payload.type === 'chat:message' && payload.message) {
            if (payload.message.conversationId === activeConvIdRef.current) {
              setMessages((prev) => mergeUniqueMessages(prev, [payload.message!]));
            }
            loadConversations();
          }
          if (payload.type === 'notification:new') {
            loadNotifications();
          }
        } catch {
          // Ignore malformed WS frame
        }
      });
    });

    return () => {
      unsub();
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [loadBootstrap, loadConversations, loadNotifications]);

  const handleSelectConversation = async (convId: number | null) => {
    setActiveConvId(convId);
    if (!convId || !auth.currentUser) {
      setMessages([]);
      return;
    }
    const res = await authFetch(`/api/conversations/${convId}/messages`);
    if (res.ok) {
      const data = (await res.json()) as { messages: ChatMessageItem[] };
      setMessages(data.messages);
      loadConversations();
    }
  };

  const handleOpenProfile = async (username: string) => {
    const res = await apiFetch(`/api/users/${encodeURIComponent(username)}`);
    if (!res.ok) {
      showToast('Could not load member profile.', 'error');
      return;
    }
    const data = await res.json();
    setViewedProfile(data);
    setActiveTab('profile');
  };

  const handleOpenMyProfile = async () => {
    if (!me) {
      setViewedProfile(null);
      setActiveTab('profile');
      return;
    }
    await handleOpenProfile(me.username);
  };

  const handleSignIn = async () => {
    await signInWithGoogle();
    showToast('Welcome to Vaat Maharashtra!');
  };

  const handleSignOut = async () => {
    await logOut();
    setMe(null);
    setViewedProfile(null);
    setActiveTab('home');
    showToast('Signed out.');
  };

  const handleUploadImage = async (dataUrl: string): Promise<string> => {
    if (!me) {
      promptSignIn('Sign in to upload photos from your device.');
      throw new Error('Sign in required.');
    }
    const res = await authFetch('/api/uploads', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Image upload failed.');
    return json.url;
  };

  const handleToggleLike = async (postId: number) => {
    if (!me) return promptSignIn('Sign in to like posts.');
    const res = await authFetch(`/api/posts/${postId}/like`, { method: 'POST' });
    if (!res.ok) return showToast('Could not update like.', 'error');
    const json = await res.json();
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, isLiked: json.isLiked, likesCount: json.likesCount } : p)),
    );
  };

  const handleToggleSave = async (postId: number) => {
    if (!me) return promptSignIn('Sign in to save posts.');
    const res = await authFetch(`/api/posts/${postId}/save`, { method: 'POST' });
    if (!res.ok) return showToast('Could not save post.', 'error');
    const json = await res.json();
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, isSaved: json.isSaved } : p)));
    showToast(json.isSaved ? 'Saved to your collection.' : 'Removed from saved.');
  };

  const handleAddComment = async (postId: number, content: string) => {
    if (!me) return promptSignIn('Sign in to comment on posts.');
    const res = await authFetch(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
    if (!res.ok) return showToast('Could not post comment.', 'error');
    const { comment } = await res.json();
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              commentsCount: p.commentsCount + 1,
              recentComments: [...(p.recentComments ?? []), comment],
            }
          : p,
      ),
    );
  };

  const handleShare = async (label: string) => {
    const shareText = `${label} — on Vaat Maharashtra`;
    try {
      await navigator.clipboard.writeText(`${shareText} (${window.location.href})`);
      showToast('Link copied to clipboard.');
    } catch {
      showToast(shareText);
    }
  };

  const handleToggleFollow = async (userId: number) => {
    if (!me) return promptSignIn('Sign in to follow members.');
    const res = await authFetch(`/api/users/${userId}/follow`, { method: 'POST' });
    if (!res.ok) return showToast('Follow action failed.', 'error');
    const { isFollowing } = await res.json();
    setSuggestedUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, isFollowing } : u)),
    );
    setViewedProfile((prev) =>
      prev && prev.user.id === userId
        ? {
            ...prev,
            user: {
              ...prev.user,
              isFollowing,
              followersCount: Math.max(0, (prev.user.followersCount ?? 0) + (isFollowing ? 1 : -1)),
            },
          }
        : prev,
    );
  };

  const handleConnectRequest = async (userId: number) => {
    if (!me) return promptSignIn('Sign in to send connection requests.');
    const res = await authFetch(`/api/users/${userId}/connect`, { method: 'POST' });
    if (!res.ok) return showToast('Could not send request.', 'error');
    const { connectionStatus } = await res.json();
    setViewedProfile((prev) =>
      prev && prev.user.id === userId ? { ...prev, user: { ...prev.user, connectionStatus } } : prev,
    );
    showToast(connectionStatus === 'accepted' ? 'Connected!' : 'Connection request sent.');
  };

  const handleBlockUser = async (userId: number) => {
    if (!me) return promptSignIn('Sign in to block a member.');
    const res = await authFetch(`/api/users/${userId}/block`, { method: 'POST' });
    if (!res.ok) return showToast('Could not block user.', 'error');
    showToast('Member blocked and hidden from your feed.');
    await loadBootstrap();
    setActiveTab('home');
  };

  const handleCreatePost = async (payload: {
    caption: string;
    location: string;
    city: string;
    category: string;
    hashtags: string;
    media: Array<{ url: string; type: 'image' | 'video' }>;
    postType: 'post' | 'activity_update';
  }) => {
    if (!me) return promptSignIn('Sign in to publish posts.');
    const res = await authFetch('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Could not publish post.');
    setPosts((prev) => [json.post, ...prev]);
    setActiveTab('home');
    showToast('Post published!');
  };

  const handleCreateStory = async (payload: {
    mediaUrl: string;
    mediaType: 'image' | 'video';
    caption: string;
    location: string;
    category: string;
  }) => {
    if (!me) return promptSignIn('Sign in to share stories.');
    const res = await authFetch('/api/stories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Could not share story.');
    setStories((prev) => [json.story, ...prev]);
    setActiveTab('home');
    showToast('Story shared for 24 hours!');
  };

  const handleCreatePlan = async (payload: Record<string, unknown>) => {
    if (!me) return promptSignIn('Sign in to create an activity plan.');
    const res = await authFetch('/api/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Could not create plan.');
    setPlans((prev) => [json.plan, ...prev]);
    setActiveTab('explore');
    loadConversations();
    showToast('Activity plan published with private group chat.');
  };

  const handleCreateEvent = async (payload: Record<string, unknown>) => {
    if (!me) return promptSignIn('Sign in to publish an event.');
    const res = await authFetch('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Could not publish event.');
    setEvents((prev) => [json.event, ...prev]);
    setActiveTab('events');
    showToast('Event published!');
  };

  const handleRequestJoinPlan = async (planId: number, note: string) => {
    if (!me) return promptSignIn('Sign in to request a spot in this group.');
    const res = await authFetch(`/api/plans/${planId}/request`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    });
    const json = await res.json();
    if (!res.ok) return showToast(json.error || 'Request failed.', 'error');
    setPlans((prev) =>
      prev.map((p) => (p.id === planId ? { ...p, myRequestStatus: json.status } : p)),
    );
    showToast('Join request sent to the host.');
  };

  const handleRespondJoinRequest = async (
    planId: number,
    requestId: number,
    decision: 'accepted' | 'rejected',
  ) => {
    const res = await authFetch(`/api/plans/${planId}/requests/${requestId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    const json = await res.json();
    if (!res.ok) return showToast(json.error || 'Could not update request.', 'error');
    await loadBootstrap();
    loadConversations();
    showToast(
      decision === 'accepted' ? 'Approved! Member added to group chat.' : 'Request declined.',
    );
  };

  const handleRegisterEvent = async (eventId: number) => {
    if (!me) return promptSignIn('Sign in to register for events.');
    const res = await authFetch(`/api/events/${eventId}/register`, { method: 'POST' });
    const json = await res.json();
    if (!res.ok) return showToast(json.error || 'Registration failed.', 'error');
    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === eventId
          ? {
              ...evt,
              isRegistered: json.isRegistered,
              registeredCount: json.registeredCount,
              availableSlots: json.availableSlots,
            }
          : evt,
      ),
    );
    showToast(json.isRegistered ? 'Seat confirmed!' : 'Registration cancelled.');
  };

  const handleOpenDirectChat = async (userId: number) => {
    if (!me) return promptSignIn('Sign in to start a direct message.');
    const res = await authFetch('/api/conversations/direct', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    const json = await res.json();
    if (!res.ok) return showToast(json.error || 'Could not open chat.', 'error');
    await loadConversations();
    setActiveTab('chat');
    await handleSelectConversation(json.conversationId);
  };

  const handleSendMessage = async (convId: number, content: string, imageUrl?: string | null) => {
    const res = await authFetch(`/api/conversations/${convId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content, imageUrl }),
    });
    const json = await res.json();
    if (!res.ok) return showToast(json.error || 'Message failed.', 'error');
    setMessages((prev) => mergeUniqueMessages(prev, [json.message]));
    loadConversations();
  };

  const handleAcceptMsgRequest = async (convId: number) => {
    const res = await authFetch(`/api/conversations/${convId}/accept`, { method: 'POST' });
    if (res.ok) {
      loadConversations();
      showToast('Message request accepted.');
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    const res = await authFetch('/api/notifications/read-all', { method: 'POST' });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    }
  };

  const handleSubmitReport = async (payload: {
    targetType: 'user' | 'post' | 'plan' | 'event';
    targetId: number;
    reason: string;
    details: string;
  }) => {
    if (!me) return promptSignIn('Sign in to submit a report.');
    const res = await authFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) return showToast('Could not submit report.', 'error');
    showToast('Report submitted to moderation.');
  };

  const handleUpdateProfile = async (payload: Record<string, unknown>) => {
    const res = await authFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Profile update failed.');
    setMe(json.user);
    setViewedProfile((prev) => (prev ? { ...prev, user: { ...prev.user, ...json.user } } : prev));
    showToast('Profile updated.');
  };

  const handleOpenAdmin = async () => {
    const res = await authFetch('/api/admin/overview');
    if (!res.ok) return showToast('Admin access denied.', 'error');
    setAdminData(await res.json());
    setActiveTab('admin');
  };

  const activePlan = plans.find((p) => p.id === activePlanId) ?? null;

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'explore', label: 'Explore', icon: <Compass className="w-5 h-5" /> },
    { id: 'create', label: 'Create', icon: <PlusSquare className="w-5 h-5" /> },
    { id: 'events', label: 'Events', icon: <Calendar className="w-5 h-5" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-5 h-5" /> },
  ];

  const handleNavClick = (tab: NavTab) => {
    if (tab === 'profile') {
      void handleOpenMyProfile();
    } else if (tab === 'create') {
      setCreateDefaultTab('post');
      setActiveTab('create');
    } else {
      setActiveTab(tab);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#0B0E11] text-[#111820] dark:text-[#EDF2F0] flex flex-col">
      {/* Top Bar — clean 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 bg-white/92 dark:bg-[#0F1318]/92 backdrop-blur-md border-b border-[#E2E7E4] dark:border-[#1E242B]">
        <div className="max-w-7xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-xl font-extrabold tracking-tight text-[#111820] dark:text-[#EDF2F0] whitespace-nowrap shrink-0"
          >
            Vaat
          </button>

          {/* Zone 2: Desktop single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'border-[#1A5B47] dark:border-[#34A882] text-[#111820] dark:text-white font-semibold'
                      : 'border-transparent text-[#54625D] dark:text-[#98A6A1] hover:text-[#111820] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact utility & auth action */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#4C5A55] dark:text-[#A4B2AD] hover:bg-[#F0F4F2] dark:hover:bg-[#1B2128]"
            >
              {dark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('chat');
                void loadConversations();
              }}
              aria-label="Open messages"
              className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#4C5A55] dark:text-[#A4B2AD] hover:bg-[#F0F4F2] dark:hover:bg-[#1B2128]"
            >
              <MessageCircle className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!me) return promptSignIn('Sign in to view notifications.');
                void loadNotifications();
                setNotifOpen(true);
              }}
              aria-label="Open notifications"
              className="relative min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#4C5A55] dark:text-[#A4B2AD] hover:bg-[#F0F4F2] dark:hover:bg-[#1B2128]"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B45309] text-white text-[10px] font-bold font-mono-num flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            {!me && (
              <button
                type="button"
                onClick={() => promptSignIn()}
                className="ml-1 min-h-[38px] px-4 rounded-xl bg-[#1A5B47] hover:bg-[#144737] dark:bg-[#34A882] dark:hover:bg-[#2B9371] text-white dark:text-[#0B0E11] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 pt-6 pb-24 md:pb-12">
        {loading ? (
          <FeedSkeleton />
        ) : loadError ? (
          <div className="max-w-md mx-auto bg-white dark:bg-[#13171C] border border-[#E2E7E4] dark:border-[#242B33] rounded-2xl p-6 text-center space-y-3">
            <p className="font-display font-semibold text-base">Connection issue</p>
            <p className="text-sm text-[#54625D] dark:text-[#98A6A1]">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadBootstrap();
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[#1A5B47] text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeFeed
                stories={stories}
                posts={posts}
                plans={plans}
                suggestedUsers={suggestedUsers}
                trendingActivities={trendingActivities}
                me={me}
                onOpenStory={(idx) => setActiveStoryIdx(idx)}
                onOpenCreateStory={() => {
                  setCreateDefaultTab('story');
                  setActiveTab('create');
                }}
                onOpenPlan={(plan) => setActivePlanId(plan.id)}
                onOpenProfile={(username) => void handleOpenProfile(username)}
                onToggleLike={handleToggleLike}
                onToggleSave={handleToggleSave}
                onAddComment={handleAddComment}
                onSharePost={(post) => void handleShare(`${post.location} by ${post.author.displayName}`)}
                onToggleFollow={handleToggleFollow}
                onReport={(target) => setReportTarget(target)}
                onNavigateExploreCategory={(cat) => {
                  setExploreCategory(cat);
                  setActiveTab('explore');
                }}
              />
            )}

            {activeTab === 'explore' && (
              <ExploreView
                plans={plans}
                suggestedUsers={suggestedUsers}
                initialCategory={exploreCategory}
                onOpenPlan={(plan) => setActivePlanId(plan.id)}
                onOpenProfile={(username) => void handleOpenProfile(username)}
                onToggleFollow={handleToggleFollow}
              />
            )}

            {activeTab === 'create' && (
              <CreateView
                defaultTab={createDefaultTab}
                onUploadImage={handleUploadImage}
                onCreatePost={handleCreatePost}
                onCreateStory={handleCreateStory}
                onCreatePlan={handleCreatePlan}
                onCreateEvent={handleCreateEvent}
              />
            )}

            {activeTab === 'events' && (
              <EventsView
                events={events}
                onRegister={handleRegisterEvent}
                onContactOrganiser={handleOpenDirectChat}
                onOpenProfile={(username) => void handleOpenProfile(username)}
                onOpenCreateEvent={() => {
                  setCreateDefaultTab('event');
                  setActiveTab('create');
                }}
              />
            )}

            {activeTab === 'chat' && (
              <ChatView
                me={me}
                conversations={conversations}
                activeConversationId={activeConvId}
                messages={messages}
                onSelectConversation={(id) => void handleSelectConversation(id)}
                onSendMessage={handleSendMessage}
                onAcceptRequest={handleAcceptMsgRequest}
                onUploadImage={handleUploadImage}
                onSignInPrompt={() => promptSignIn('Sign in to access your messages.')}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                profileUser={viewedProfile?.user ?? me}
                posts={
                  viewedProfile
                    ? viewedProfile.posts
                    : me
                    ? posts.filter((p) => p.author.id === me.id)
                    : []
                }
                savedPosts={posts.filter((p) => p.isSaved)}
                activityHistory={viewedProfile?.activityHistory ?? []}
                isSelf={Boolean(me && (!viewedProfile || viewedProfile.user.id === me.id))}
                onSignInPrompt={() => promptSignIn()}
                onSignOut={() => void handleSignOut()}
                onFollowToggle={handleToggleFollow}
                onConnectRequest={handleConnectRequest}
                onMessageUser={handleOpenDirectChat}
                onShareProfile={(u) => void handleShare(`${u.displayName} (@${u.username})`)}
                onBlockUser={handleBlockUser}
                onReportUser={(target) => setReportTarget(target)}
                onUpdateProfile={handleUpdateProfile}
                onOpenAdmin={() => void handleOpenAdmin()}
                onOpenGuidelines={() => setGuidelinesOpen(true)}
              />
            )}

            {activeTab === 'admin' && adminData && (
              <AdminPanel
                data={adminData}
                onBack={() => setActiveTab('profile')}
                onModerateUser={async (userId, patch) => {
                  const res = await authFetch(`/api/admin/users/${userId}`, {
                    method: 'PATCH',
                    body: JSON.stringify(patch),
                  });
                  if (res.ok) {
                    const refreshed = await authFetch('/api/admin/overview');
                    if (refreshed.ok) setAdminData(await refreshed.json());
                    showToast('Member updated.');
                  }
                }}
                onResolveReport={async (reportId, status) => {
                  const res = await authFetch(`/api/admin/reports/${reportId}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status }),
                  });
                  if (res.ok) {
                    const refreshed = await authFetch('/api/admin/overview');
                    if (refreshed.ok) setAdminData(await refreshed.json());
                    showToast(`Report ${status}.`);
                  }
                }}
                onModeratePost={async (postId, isHidden) => {
                  const res = await authFetch(`/api/admin/posts/${postId}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ isHidden }),
                  });
                  if (res.ok) {
                    const refreshed = await authFetch('/api/admin/overview');
                    if (refreshed.ok) setAdminData(await refreshed.json());
                    await loadBootstrap();
                    showToast(isHidden ? 'Post hidden.' : 'Post restored.');
                  }
                }}
                onModerateEvent={async (eventId, status) => {
                  const res = await authFetch(`/api/admin/events/${eventId}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status }),
                  });
                  if (res.ok) {
                    const refreshed = await authFetch('/api/admin/overview');
                    if (refreshed.ok) setAdminData(await refreshed.json());
                    await loadBootstrap();
                    showToast('Event updated.');
                  }
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Footer (desktop quiet links) */}
      <footer className="hidden md:block border-t border-[#E2E7E4] dark:border-[#1E242B] py-5">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs text-[#64736E] dark:text-[#8E9C97]">
          <span>Vaat · Maharashtra small-group outdoor network</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setGuidelinesOpen(true)} className="hover:text-[#1A5B47] dark:hover:text-[#34A882]">
              Safety guidelines
            </button>
            <span>City-level privacy · No live GPS tracking</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar — 5 main tabs, compact height (<= 15% aggregate sticky with header) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] pb-safe bg-white/94 dark:bg-[#0F1318]/94 backdrop-blur-md border-t border-[#E2E7E4] dark:border-[#1E242B] grid grid-cols-5 items-center"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-[#1A5B47] dark:text-[#34A882]' : 'text-[#5C6B66] dark:text-[#8E9C97]'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      <StoryViewer
        stories={stories}
        activeIndex={activeStoryIdx}
        onChangeIndex={setActiveStoryIdx}
        onClose={() => setActiveStoryIdx(null)}
        onOpenProfile={(username) => void handleOpenProfile(username)}
      />

      <PlanDetailModal
        plan={activePlan}
        me={me}
        onClose={() => setActivePlanId(null)}
        onOpenProfile={(username) => void handleOpenProfile(username)}
        onRequestJoin={handleRequestJoinPlan}
        onRespondRequest={handleRespondJoinRequest}
        onOpenChat={(convId) => {
          setActiveTab('chat');
          void handleSelectConversation(convId);
        }}
        onReport={(target) => setReportTarget(target)}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSignIn={handleSignIn}
        reason={authReason}
      />

      <NotificationsDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkAllRead={() => void handleMarkAllNotificationsRead()}
        onSelectNotification={(n) => {
          setNotifOpen(false);
          if (n.entityType === 'plan' && n.entityId) setActivePlanId(n.entityId);
          else if (n.entityType === 'conversation' && n.entityId) {
            setActiveTab('chat');
            void handleSelectConversation(n.entityId);
          } else if (n.actor) {
            void handleOpenProfile(n.actor.username);
          }
        }}
      />

      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmit={handleSubmitReport}
      />

      <SafetyGuidelinesModal open={guidelinesOpen} onClose={() => setGuidelinesOpen(false)} />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
