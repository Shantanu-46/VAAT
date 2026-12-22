export interface PublicUser {
  id: number;
  username: string;
  displayName: string;
  bio: string;
  city: string;
  avatarColor: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  interests: string[];
  experienceLevel: string;
  role: 'member' | 'organiser' | 'admin' | string;
  isVerified: boolean;
  isOrganiserVerified: boolean;
  isSuspended: boolean;
  phoneVerified: boolean;
  showCityOnly: boolean;
  showOnlineStatus: boolean;
  profileVisibility: string;
  badges: string[];
  gender: string | null;
  followersCount?: number;
  followingCount?: number;
  postsCount?: number;
  isFollowing?: boolean;
  connectionStatus?: 'none' | 'pending_sent' | 'pending_received' | 'accepted';
  isOnline?: boolean;
  phoneMasked?: string | null;
  email?: string;
}

export interface MediaItem {
  url: string;
  type: 'image' | 'video';
  alt?: string;
}

export interface CommentItem {
  id: number;
  postId: number;
  content: string;
  createdAt: string;
  author: Pick<PublicUser, 'id' | 'username' | 'displayName' | 'avatarColor' | 'avatarUrl' | 'isVerified'>;
}

export interface PostItem {
  id: number;
  caption: string;
  location: string;
  city: string;
  category: string;
  hashtags: string[];
  media: MediaItem[];
  postType: string;
  isHidden: boolean;
  createdAt: string;
  author: Pick<
    PublicUser,
    'id' | 'username' | 'displayName' | 'city' | 'avatarColor' | 'avatarUrl' | 'isVerified' | 'isOrganiserVerified' | 'experienceLevel'
  >;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  isSaved: boolean;
  recentComments?: CommentItem[];
}

export interface StoryItem {
  id: number;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  location: string;
  category: string;
  createdAt: string;
  expiresAt: string;
  author: Pick<PublicUser, 'id' | 'username' | 'displayName' | 'city' | 'avatarColor' | 'avatarUrl' | 'isVerified'>;
}

export interface PlanJoinMember {
  id: number;
  userId: number;
  note: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
  user: Pick<
    PublicUser,
    'id' | 'username' | 'displayName' | 'city' | 'avatarColor' | 'avatarUrl' | 'experienceLevel' | 'isVerified'
  >;
}

export interface ActivityPlanItem {
  id: number;
  title: string;
  destination: string;
  region: string;
  category: string;
  planDate: string;
  planTime: string;
  groupSize: number;
  difficulty: string;
  distanceKm: number;
  womenOnly: boolean;
  womenFriendly: boolean;
  description: string;
  meetingPoint: string;
  imageUrl: string | null;
  createdAt: string;
  creator: Pick<
    PublicUser,
    'id' | 'username' | 'displayName' | 'city' | 'avatarColor' | 'avatarUrl' | 'isVerified' | 'isOrganiserVerified' | 'experienceLevel'
  >;
  acceptedCount: number;
  availableSpots: number;
  pendingCount: number;
  myRequestStatus: 'none' | 'pending' | 'accepted' | 'rejected';
  conversationId: number | null;
  requests?: PlanJoinMember[];
}

export interface EventItem {
  id: number;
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
  status: string;
  createdAt: string;
  organiser: Pick<
    PublicUser,
    'id' | 'username' | 'displayName' | 'city' | 'avatarColor' | 'avatarUrl' | 'isVerified' | 'isOrganiserVerified'
  >;
  registeredCount: number;
  availableSlots: number;
  isRegistered: boolean;
}

export interface ChatMessageItem {
  id: number;
  conversationId: number;
  senderId: number;
  content: string;
  imageUrl: string | null;
  createdAt: string;
  sender: Pick<PublicUser, 'id' | 'username' | 'displayName' | 'avatarColor' | 'avatarUrl'>;
}

export interface ConversationItem {
  id: number;
  type: 'direct' | 'plan_group';
  title: string;
  planId: number | null;
  requestStatus: 'accepted' | 'requested';
  members: Array<
    Pick<PublicUser, 'id' | 'username' | 'displayName' | 'avatarColor' | 'avatarUrl' | 'showOnlineStatus'> & {
      isOnline?: boolean;
      lastReadAt?: string | null;
    }
  >;
  lastMessage: {
    id: number;
    content: string;
    senderName: string;
    createdAt: string;
    imageUrl: string | null;
  } | null;
  unreadCount: number;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  body: string;
  entityType: string | null;
  entityId: number | null;
  isRead: boolean;
  createdAt: string;
  actor: Pick<PublicUser, 'id' | 'username' | 'displayName' | 'avatarColor' | 'avatarUrl'> | null;
}

export interface AdminReportItem {
  id: number;
  targetType: string;
  targetId: number;
  reason: string;
  details: string;
  status: string;
  createdAt: string;
  reporter: Pick<PublicUser, 'id' | 'username' | 'displayName'>;
}

export interface AdminOverview {
  stats: {
    users: number;
    posts: number;
    plans: number;
    events: number;
    openReports: number;
    messages: number;
  };
  users: PublicUser[];
  reports: AdminReportItem[];
  events: EventItem[];
  posts: Array<Pick<PostItem, 'id' | 'caption' | 'city' | 'category' | 'isHidden' | 'createdAt' | 'author'>>;
}

export interface BootstrapPayload {
  me: PublicUser | null;
  stories: StoryItem[];
  posts: PostItem[];
  plans: ActivityPlanItem[];
  events: EventItem[];
  suggestedUsers: PublicUser[];
  trendingActivities: Array<{ label: string; region: string; count: number; category: string }>;
  unreadNotifications: number;
}
