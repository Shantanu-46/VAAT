import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { and, desc, eq, or } from 'drizzle-orm';
import { z } from 'zod';
import * as dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { db } from './src/db/index.ts';
import {
  activityPlans,
  connectionRequests,
  conversationMembers,
  conversations,
  eventRegistrations,
  events,
  follows,
  messages,
  notifications,
  planJoinRequests,
  postComments,
  postLikes,
  postSaves,
  posts,
  reports,
  stories,
  userBlocks,
  users,
} from './src/db/schema.ts';
import {
  createNotification,
  ensurePlanGroupConversation,
  fetchAdminOverview,
  fetchConversationMessages,
  fetchConversationsForUser,
  fetchEvents,
  fetchNotificationsForUser,
  fetchPlans,
  fetchPosts,
  fetchStories,
  fetchSuggestedUsers,
  fetchTrendingActivities,
  fetchUserProfile,
  getConversationMembership,
  getOrCreateUserFromAuth,
  getUploadById,
  getUserById,
  getUserByUid,
  saveUpload,
  serializePublicUser,
} from './src/db/queries.ts';
import { ensureSeeded } from './src/db/seed.ts';
import { calculateAvailableSpots, extractHashtags, isSafeMediaUrl } from './src/utils/activityRules.ts';

dotenv.config();

const isProduction = process.env['NODE_ENV'] === 'production';
const PORT = isProduction
  ? Number(process.env['PORT'] ?? 3000)
  : Number(process.env['DEFAULT_APP_PORT'] ?? 3000);

// Allowed MIME types for database-backed photo uploads
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;

// Track connected WebSocket clients per DB userId for real-time chat & notifications
const userSockets = new Map<number, Set<WebSocket>>();

function getOnlineUserIds(): Set<number> {
  return new Set(Array.from(userSockets.entries()).filter(([, set]) => set.size > 0).map(([id]) => id));
}

function broadcastToUsers(userIds: number[], payload: Record<string, unknown>) {
  const serialized = JSON.stringify(payload);
  for (const uid of new Set(userIds)) {
    const sockets = userSockets.get(uid);
    if (!sockets) continue;
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(serialized);
      }
    }
  }
}

async function resolveCurrentUser(req: AuthRequest) {
  if (!req.user) return null;
  return getOrCreateUserFromAuth(req.user);
}

async function requireActiveUser(req: AuthRequest, res: Response) {
  const user = await resolveCurrentUser(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return null;
  }
  if (user.isSuspended) {
    res.status(403).json({ error: 'Your account is currently suspended. Contact moderation.' });
    return null;
  }
  return user;
}

const uploadSchema = z.object({
  dataUrl: z.string().min(20).max(6_000_000),
});

const createPostSchema = z.object({
  caption: z.string().trim().min(2).max(1200),
  location: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(60),
  category: z.string().trim().min(2).max(40),
  hashtags: z.union([z.string(), z.array(z.string())]).optional(),
  media: z
    .array(
      z.object({
        url: z.string().min(1).max(500),
        type: z.enum(['image', 'video']).default('image'),
        alt: z.string().max(200).optional(),
      }),
    )
    .max(6)
    .default([]),
  postType: z.enum(['post', 'activity_update']).default('post'),
});

const createStorySchema = z.object({
  mediaUrl: z.string().min(1).max(500),
  mediaType: z.enum(['image', 'video']).default('image'),
  caption: z.string().trim().max(280).default(''),
  location: z.string().trim().max(100).default(''),
  category: z.string().trim().max(40).default('Trekking'),
});

const createPlanSchema = z.object({
  title: z.string().trim().min(3).max(100),
  destination: z.string().trim().min(2).max(120),
  region: z.string().trim().min(2).max(60),
  category: z.string().trim().min(2).max(40),
  planDate: z.string().trim().min(4).max(20),
  planTime: z.string().trim().min(3).max(20),
  groupSize: z.number().int().min(2).max(30),
  difficulty: z.enum(['Easy', 'Moderate', 'Challenging']),
  distanceKm: z.number().int().min(1).max(500).default(25),
  womenOnly: z.boolean().default(false),
  womenFriendly: z.boolean().default(true),
  description: z.string().trim().min(10).max(1000),
  meetingPoint: z.string().trim().min(3).max(140),
  imageUrl: z.string().max(500).nullable().optional(),
});

const createEventSchema = z.object({
  title: z.string().trim().min(3).max(120),
  destination: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(60),
  category: z.string().trim().min(2).max(40),
  eventDate: z.string().trim().min(4).max(20),
  eventTime: z.string().trim().min(3).max(20),
  totalSlots: z.number().int().min(2).max(500),
  feeInr: z.number().int().min(0).max(50000).default(0),
  description: z.string().trim().min(10).max(1500),
  posterUrl: z.string().max(500).nullable().optional(),
});

