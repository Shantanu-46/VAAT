import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface PostMediaItem {
  url: string;
  type: 'image' | 'video';
  alt?: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  username: text('username').notNull().unique(),
  displayName: text('display_name').notNull(),
  bio: text('bio').notNull().default(''),
  city: text('city').notNull().default('Pune'),
  avatarColor: text('avatar_color').notNull().default('#1A5B47'),
  avatarUrl: text('avatar_url'),
  coverUrl: text('cover_url'),
  interests: jsonb('interests').$type<string[]>().notNull().default([]),
  experienceLevel: text('experience_level').notNull().default('Beginner'),
  role: text('role').notNull().default('member'),
  isVerified: boolean('is_verified').notNull().default(false),
  isOrganiserVerified: boolean('is_organiser_verified').notNull().default(false),
  isSuspended: boolean('is_suspended').notNull().default(false),
  phoneVerified: boolean('phone_verified').notNull().default(false),
  phoneMasked: text('phone_masked'),
  showCityOnly: boolean('show_city_only').notNull().default(true),
  showOnlineStatus: boolean('show_online_status').notNull().default(true),
  profileVisibility: text('profile_visibility').notNull().default('public'),
  badges: jsonb('badges').$type<string[]>().notNull().default([]),
  gender: text('gender'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const follows = pgTable(
  'follows',
  {
    id: serial('id').primaryKey(),
    followerId: integer('follower_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    followingId: integer('following_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('follows_pair_idx').on(table.followerId, table.followingId),
  ],
);

export const connectionRequests = pgTable(
  'connection_requests',
  {
    id: serial('id').primaryKey(),
    senderId: integer('sender_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    receiverId: integer('receiver_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('pending'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('conn_req_pair_idx').on(table.senderId, table.receiverId),
  ],
);

export const userBlocks = pgTable(
  'user_blocks',
  {
    id: serial('id').primaryKey(),
    blockerId: integer('blocker_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    blockedId: integer('blocked_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('user_blocks_pair_idx').on(table.blockerId, table.blockedId),
  ],
);

export const posts = pgTable('posts', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  caption: text('caption').notNull(),
  location: text('location').notNull(),
  city: text('city').notNull(),
  category: text('category').notNull(),
  hashtags: jsonb('hashtags').$type<string[]>().notNull().default([]),
  media: jsonb('media').$type<PostMediaItem[]>().notNull().default([]),
  postType: text('post_type').notNull().default('post'),
  isHidden: boolean('is_hidden').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const postLikes = pgTable(
  'post_likes',
  {
    id: serial('id').primaryKey(),
    postId: integer('post_id')
      .references(() => posts.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('post_likes_pair_idx').on(table.postId, table.userId),
  ],
);

export const postSaves = pgTable(
  'post_saves',
  {
    id: serial('id').primaryKey(),
    postId: integer('post_id')
      .references(() => posts.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('post_saves_pair_idx').on(table.postId, table.userId),
  ],
);

export const postComments = pgTable('post_comments', {
  id: serial('id').primaryKey(),
  postId: integer('post_id')
    .references(() => posts.id, { onDelete: 'cascade' })
    .notNull(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const stories = pgTable('stories', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  mediaUrl: text('media_url').notNull(),
  mediaType: text('media_type').notNull().default('image'),
  caption: text('caption').notNull().default(''),
  location: text('location').notNull().default(''),
  category: text('category').notNull().default('Trekking'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
});

export const activityPlans = pgTable('activity_plans', {
  id: serial('id').primaryKey(),
  creatorId: integer('creator_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  destination: text('destination').notNull(),
  region: text('region').notNull(),
  category: text('category').notNull(),
  planDate: text('plan_date').notNull(),
  planTime: text('plan_time').notNull(),
  groupSize: integer('group_size').notNull(),
  difficulty: text('difficulty').notNull(),
  distanceKm: integer('distance_km').notNull().default(25),
  womenOnly: boolean('women_only').notNull().default(false),
  womenFriendly: boolean('women_friendly').notNull().default(true),
  description: text('description').notNull(),
  meetingPoint: text('meeting_point').notNull(),
  imageUrl: text('image_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const planJoinRequests = pgTable(
  'plan_join_requests',
  {
    id: serial('id').primaryKey(),
    planId: integer('plan_id')
      .references(() => activityPlans.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    note: text('note').notNull().default(''),
    status: text('status').notNull().default('pending'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('plan_join_pair_idx').on(table.planId, table.userId),
  ],
);

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  organiserId: integer('organiser_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  destination: text('destination').notNull(),
  city: text('city').notNull(),
  category: text('category').notNull(),
  eventDate: text('event_date').notNull(),
  eventTime: text('event_time').notNull(),
  totalSlots: integer('total_slots').notNull(),
  feeInr: integer('fee_inr').notNull().default(0),
  description: text('description').notNull(),
  posterUrl: text('poster_url'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const eventRegistrations = pgTable(
  'event_registrations',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('registered'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('event_reg_pair_idx').on(table.eventId, table.userId),
  ],
);

export const conversations = pgTable('conversations', {
  id: serial('id').primaryKey(),
  type: text('type').notNull(),
  title: text('title'),
  planId: integer('plan_id')
    .references(() => activityPlans.id, { onDelete: 'set null' })
    .unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const conversationMembers = pgTable(
  'conversation_members',
  {
    id: serial('id').primaryKey(),
    conversationId: integer('conversation_id')
      .references(() => conversations.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull().default('member'),
    requestStatus: text('request_status').notNull().default('accepted'),
    lastReadAt: timestamp('last_read_at'),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('conv_member_pair_idx').on(table.conversationId, table.userId),
  ],
);

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id')
    .references(() => conversations.id, { onDelete: 'cascade' })
    .notNull(),
  senderId: integer('sender_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  content: text('content').notNull().default(''),
  imageUrl: text('image_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  actorId: integer('actor_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  type: text('type').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  entityType: text('entity_type'),
  entityId: integer('entity_id'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  reporterId: integer('reporter_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetType: text('target_type').notNull(),
  targetId: integer('target_id').notNull(),
  reason: text('reason').notNull(),
  details: text('details').notNull().default(''),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const uploads = pgTable('uploads', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  mimeType: text('mime_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