const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(60).optional(),
  bio: z.string().trim().max(320).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  experienceLevel: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional(),
  interests: z.array(z.string().trim().min(1).max(30)).max(8).optional(),
  avatarUrl: z.string().max(500).nullable().optional(),
  coverUrl: z.string().max(500).nullable().optional(),
  showCityOnly: z.boolean().optional(),
  showOnlineStatus: z.boolean().optional(),
  profileVisibility: z.enum(['public', 'connections']).optional(),
  gender: z.enum(['female', 'male', 'other', 'prefer_not_to_say']).nullable().optional(),
  phoneNumber: z.string().trim().max(20).optional(),
});

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '7mb' }));

  // Seed lazily once on first request so startup stays fast and resilient
  let seedDone = false;
  app.use('/api', async (_req, _res, next) => {
    if (!seedDone) {
      await ensureSeeded();
      seedDone = true;
    }
    next();
  });

  // --- Health & Upload serving ---
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/uploads/:id', async (req: Request, res: Response) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid upload id.' });
      return;
    }
    try {
      const file = await getUploadById(id);
      if (!file || !ALLOWED_IMAGE_MIMES.has(file.mimeType)) {
        res.status(404).end();
        return;
      }
      const buffer = Buffer.from(file.dataBase64, 'base64');
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch {
      res.status(500).end();
    }
  });

  app.post('/api/uploads', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;

      const parsed = uploadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid image payload.' });
        return;
      }

      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
        parsed.data.dataUrl,
      );
      if (!match) {
        res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];
      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Image must be smaller than 3.5 MB.' });
        return;
      }

      const row = await saveUpload(me.id, mimeType, base64Data, buffer.length);
      res.status(201).json({ url: `/api/uploads/${row.id}`, id: row.id });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Upload failed.' });
    }
  });

  // --- Bootstrap ---
  app.get('/api/bootstrap', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await resolveCurrentUser(req);
      const viewerId = me?.id ?? null;
      const onlineIds = getOnlineUserIds();

      const [storiesList, postsList, plansList, eventsList, suggestedUsers, trendingActivities, myNotifs] =
        await Promise.all([
          fetchStories(viewerId),
          fetchPosts(viewerId),
          fetchPlans(viewerId),
          fetchEvents(viewerId),
          fetchSuggestedUsers(viewerId, onlineIds),
          fetchTrendingActivities(),
          viewerId ? fetchNotificationsForUser(viewerId) : Promise.resolve([]),
        ]);

      res.json({
        me: me ? serializePublicUser(me, { isSelf: true, isOnline: onlineIds.has(me.id) }) : null,
        stories: storiesList,
        posts: postsList,
        plans: plansList,
        events: eventsList,
        suggestedUsers,
        trendingActivities,
        unreadNotifications: myNotifs.filter((n) => !n.isRead).length,
      });
    } catch (error) {
      console.error('Bootstrap error:', error);
      res.status(500).json({ error: 'Failed to load feed data.' });
    }
  });

  // --- Auth & Profile ---
  app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await resolveCurrentUser(req);
      if (!me) {
        res.status(401).json({ error: 'Not signed in.' });
        return;
      }
      const profile = await fetchUserProfile(me.username, me.id, getOnlineUserIds());
      res.json(profile);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load profile.' });
    }
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;

      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please check your profile fields.' });
        return;
      }

      const d = parsed.data;
      const updates: Partial<typeof users.$inferInsert> = {};
      if (d.displayName !== undefined) updates.displayName = d.displayName;
      if (d.bio !== undefined) updates.bio = d.bio;
      if (d.city !== undefined) updates.city = d.city;
      if (d.experienceLevel !== undefined) updates.experienceLevel = d.experienceLevel;
      if (d.interests !== undefined) updates.interests = d.interests;
      if (d.showCityOnly !== undefined) updates.showCityOnly = d.showCityOnly;
      if (d.showOnlineStatus !== undefined) updates.showOnlineStatus = d.showOnlineStatus;
      if (d.profileVisibility !== undefined) updates.profileVisibility = d.profileVisibility;
      if (d.gender !== undefined) updates.gender = d.gender;
      if (d.avatarUrl !== undefined && (d.avatarUrl === null || isSafeMediaUrl(d.avatarUrl))) {
        updates.avatarUrl = d.avatarUrl;
      }
      if (d.coverUrl !== undefined && (d.coverUrl === null || isSafeMediaUrl(d.coverUrl))) {
        updates.coverUrl = d.coverUrl;
      }
      if (d.phoneNumber && d.phoneNumber.replace(/\D/g, '').length >= 10) {
        const digits = d.phoneNumber.replace(/\D/g, '');
        updates.phoneMasked = `••••••${digits.slice(-4)}`;
        updates.phoneVerified = true;
      }

      const [updated] = await db.update(users).set(updates).where(eq(users.id, me.id)).returning();
      res.json({ user: serializePublicUser(updated, { isSelf: true, isOnline: true }) });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update profile.' });
    }
  });

  app.get('/api/users/:username', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await resolveCurrentUser(req);
      const profile = await fetchUserProfile(req.params.username, me?.id ?? null, getOnlineUserIds());
      if (!profile) {
        res.status(404).json({ error: 'Member not found.' });
        return;
      }
      res.json(profile);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load profile.' });
    }
  });

  app.post('/api/users/:id/follow', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const targetId = parseId(req.params.id);
      if (!targetId || targetId === me.id) {
        res.status(400).json({ error: 'Invalid member.' });
        return;
      }
      const existing = await db
        .select()
        .from(follows)
        .where(and(eq(follows.followerId, me.id), eq(follows.followingId, targetId)))
        .limit(1);

      if (existing[0]) {
        await db.delete(follows).where(eq(follows.id, existing[0].id));
        res.json({ isFollowing: false });
        return;
      }

      await db.insert(follows).values({ followerId: me.id, followingId: targetId }).onConflictDoNothing();
      const notif = await createNotification({
        userId: targetId,
        actorId: me.id,
        type: 'follow',
        title: 'New follower',
        body: `${me.displayName} started following you.`,
        entityType: 'user',
        entityId: me.id,
      });
      if (notif) {
        broadcastToUsers([targetId], { type: 'notification:new', notificationId: notif.id });
      }
      res.json({ isFollowing: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Follow action failed.' });
    }
  });

  app.post('/api/users/:id/connect', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const targetId = parseId(req.params.id);
      if (!targetId || targetId === me.id) {
        res.status(400).json({ error: 'Invalid member.' });
        return;
      }

      const existing = await db
        .select()
        .from(connectionRequests)
        .where(
          or(
            and(eq(connectionRequests.senderId, me.id), eq(connectionRequests.receiverId, targetId)),
            and(eq(connectionRequests.senderId, targetId), eq(connectionRequests.receiverId, me.id)),
          ),
        )
        .limit(1);

      if (existing[0]) {
        if (existing[0].receiverId === me.id && existing[0].status === 'pending') {
          await db
            .update(connectionRequests)
            .set({ status: 'accepted' })
            .where(eq(connectionRequests.id, existing[0].id));
          res.json({ connectionStatus: 'accepted' });
          return;
        }
        res.json({ connectionStatus: existing[0].status === 'accepted' ? 'accepted' : 'pending_sent' });
        return;
      }

      await db.insert(connectionRequests).values({ senderId: me.id, receiverId: targetId, status: 'pending' });
      const notif = await createNotification({
        userId: targetId,
        actorId: me.id,
        type: 'connection',
        title: 'Connection request',
        body: `${me.displayName} sent you a connection request.`,
        entityType: 'user',
        entityId: me.id,
      });
      if (notif) broadcastToUsers([targetId], { type: 'notification:new', notificationId: notif.id });
      res.status(201).json({ connectionStatus: 'pending_sent' });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Connection request failed.' });
    }
  });

  app.post('/api/users/:id/block', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const targetId = parseId(req.params.id);
      if (!targetId || targetId === me.id) {
        res.status(400).json({ error: 'Invalid member.' });
        return;
      }
      await db.insert(userBlocks).values({ blockerId: me.id, blockedId: targetId }).onConflictDoNothing();
      await db
        .delete(follows)
        .where(
          or(
            and(eq(follows.followerId, me.id), eq(follows.followingId, targetId)),
            and(eq(follows.followerId, targetId), eq(follows.followingId, me.id)),
          ),
        );
      res.json({ blocked: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Block failed.' });
    }
  });

  // --- Stories ---
  app.post('/api/stories', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const parsed = createStorySchema.safeParse(req.body);
      if (!parsed.success || !isSafeMediaUrl(parsed.data.mediaUrl)) {
        res.status(400).json({ error: 'Please provide a valid photo or video for your story.' });
        return;
      }
      const expiresAt = new Date(Date.now() + 24 * 3600 * 1000);
      const [created] = await db
        .insert(stories)
        .values({
          authorId: me.id,
          mediaUrl: parsed.data.mediaUrl,
          mediaType: parsed.data.mediaType,
          caption: parsed.data.caption,
          location: parsed.data.location || me.city,
          category: parsed.data.category,
          expiresAt,
        })
        .returning();

      res.status(201).json({
        story: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          expiresAt: created.expiresAt.toISOString(),
          author: {
            id: me.id,
            username: me.username,
            displayName: me.displayName,
            city: me.city,
            avatarColor: me.avatarColor,
            avatarUrl: me.avatarUrl,
            isVerified: me.isVerified,
          },
        },
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Could not publish story.' });
    }
  });

  // --- Posts ---
  app.get('/api/posts', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await resolveCurrentUser(req);
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const savedOnly = req.query.saved === '1';
      const rows = await fetchPosts(me?.id ?? null, { category, savedOnly });
      res.json({ posts: rows });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load posts.' });
    }
  });

  app.post('/api/posts', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const parsed = createPostSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please complete the caption, location, and category.' });
        return;
      }
      const media = parsed.data.media.filter((m) => isSafeMediaUrl(m.url));
      const hashtags =
        typeof parsed.data.hashtags === 'string'
          ? extractHashtags(parsed.data.hashtags)
          : extractHashtags((parsed.data.hashtags ?? []).join(' '));

      const [created] = await db
        .insert(posts)
        .values({
          authorId: me.id,
          caption: parsed.data.caption,
          location: parsed.data.location,
          city: parsed.data.city,
          category: parsed.data.category,
          hashtags,
          media,
          postType: parsed.data.postType,
        })
        .returning();

      res.status(201).json({
        post: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          author: {
            id: me.id,
            username: me.username,
            displayName: me.displayName,
            city: me.city,
            avatarColor: me.avatarColor,
            avatarUrl: me.avatarUrl,
            isVerified: me.isVerified,
            isOrganiserVerified: me.isOrganiserVerified,
            experienceLevel: me.experienceLevel,
          },
          likesCount: 0,
          commentsCount: 0,
          isLiked: false,
          isSaved: false,
          recentComments: [],
        },
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Could not publish post.' });
    }
  });

  app.post('/api/posts/:id/like', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const postId = parseId(req.params.id);
      if (!postId) {
        res.status(400).json({ error: 'Invalid post.' });
        return;
      }
      const [postRow] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
      if (!postRow) {
        res.status(404).json({ error: 'Post not found.' });
        return;
      }
      const existing = await db
        .select()
        .from(postLikes)
        .where(and(eq(postLikes.postId, postId), eq(postLikes.userId, me.id)))
        .limit(1);

      let isLiked = false;
      if (existing[0]) {
        await db.delete(postLikes).where(eq(postLikes.id, existing[0].id));
      } else {
        await db.insert(postLikes).values({ postId, userId: me.id }).onConflictDoNothing();
        isLiked = true;
        const notif = await createNotification({
          userId: postRow.authorId,
          actorId: me.id,
          type: 'like',
          title: 'New like',
          body: `${me.displayName} liked your post from ${postRow.location}.`,
          entityType: 'post',
          entityId: postId,
        });
        if (notif) broadcastToUsers([postRow.authorId], { type: 'notification:new', notificationId: notif.id });
      }
      const allLikes = await db.select().from(postLikes).where(eq(postLikes.postId, postId));
      res.json({ isLiked, likesCount: allLikes.length });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Like failed.' });
    }
  });

  app.post('/api/posts/:id/save', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const postId = parseId(req.params.id);
      if (!postId) {
        res.status(400).json({ error: 'Invalid post.' });
        return;
      }
      const existing = await db
        .select()
        .from(postSaves)
        .where(and(eq(postSaves.postId, postId), eq(postSaves.userId, me.id)))
        .limit(1);

      if (existing[0]) {
        await db.delete(postSaves).where(eq(postSaves.id, existing[0].id));
        res.json({ isSaved: false });
        return;
      }
      await db.insert(postSaves).values({ postId, userId: me.id }).onConflictDoNothing();
      res.json({ isSaved: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Save failed.' });
    }
  });

  app.post('/api/posts/:id/comments', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const postId = parseId(req.params.id);
      const parsed = z.object({ content: z.string().trim().min(1).max(500) }).safeParse(req.body);
      if (!postId || !parsed.success) {
        res.status(400).json({ error: 'Please write a comment before posting.' });
        return;
      }
      const [postRow] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
      if (!postRow) {
        res.status(404).json({ error: 'Post not found.' });
        return;
      }
      const [created] = await db
        .insert(postComments)
        .values({ postId, authorId: me.id, content: parsed.data.content })
        .returning();

      const notif = await createNotification({
        userId: postRow.authorId,
        actorId: me.id,
        type: 'comment',
        title: 'New comment',
        body: `${me.displayName} commented: "${parsed.data.content.slice(0, 70)}"`,
        entityType: 'post',
        entityId: postId,
      });
      if (notif) broadcastToUsers([postRow.authorId], { type: 'notification:new', notificationId: notif.id });

      res.status(201).json({
        comment: {
          id: created.id,
          postId,
          content: created.content,
          createdAt: created.createdAt.toISOString(),
          author: {
            id: me.id,
            username: me.username,
            displayName: me.displayName,
            avatarColor: me.avatarColor,
            avatarUrl: me.avatarUrl,
            isVerified: me.isVerified,
          },
        },
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Comment failed.' });
    }
  });

  // --- Small-Group Activity Plans ---
  app.get('/api/plans', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await resolveCurrentUser(req);
      const rows = await fetchPlans(me?.id ?? null);
      res.json({ plans: rows });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load plans.' });
    }
  });

  app.post('/api/plans', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const parsed = createPlanSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please complete all required activity plan details.' });
        return;
      }
      const d = parsed.data;
      const safeImage = d.imageUrl && isSafeMediaUrl(d.imageUrl) ? d.imageUrl : null;
      const [created] = await db
        .insert(activityPlans)
        .values({
          creatorId: me.id,
          title: d.title,
          destination: d.destination,
          region: d.region,
          category: d.category,
          planDate: d.planDate,
          planTime: d.planTime,
          groupSize: d.groupSize,
          difficulty: d.difficulty,
          distanceKm: d.distanceKm,
          womenOnly: d.womenOnly,
          womenFriendly: d.womenFriendly,
          description: d.description,
          meetingPoint: d.meetingPoint,
          imageUrl: safeImage,
        })
        .returning();

      const conv = await ensurePlanGroupConversation(created.id, created.title, me.id);
      res.status(201).json({
        plan: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          creator: {
            id: me.id,
            username: me.username,
            displayName: me.displayName,
            city: me.city,
            avatarColor: me.avatarColor,
            avatarUrl: me.avatarUrl,
            isVerified: me.isVerified,
            isOrganiserVerified: me.isOrganiserVerified,
            experienceLevel: me.experienceLevel,
          },
          acceptedCount: 1,
          availableSpots: calculateAvailableSpots(created.groupSize, 1),
          pendingCount: 0,
          myRequestStatus: 'none',
          conversationId: conv.id,
          requests: [],
        },
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Could not create plan.' });
    }
  });

  app.post('/api/plans/:id/request', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const planId = parseId(req.params.id);
      if (!planId) {
        res.status(400).json({ error: 'Invalid activity plan.' });
        return;
      }
      const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 280) : '';
      const [plan] = await db.select().from(activityPlans).where(eq(activityPlans.id, planId)).limit(1);
      if (!plan) {
        res.status(404).json({ error: 'Plan not found.' });
        return;
      }
      if (plan.creatorId === me.id) {
        res.status(400).json({ error: 'You are already leading this plan.' });
        return;
      }
      if (plan.womenOnly && me.gender && me.gender !== 'female') {
        res.status(403).json({ error: 'This plan is reserved for women participants.' });
        return;
      }

      const acceptedRows = await db
        .select()
        .from(planJoinRequests)
        .where(and(eq(planJoinRequests.planId, planId), eq(planJoinRequests.status, 'accepted')));
      if (calculateAvailableSpots(plan.groupSize, acceptedRows.length + 1) <= 0) {
        res.status(409).json({ error: 'This small group is currently full.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(planJoinRequests)
        .where(and(eq(planJoinRequests.planId, planId), eq(planJoinRequests.userId, me.id)))
        .limit(1);

      if (existing) {
        if (existing.status === 'accepted') {
          res.json({ status: 'accepted' });
          return;
        }
        await db
          .update(planJoinRequests)
          .set({ status: 'pending', note, updatedAt: new Date() })
          .where(eq(planJoinRequests.id, existing.id));
      } else {
        await db.insert(planJoinRequests).values({ planId, userId: me.id, note, status: 'pending' });
      }

      const notif = await createNotification({
        userId: plan.creatorId,
        actorId: me.id,
        type: 'plan_request',
        title: 'New join request',
        body: `${me.displayName} requested to join ${plan.title}.`,
        entityType: 'plan',
        entityId: planId,
      });
      if (notif) broadcastToUsers([plan.creatorId], { type: 'notification:new', notificationId: notif.id });
      res.status(201).json({ status: 'pending' });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Join request failed.' });
    }
  });

  app.post('/api/plans/:id/requests/:requestId/respond', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const planId = parseId(req.params.id);
      const requestId = parseId(req.params.requestId);
      const decision = req.body?.decision === 'accepted' ? 'accepted' : req.body?.decision === 'rejected' ? 'rejected' : null;
      if (!planId || !requestId || !decision) {
        res.status(400).json({ error: 'Invalid request decision.' });
        return;
      }

      const [plan] = await db.select().from(activityPlans).where(eq(activityPlans.id, planId)).limit(1);
      if (!plan || plan.creatorId !== me.id) {
        res.status(403).json({ error: 'Only the plan host can approve or decline requests.' });
        return;
      }

      const [joinReq] = await db
        .select()
        .from(planJoinRequests)
        .where(and(eq(planJoinRequests.id, requestId), eq(planJoinRequests.planId, planId)))
        .limit(1);
      if (!joinReq) {
        res.status(404).json({ error: 'Join request not found.' });
        return;
      }

      if (decision === 'accepted') {
        const acceptedRows = await db
          .select()
          .from(planJoinRequests)
          .where(and(eq(planJoinRequests.planId, planId), eq(planJoinRequests.status, 'accepted')));
        if (calculateAvailableSpots(plan.groupSize, acceptedRows.length + 1) <= 0) {
          res.status(409).json({ error: 'No spots remain in this plan.' });
          return;
        }
      }

      await db
        .update(planJoinRequests)
        .set({ status: decision, updatedAt: new Date() })
        .where(eq(planJoinRequests.id, requestId));

      let conversationId: number | null = null;
      if (decision === 'accepted') {
        const conv = await ensurePlanGroupConversation(plan.id, plan.title, plan.creatorId);
        conversationId = conv.id;
        await db
          .insert(conversationMembers)
          .values({
            conversationId: conv.id,
            userId: joinReq.userId,
            role: 'member',
            requestStatus: 'accepted',
          })
          .onConflictDoNothing();
      }

      const notif = await createNotification({
        userId: joinReq.userId,
        actorId: me.id,
        type: decision === 'accepted' ? 'plan_accepted' : 'plan_rejected',
        title: decision === 'accepted' ? 'Request accepted!' : 'Request update',
        body:
          decision === 'accepted'
            ? `You are confirmed for ${plan.title}. The private group chat is now open.`
            : `Your request for ${plan.title} could not be accommodated this time.`,
        entityType: 'plan',
        entityId: plan.id,
      });
      if (notif) {
        broadcastToUsers([joinReq.userId], { type: 'notification:new', notificationId: notif.id });
      }

      res.json({ status: decision, conversationId });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to respond.' });
    }
  });

  // --- Events ---
  app.get('/api/events', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await resolveCurrentUser(req);
      res.json({ events: await fetchEvents(me?.id ?? null) });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load events.' });
    }
  });

  app.post('/api/events', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const parsed = createEventSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please complete all event details.' });
        return;
      }
      const d = parsed.data;
      const posterUrl = d.posterUrl && isSafeMediaUrl(d.posterUrl) ? d.posterUrl : null;
      const [created] = await db
        .insert(events)
        .values({
          organiserId: me.id,
          title: d.title,
          destination: d.destination,
          city: d.city,
          category: d.category,
          eventDate: d.eventDate,
          eventTime: d.eventTime,
          totalSlots: d.totalSlots,
          feeInr: d.feeInr,
          description: d.description,
          posterUrl,
          status: 'active',
        })
        .returning();

      res.status(201).json({
        event: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          organiser: {
            id: me.id,
            username: me.username,
            displayName: me.displayName,
            city: me.city,
            avatarColor: me.avatarColor,
            avatarUrl: me.avatarUrl,
            isVerified: me.isVerified,
            isOrganiserVerified: me.isOrganiserVerified,
          },
          registeredCount: 0,
          availableSlots: created.totalSlots,
          isRegistered: false,
        },
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Could not publish event.' });
    }
  });

  app.post('/api/events/:id/register', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const eventId = parseId(req.params.id);
      if (!eventId) {
        res.status(400).json({ error: 'Invalid event.' });
        return;
      }
      const [evt] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
      if (!evt || evt.status !== 'active') {
        res.status(404).json({ error: 'Event not available.' });
        return;
      }
      const existing = await db
        .select()
        .from(eventRegistrations)
        .where(and(eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.userId, me.id)))
        .limit(1);

      if (existing[0]) {
        await db.delete(eventRegistrations).where(eq(eventRegistrations.id, existing[0].id));
        const regs = await db.select().from(eventRegistrations).where(eq(eventRegistrations.eventId, eventId));
        res.json({ isRegistered: false, registeredCount: regs.length, availableSlots: Math.max(0, evt.totalSlots - regs.length) });
        return;
      }

      const regs = await db.select().from(eventRegistrations).where(eq(eventRegistrations.eventId, eventId));
      if (regs.length >= evt.totalSlots) {
        res.status(409).json({ error: 'All slots for this event are booked.' });
        return;
      }
      await db.insert(eventRegistrations).values({ eventId, userId: me.id }).onConflictDoNothing();
      const notif = await createNotification({
        userId: evt.organiserId,
        actorId: me.id,
        type: 'event_update',
        title: 'New event registration',
        body: `${me.displayName} registered for ${evt.title}.`,
        entityType: 'event',
        entityId: eventId,
      });
      if (notif) broadcastToUsers([evt.organiserId], { type: 'notification:new', notificationId: notif.id });
      res.status(201).json({
        isRegistered: true,
        registeredCount: regs.length + 1,
        availableSlots: Math.max(0, evt.totalSlots - (regs.length + 1)),
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Registration failed.' });
    }
  });

  // --- Conversations & Real-time Chat ---
  app.get('/api/conversations', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const list = await fetchConversationsForUser(me.id, getOnlineUserIds());
      res.json({ conversations: list });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load chats.' });
    }
  });

  app.post('/api/conversations/direct', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const targetUserId = parseId(String(req.body?.userId ?? ''));
      if (!targetUserId || targetUserId === me.id) {
        res.status(400).json({ error: 'Invalid recipient.' });
        return;
      }
      const target = await getUserById(targetUserId);
      if (!target || target.isSuspended) {
        res.status(404).json({ error: 'Member not found.' });
        return;
      }

      // Check existing direct conversation between these two users
      const myMemberships = await db
        .select()
        .from(conversationMembers)
        .where(eq(conversationMembers.userId, me.id));
      for (const m of myMemberships) {
        const [conv] = await db
          .select()
          .from(conversations)
          .where(and(eq(conversations.id, m.conversationId), eq(conversations.type, 'direct')))
          .limit(1);
        if (!conv) continue;
        const other = await getConversationMembership(conv.id, targetUserId);
        if (other) {
          res.json({ conversationId: conv.id });
          return;
        }
      }

      // Check whether they are connected/following for message request controls
      const [followRow] = await db
        .select()
        .from(follows)
        .where(and(eq(follows.followerId, targetUserId), eq(follows.followingId, me.id)))
        .limit(1);

      const [conv] = await db.insert(conversations).values({ type: 'direct', title: target.displayName }).returning();
      await db.insert(conversationMembers).values([
        { conversationId: conv.id, userId: me.id, role: 'member', requestStatus: 'accepted' },
        {
          conversationId: conv.id,
          userId: targetUserId,
          role: 'member',
          requestStatus: followRow ? 'accepted' : 'requested',
        },
      ]);

      res.status(201).json({ conversationId: conv.id });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Could not open chat.' });
    }
  });

  app.post('/api/conversations/:id/accept', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const convId = parseId(req.params.id);
      if (!convId) {
        res.status(400).json({ error: 'Invalid conversation.' });
        return;
      }
      await db
        .update(conversationMembers)
        .set({ requestStatus: 'accepted' })
        .where(and(eq(conversationMembers.conversationId, convId), eq(conversationMembers.userId, me.id)));
      res.json({ requestStatus: 'accepted' });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Could not accept request.' });
    }
  });

  app.get('/api/conversations/:id/messages', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const convId = parseId(req.params.id);
      if (!convId) {
        res.status(400).json({ error: 'Invalid conversation.' });
        return;
      }
      const member = await getConversationMembership(convId, me.id);
      if (!member) {
        res.status(403).json({ error: 'You are not a member of this conversation.' });
        return;
      }
      const msgs = await fetchConversationMessages(convId);
      await db
        .update(conversationMembers)
        .set({ lastReadAt: new Date() })
        .where(eq(conversationMembers.id, member.id));
      res.json({ messages: msgs });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load messages.' });
    }
  });

  app.post('/api/conversations/:id/messages', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const convId = parseId(req.params.id);
      const parsed = z
        .object({
          content: z.string().trim().max(1500).default(''),
          imageUrl: z.string().max(500).nullable().optional(),
        })
        .safeParse(req.body);
      if (!convId || !parsed.success) {
        res.status(400).json({ error: 'Invalid message.' });
        return;
      }
      const content = parsed.data.content;
      const imageUrl = parsed.data.imageUrl && isSafeMediaUrl(parsed.data.imageUrl) ? parsed.data.imageUrl : null;
      if (!content && !imageUrl) {
        res.status(400).json({ error: 'Write a message or attach a photo.' });
        return;
      }

      const member = await getConversationMembership(convId, me.id);
      if (!member) {
        res.status(403).json({ error: 'You are not a member of this conversation.' });
        return;
      }

      const [created] = await db
        .insert(messages)
        .values({ conversationId: convId, senderId: me.id, content, imageUrl })
        .returning();

      await db
        .update(conversationMembers)
        .set({ lastReadAt: new Date(), requestStatus: 'accepted' })
        .where(eq(conversationMembers.id, member.id));

      const allMembers = await db
        .select()
        .from(conversationMembers)
        .where(eq(conversationMembers.conversationId, convId));

      const messagePayload = {
        id: created.id,
        conversationId: convId,
        senderId: me.id,
        content: created.content,
        imageUrl: created.imageUrl,
        createdAt: created.createdAt.toISOString(),
        sender: {
          id: me.id,
          username: me.username,
          displayName: me.displayName,
          avatarColor: me.avatarColor,
          avatarUrl: me.avatarUrl,
        },
      };

      const memberUserIds = allMembers.map((m) => m.userId);
      broadcastToUsers(memberUserIds, { type: 'chat:message', message: messagePayload });

      for (const m of allMembers) {
        if (m.userId !== me.id) {
          const notif = await createNotification({
            userId: m.userId,
            actorId: me.id,
            type: 'message',
            title: 'New message',
            body: `${me.displayName}: ${(content || 'Sent a photo').slice(0, 80)}`,
            entityType: 'conversation',
            entityId: convId,
          });
          if (notif) broadcastToUsers([m.userId], { type: 'notification:new', notificationId: notif.id });
        }
      }

      res.status(201).json({ message: messagePayload });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to send message.' });
    }
  });

  // --- Notifications ---
  app.get('/api/notifications', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      res.json({ notifications: await fetchNotificationsForUser(me.id) });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load notifications.' });
    }
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, me.id));
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to mark notifications.' });
    }
  });

  // --- Reports ---
  app.post('/api/reports', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      const parsed = z
        .object({
          targetType: z.enum(['user', 'post', 'plan', 'event']),
          targetId: z.number().int().positive(),
          reason: z.string().trim().min(3).max(80),
          details: z.string().trim().max(500).default(''),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please select a reason for reporting.' });
        return;
      }
      await db.insert(reports).values({
        reporterId: me.id,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
        reason: parsed.data.reason,
        details: parsed.data.details,
      });
      res.status(201).json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to submit report.' });
    }
  });

  // --- Admin Panel (Strictly server-authorized) ---
  app.get('/api/admin/overview', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me) return;
      if (me.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      res.json(await fetchAdminOverview());
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load admin overview.' });
    }
  });

  app.patch('/api/admin/users/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me || me.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const targetId = parseId(req.params.id);
      if (!targetId) {
        res.status(400).json({ error: 'Invalid user id.' });
        return;
      }
      const updates: Partial<typeof users.$inferInsert> = {};
      if (typeof req.body?.isSuspended === 'boolean') updates.isSuspended = req.body.isSuspended;
      if (typeof req.body?.isOrganiserVerified === 'boolean') {
        updates.isOrganiserVerified = req.body.isOrganiserVerified;
        if (req.body.isOrganiserVerified) updates.role = 'organiser';
      }
      if (typeof req.body?.isVerified === 'boolean') updates.isVerified = req.body.isVerified;
      const [updated] = await db.update(users).set(updates).where(eq(users.id, targetId)).returning();
      res.json({ user: updated ? serializePublicUser(updated) : null });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Admin update failed.' });
    }
  });

  app.patch('/api/admin/reports/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me || me.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const reportId = parseId(req.params.id);
      const status = req.body?.status === 'resolved' ? 'resolved' : req.body?.status === 'dismissed' ? 'dismissed' : null;
      if (!reportId || !status) {
        res.status(400).json({ error: 'Invalid report update.' });
        return;
      }
      await db.update(reports).set({ status }).where(eq(reports.id, reportId));
      res.json({ ok: true, status });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update report.' });
    }
  });

  app.patch('/api/admin/posts/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me || me.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const postId = parseId(req.params.id);
      if (!postId || typeof req.body?.isHidden !== 'boolean') {
        res.status(400).json({ error: 'Invalid post moderation update.' });
        return;
      }
      await db.update(posts).set({ isHidden: req.body.isHidden }).where(eq(posts.id, postId));
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to moderate post.' });
    }
  });

  app.patch('/api/admin/events/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const me = await requireActiveUser(req, res);
      if (!me || me.role !== 'admin') {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }
      const eventId = parseId(req.params.id);
      const status =
        req.body?.status === 'active' || req.body?.status === 'cancelled' || req.body?.status === 'removed'
          ? req.body.status
          : null;
      if (!eventId || !status) {
        res.status(400).json({ error: 'Invalid event status.' });
        return;
      }
      await db.update(events).set({ status }).where(eq(events.id, eventId));
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to moderate event.' });
    }
  });

  // --- Attach Vite middleware in dev or static dist in prod ---
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // Real-time WebSocket Server for chat & live notifications (same HTTP port)
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws) => {
    let authedUserId: number | null = null;
    const authTimeout = setTimeout(() => {
      if (!authedUserId) ws.close(4001, 'Auth timeout');
    }, 10_000);

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; token?: string };
        if (msg.type === 'auth' && typeof msg.token === 'string') {
          const decoded = await adminAuth.verifyIdToken(msg.token);
          const dbUser = await getUserByUid(decoded.uid);
          if (!dbUser || dbUser.isSuspended) {
            ws.close(4003, 'Unauthorized');
            return;
          }
          authedUserId = dbUser.id;
          clearTimeout(authTimeout);
          const set = userSockets.get(authedUserId) ?? new Set();
          set.add(ws);
          userSockets.set(authedUserId, set);
          ws.send(JSON.stringify({ type: 'auth:ok', userId: authedUserId }));
        }
      } catch {
        ws.close(4001, 'Invalid auth payload');
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimeout);
      if (authedUserId !== null) {
        const set = userSockets.get(authedUserId);
        if (set) {
          set.delete(ws);
          if (set.size === 0) userSockets.delete(authedUserId);
        }
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Vaat server running on http://0.0.0.0:${PORT}`);
  });
}

// Suppress unused warning on desc import kept for clarity
void desc;

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
