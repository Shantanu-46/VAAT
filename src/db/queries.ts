import { and, desc, eq, gt, inArray, ne, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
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
  uploads,
  userBlocks,
  users,
} from './schema.ts';
import type { PostMediaItem } from './schema.ts';
import { calculateAvailableSpots } from '../utils/activityRules.ts';

const ADMIN_EMAIL = 'shantanugaikwad1443@gmail.com';
const AVATAR_PALETTE = ['#1A5B47', '#2E6A7D', '#7C4A2D', '#8B3A4D', '#3B4D6B', '#56643D'];

function sanitizeDbError(err: unknown, context: string): Error {
  console.error(`DB error (${context}):`, err);
  return new Error('Database operation failed. Please try again.', { cause: err });
}

function makeUsernameFromEmail(email: string, uid: string): string {
  const base = (email.split('@')[0] || 'explorer')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 18);
  const suffix = uid.slice(0, 4).toLowerCase().replace(/[^a-z0-9]/g, 'x');
  return `${base || 'explorer'}_${suffix}`;
}

export function serializePublicUser(
  row: typeof users.$inferSelect,
  opts?: { isSelf?: boolean; isOnline?: boolean },
) {
  const base = {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    bio: row.bio,
    city: row.city,
    avatarColor: row.avatarColor,
    avatarUrl: row.avatarUrl,
    coverUrl: row.coverUrl,
    interests: row.interests ?? [],
    experienceLevel: row.experienceLevel,
    role: row.role,
    isVerified: row.isVerified,
    isOrganiserVerified: row.isOrganiserVerified,
    isSuspended: row.isSuspended,
    phoneVerified: row.phoneVerified,
    showCityOnly: row.showCityOnly,
    showOnlineStatus: row.showOnlineStatus,
    profileVisibility: row.profileVisibility,
    badges: row.badges ?? [],
    gender: row.gender,
    isOnline: row.showOnlineStatus ? Boolean(opts?.isOnline) : false,
  };
  if (opts?.isSelf) {
    return {
      ...base,
      email: row.email,
      phoneMasked: row.phoneMasked,
    };
  }
  return base;
}

export async function getOrCreateUserFromAuth(decoded: {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}) {
  try {
    const email = (decoded.email ?? `${decoded.uid}@vaat.local`).toLowerCase();
    const isAdminEmail = email === ADMIN_EMAIL && Boolean(decoded.email_verified);
    const displayName = (decoded.name ?? email.split('@')[0] ?? 'Explorer').trim().slice(0, 60);
    const existing = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);

    if (existing[0]) {
      if (isAdminEmail && existing[0].role !== 'admin') {
        const [promoted] = await db
          .update(users)
          .set({ role: 'admin', isVerified: true, isOrganiserVerified: true })
          .where(eq(users.id, existing[0].id))
          .returning();
        return promoted;
      }
      return existing[0];
    }

    const usernameCandidate = makeUsernameFromEmail(email, decoded.uid);
    const avatarColor = AVATAR_PALETTE[decoded.uid.charCodeAt(0) % AVATAR_PALETTE.length];

    const [created] = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        username: usernameCandidate,
        displayName,
        bio: 'Exploring trails, roads, and weekends across Maharashtra.',
        city: 'Pune',
        avatarColor,
        avatarUrl: decoded.picture && decoded.picture.startsWith('https://') ? decoded.picture : null,
        interests: ['Trekking', 'Cycling'],
        experienceLevel: 'Beginner',
        role: isAdminEmail ? 'admin' : 'member',
        isVerified: isAdminEmail,
        isOrganiserVerified: isAdminEmail,
        badges: isAdminEmail ? ['Platform Admin', 'Sahyadri Member'] : ['New Explorer'],
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    return created;
  } catch (err) {
    throw sanitizeDbError(err, 'getOrCreateUserFromAuth');
  }
}

export async function getUserById(userId: number) {
  try {
    const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    return row ?? null;
  } catch (err) {
    throw sanitizeDbError(err, 'getUserById');
  }
}

export async function getUserByUid(uid: string) {
  try {
    const [row] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return row ?? null;
  } catch (err) {
    throw sanitizeDbError(err, 'getUserByUid');
  }
}

export async function getBlockedUserIds(viewerId: number | null): Promise<Set<number>> {
  if (!viewerId) return new Set();
  try {
    const rows = await db
      .select()
      .from(userBlocks)
      .where(or(eq(userBlocks.blockerId, viewerId), eq(userBlocks.blockedId, viewerId)));
    const blocked = new Set<number>();
    for (const r of rows) {
      if (r.blockerId === viewerId) blocked.add(r.blockedId);
      if (r.blockedId === viewerId) blocked.add(r.blockerId);
    }
    return blocked;
  } catch (err) {
    throw sanitizeDbError(err, 'getBlockedUserIds');
  }
}

export async function fetchStories(viewerId: number | null) {
  try {
    const blocked = await getBlockedUserIds(viewerId);
    const now = new Date();
    const rows = await db
      .select({
        story: stories,
        author: users,
      })
      .from(stories)
      .innerJoin(users, eq(stories.authorId, users.id))
      .where(and(gt(stories.expiresAt, now), eq(users.isSuspended, false)))
      .orderBy(desc(stories.createdAt))
      .limit(24);

    return rows
      .filter((r) => !blocked.has(r.author.id))
      .map((r) => ({
        id: r.story.id,
        mediaUrl: r.story.mediaUrl,
        mediaType: r.story.mediaType === 'video' ? ('video' as const) : ('image' as const),
        caption: r.story.caption,
        location: r.story.location,
        category: r.story.category,
        createdAt: r.story.createdAt.toISOString(),
        expiresAt: r.story.expiresAt.toISOString(),
        author: {
          id: r.author.id,
          username: r.author.username,
          displayName: r.author.displayName,
          city: r.author.city,
          avatarColor: r.author.avatarColor,
          avatarUrl: r.author.avatarUrl,
          isVerified: r.author.isVerified,
        },
      }));
  } catch (err) {
    throw sanitizeDbError(err, 'fetchStories');
  }
}

export async function fetchPosts(viewerId: number | null, filter?: { authorId?: number; category?: string; savedOnly?: boolean }) {
  try {
    const blocked = await getBlockedUserIds(viewerId);
    const conditions = [eq(posts.isHidden, false), eq(users.isSuspended, false)];
    if (filter?.authorId) conditions.push(eq(posts.authorId, filter.authorId));
    if (filter?.category && filter.category !== 'All') conditions.push(eq(posts.category, filter.category));

    const rows = await db
      .select({
        post: posts,
        author: users,
      })
      .from(posts)
      .innerJoin(users, eq(posts.authorId, users.id))
      .where(and(...conditions))
      .orderBy(desc(posts.createdAt))
      .limit(50);

    const visibleRows = rows.filter((r) => !blocked.has(r.author.id));
    if (visibleRows.length === 0) return [];

    const postIds = visibleRows.map((r) => r.post.id);

    const [likeCounts, commentCounts, myLikes, mySaves, allComments] = await Promise.all([
      db
        .select({ postId: postLikes.postId, count: sql<number>`count(*)::int` })
        .from(postLikes)
        .where(inArray(postLikes.postId, postIds))
        .groupBy(postLikes.postId),
      db
        .select({ postId: postComments.postId, count: sql<number>`count(*)::int` })
        .from(postComments)
        .where(inArray(postComments.postId, postIds))
        .groupBy(postComments.postId),
      viewerId
        ? db
            .select({ postId: postLikes.postId })
            .from(postLikes)
            .where(and(eq(postLikes.userId, viewerId), inArray(postLikes.postId, postIds)))
        : Promise.resolve([]),
      viewerId
        ? db
            .select({ postId: postSaves.postId })
            .from(postSaves)
            .where(and(eq(postSaves.userId, viewerId), inArray(postSaves.postId, postIds)))
        : Promise.resolve([]),
      db
        .select({
          comment: postComments,
          author: users,
        })
        .from(postComments)
        .innerJoin(users, eq(postComments.authorId, users.id))
        .where(inArray(postComments.postId, postIds))
        .orderBy(desc(postComments.createdAt)),
    ]);

    const likeMap = new Map(likeCounts.map((l) => [l.postId, l.count]));
    const commentMap = new Map(commentCounts.map((c) => [c.postId, c.count]));
    const myLikeSet = new Set(myLikes.map((l) => l.postId));
    const mySaveSet = new Set(mySaves.map((s) => s.postId));
    const recentCommentsMap = new Map<number, Array<{
      id: number;
      postId: number;
      content: string;
      createdAt: string;
      author: {
        id: number;
        username: string;
        displayName: string;
        avatarColor: string;
        avatarUrl: string | null;
        isVerified: boolean;
      };
    }>>();

    for (const row of allComments) {
      if (blocked.has(row.author.id)) continue;
      const list = recentCommentsMap.get(row.comment.postId) ?? [];
      if (list.length < 3) {
        list.unshift({
          id: row.comment.id,
          postId: row.comment.postId,
          content: row.comment.content,
          createdAt: row.comment.createdAt.toISOString(),
          author: {
            id: row.author.id,
            username: row.author.username,
            displayName: row.author.displayName,
            avatarColor: row.author.avatarColor,
            avatarUrl: row.author.avatarUrl,
            isVerified: row.author.isVerified,
          },
        });
        recentCommentsMap.set(row.comment.postId, list);
      }
    }

    const mapped = visibleRows.map((r) => ({
      id: r.post.id,
      caption: r.post.caption,
      location: r.post.location,
      city: r.post.city,
      category: r.post.category,
      hashtags: r.post.hashtags ?? [],
      media: (r.post.media ?? []) as PostMediaItem[],
      postType: r.post.postType,
      isHidden: r.post.isHidden,
      createdAt: r.post.createdAt.toISOString(),
      author: {
        id: r.author.id,
        username: r.author.username,
        displayName: r.author.displayName,
        city: r.author.city,
        avatarColor: r.author.avatarColor,
        avatarUrl: r.author.avatarUrl,
        isVerified: r.author.isVerified,
        isOrganiserVerified: r.author.isOrganiserVerified,
        experienceLevel: r.author.experienceLevel,
      },
      likesCount: likeMap.get(r.post.id) ?? 0,
      commentsCount: commentMap.get(r.post.id) ?? 0,
      isLiked: myLikeSet.has(r.post.id),
      isSaved: mySaveSet.has(r.post.id),
      recentComments: recentCommentsMap.get(r.post.id) ?? [],
    }));

    return filter?.savedOnly ? mapped.filter((p) => p.isSaved) : mapped;
  } catch (err) {
    throw sanitizeDbError(err, 'fetchPosts');
  }
}

export async function fetchPlans(viewerId: number | null) {
  try {
    const blocked = await getBlockedUserIds(viewerId);
    const rows = await db
      .select({
        plan: activityPlans,
        creator: users,
      })
      .from(activityPlans)
      .innerJoin(users, eq(activityPlans.creatorId, users.id))
      .where(eq(users.isSuspended, false))
      .orderBy(desc(activityPlans.createdAt))
      .limit(40);

    const visible = rows.filter((r) => !blocked.has(r.creator.id));
    if (visible.length === 0) return [];
    const planIds = visible.map((r) => r.plan.id);

    const [allRequests, convRows] = await Promise.all([
      db
        .select({
          req: planJoinRequests,
          user: users,
        })
        .from(planJoinRequests)
        .innerJoin(users, eq(planJoinRequests.userId, users.id))
        .where(inArray(planJoinRequests.planId, planIds))
        .orderBy(desc(planJoinRequests.createdAt)),
      db
        .select({ id: conversations.id, planId: conversations.planId })
        .from(conversations)
        .where(inArray(conversations.planId, planIds)),
    ]);

    const convByPlan = new Map<number, number>();
    for (const c of convRows) {
      if (c.planId) convByPlan.set(c.planId, c.id);
    }

    return visible.map((r) => {
      const reqs = allRequests.filter((jr) => jr.req.planId === r.plan.id);
      const acceptedCount = reqs.filter((jr) => jr.req.status === 'accepted').length + 1; // +1 for creator
      const pendingCount = reqs.filter((jr) => jr.req.status === 'pending').length;
      const myReq = viewerId ? reqs.find((jr) => jr.req.userId === viewerId) : undefined;
      const isCreator = viewerId === r.creator.id;
      const myRequestStatus = myReq
        ? (myReq.req.status as 'pending' | 'accepted' | 'rejected')
        : 'none';
      const canSeeChat = isCreator || myRequestStatus === 'accepted';

      return {
        id: r.plan.id,
        title: r.plan.title,
        destination: r.plan.destination,
        region: r.plan.region,
        category: r.plan.category,
        planDate: r.plan.planDate,
        planTime: r.plan.planTime,
        groupSize: r.plan.groupSize,
        difficulty: r.plan.difficulty,
        distanceKm: r.plan.distanceKm,
        womenOnly: r.plan.womenOnly,
        womenFriendly: r.plan.womenFriendly,
        description: r.plan.description,
        meetingPoint: r.plan.meetingPoint,
        imageUrl: r.plan.imageUrl,
        createdAt: r.plan.createdAt.toISOString(),
        creator: {
          id: r.creator.id,
          username: r.creator.username,
          displayName: r.creator.displayName,
          city: r.creator.city,
          avatarColor: r.creator.avatarColor,
          avatarUrl: r.creator.avatarUrl,
          isVerified: r.creator.isVerified,
          isOrganiserVerified: r.creator.isOrganiserVerified,
          experienceLevel: r.creator.experienceLevel,
        },
        acceptedCount,
        availableSpots: calculateAvailableSpots(r.plan.groupSize, acceptedCount),
        pendingCount,
        myRequestStatus,
        conversationId: canSeeChat ? (convByPlan.get(r.plan.id) ?? null) : null,
        requests: isCreator
          ? reqs.map((jr) => ({
              id: jr.req.id,
              userId: jr.req.userId,
              note: jr.req.note,
              status: jr.req.status as 'pending' | 'accepted' | 'rejected',
              createdAt: jr.req.createdAt.toISOString(),
              user: {
                id: jr.user.id,
                username: jr.user.username,
                displayName: jr.user.displayName,
                city: jr.user.city,
                avatarColor: jr.user.avatarColor,
                avatarUrl: jr.user.avatarUrl,
                experienceLevel: jr.user.experienceLevel,
                isVerified: jr.user.isVerified,
              },
            }))
          : undefined,
      };
    });
  } catch (err) {
    throw sanitizeDbError(err, 'fetchPlans');
  }
}

export async function fetchEvents(viewerId: number | null, includeRemoved = false) {
  try {
    const conditions = includeRemoved ? [] : [eq(events.status, 'active')];
    const rows = await db
      .select({
        event: events,
        organiser: users,
      })
      .from(events)
      .innerJoin(users, eq(events.organiserId, users.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(events.createdAt))
      .limit(40);

    if (rows.length === 0) return [];
    const eventIds = rows.map((r) => r.event.id);
    const [regCounts, myRegs] = await Promise.all([
      db
        .select({ eventId: eventRegistrations.eventId, count: sql<number>`count(*)::int` })
        .from(eventRegistrations)
        .where(inArray(eventRegistrations.eventId, eventIds))
        .groupBy(eventRegistrations.eventId),
      viewerId
        ? db
            .select({ eventId: eventRegistrations.eventId })
            .from(eventRegistrations)
            .where(and(eq(eventRegistrations.userId, viewerId), inArray(eventRegistrations.eventId, eventIds)))
        : Promise.resolve([]),
    ]);

    const regMap = new Map(regCounts.map((r) => [r.eventId, r.count]));
    const myRegSet = new Set(myRegs.map((r) => r.eventId));

    return rows.map((r) => {
      const registeredCount = regMap.get(r.event.id) ?? 0;
      return {
        id: r.event.id,
        title: r.event.title,
        destination: r.event.destination,
        city: r.event.city,
        category: r.event.category,
        eventDate: r.event.eventDate,
        eventTime: r.event.eventTime,
        totalSlots: r.event.totalSlots,
        feeInr: r.event.feeInr,
        description: r.event.description,
        posterUrl: r.event.posterUrl,
        status: r.event.status,
        createdAt: r.event.createdAt.toISOString(),
        organiser: {
          id: r.organiser.id,
          username: r.organiser.username,
          displayName: r.organiser.displayName,
          city: r.organiser.city,
          avatarColor: r.organiser.avatarColor,
          avatarUrl: r.organiser.avatarUrl,
          isVerified: r.organiser.isVerified,
          isOrganiserVerified: r.organiser.isOrganiserVerified,
        },
        registeredCount,
        availableSlots: Math.max(0, r.event.totalSlots - registeredCount),
        isRegistered: myRegSet.has(r.event.id),
      };
    });
  } catch (err) {
    throw sanitizeDbError(err, 'fetchEvents');
  }
}

export async function fetchSuggestedUsers(viewerId: number | null, onlineUserIds: Set<number>) {
  try {
    const blocked = await getBlockedUserIds(viewerId);
    const allUsers = await db
      .select()
      .from(users)
      .where(eq(users.isSuspended, false))
      .orderBy(desc(users.isVerified), desc(users.createdAt))
      .limit(24);

    const candidateIds = allUsers
      .filter((u) => u.id !== viewerId && !blocked.has(u.id))
      .map((u) => u.id);
    if (candidateIds.length === 0) return [];

    const [followerCounts, myFollows, myConns] = await Promise.all([
      db
        .select({ userId: follows.followingId, count: sql<number>`count(*)::int` })
        .from(follows)
        .where(inArray(follows.followingId, candidateIds))
        .groupBy(follows.followingId),
      viewerId
        ? db
            .select({ followingId: follows.followingId })
            .from(follows)
            .where(and(eq(follows.followerId, viewerId), inArray(follows.followingId, candidateIds)))
        : Promise.resolve([]),
      viewerId
        ? db
            .select()
            .from(connectionRequests)
            .where(
              or(
                eq(connectionRequests.senderId, viewerId),
                eq(connectionRequests.receiverId, viewerId),
              ),
            )
        : Promise.resolve([]),
    ]);

    const followerMap = new Map(followerCounts.map((f) => [f.userId, f.count]));
    const followSet = new Set(myFollows.map((f) => f.followingId));

    return allUsers
      .filter((u) => u.id !== viewerId && !blocked.has(u.id))
      .map((u) => {
        const conn = myConns.find((c) => c.senderId === u.id || c.receiverId === u.id);
        let connectionStatus: 'none' | 'pending_sent' | 'pending_received' | 'accepted' = 'none';
        if (conn) {
          if (conn.status === 'accepted') connectionStatus = 'accepted';
          else if (conn.senderId === viewerId) connectionStatus = 'pending_sent';
          else connectionStatus = 'pending_received';
        }
        return {
          ...serializePublicUser(u, { isOnline: onlineUserIds.has(u.id) }),
          followersCount: followerMap.get(u.id) ?? 0,
          isFollowing: followSet.has(u.id),
          connectionStatus,
        };
      });
  } catch (err) {
    throw sanitizeDbError(err, 'fetchSuggestedUsers');
  }
}

export async function fetchUserProfile(username: string, viewerId: number | null, onlineUserIds: Set<number>) {
  try {
    const [target] = await db.select().from(users).where(eq(users.username, username)).limit(1);
    if (!target) return null;

    const [followersCountRows, followingCountRows, postsCountRows, followRow, connRows, userPosts, userPlans] =
      await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(follows).where(eq(follows.followingId, target.id)),
        db.select({ count: sql<number>`count(*)::int` }).from(follows).where(eq(follows.followerId, target.id)),
        db.select({ count: sql<number>`count(*)::int` }).from(posts).where(and(eq(posts.authorId, target.id), eq(posts.isHidden, false))),
        viewerId
          ? db
              .select()
              .from(follows)
              .where(and(eq(follows.followerId, viewerId), eq(follows.followingId, target.id)))
              .limit(1)
          : Promise.resolve([]),
        viewerId
          ? db
              .select()
              .from(connectionRequests)
              .where(
                or(
                  and(eq(connectionRequests.senderId, viewerId), eq(connectionRequests.receiverId, target.id)),
                  and(eq(connectionRequests.senderId, target.id), eq(connectionRequests.receiverId, viewerId)),
                ),
              )
              .limit(1)
          : Promise.resolve([]),
        fetchPosts(viewerId, { authorId: target.id }),
        db
          .select()
          .from(activityPlans)
          .where(eq(activityPlans.creatorId, target.id))
          .orderBy(desc(activityPlans.createdAt))
          .limit(12),
      ]);

    let connectionStatus: 'none' | 'pending_sent' | 'pending_received' | 'accepted' = 'none';
    if (connRows[0]) {
      if (connRows[0].status === 'accepted') connectionStatus = 'accepted';
      else if (connRows[0].senderId === viewerId) connectionStatus = 'pending_sent';
      else connectionStatus = 'pending_received';
    }

    return {
      user: {
        ...serializePublicUser(target, {
          isSelf: viewerId === target.id,
          isOnline: onlineUserIds.has(target.id),
        }),
        followersCount: followersCountRows[0]?.count ?? 0,
        followingCount: followingCountRows[0]?.count ?? 0,
        postsCount: postsCountRows[0]?.count ?? 0,
        isFollowing: Boolean(followRow[0]),
        connectionStatus,
      },
      posts: userPosts,
      activityHistory: userPlans.map((p) => ({
        id: p.id,
        title: p.title,
        destination: p.destination,
        category: p.category,
        planDate: p.planDate,
        difficulty: p.difficulty,
        region: p.region,
      })),
    };
  } catch (err) {
    throw sanitizeDbError(err, 'fetchUserProfile');
  }
}

export async function fetchConversationsForUser(userId: number, onlineUserIds: Set<number>) {
  try {
    const memberships = await db
      .select()
      .from(conversationMembers)
      .where(eq(conversationMembers.userId, userId));

    if (memberships.length === 0) return [];
    const convIds = memberships.map((m) => m.conversationId);

    const [convRows, allMembers, recentMsgs] = await Promise.all([
      db.select().from(conversations).where(inArray(conversations.id, convIds)),
      db
        .select({
          member: conversationMembers,
          user: users,
        })
        .from(conversationMembers)
        .innerJoin(users, eq(conversationMembers.userId, users.id))
        .where(inArray(conversationMembers.conversationId, convIds)),
      db
        .select({
          msg: messages,
          sender: users,
        })
        .from(messages)
        .innerJoin(users, eq(messages.senderId, users.id))
        .where(inArray(messages.conversationId, convIds))
        .orderBy(desc(messages.createdAt)),
    ]);

    return convRows
      .map((conv) => {
        const myMembership = memberships.find((m) => m.conversationId === conv.id)!;
        const membersList = allMembers
          .filter((m) => m.member.conversationId === conv.id)
          .map((m) => ({
            id: m.user.id,
            username: m.user.username,
            displayName: m.user.displayName,
            avatarColor: m.user.avatarColor,
            avatarUrl: m.user.avatarUrl,
            showOnlineStatus: m.user.showOnlineStatus,
            isOnline: m.user.showOnlineStatus ? onlineUserIds.has(m.user.id) : false,
            lastReadAt: m.member.lastReadAt ? m.member.lastReadAt.toISOString() : null,
          }));

        const convMsgs = recentMsgs.filter((m) => m.msg.conversationId === conv.id);
        const latest = convMsgs[0];
        const other = membersList.find((m) => m.id !== userId);
        const unreadCount = myMembership.lastReadAt
          ? convMsgs.filter(
              (m) => m.msg.senderId !== userId && m.msg.createdAt > myMembership.lastReadAt!,
            ).length
          : convMsgs.filter((m) => m.msg.senderId !== userId).length;

        return {
          id: conv.id,
          type: conv.type as 'direct' | 'plan_group',
          title: conv.type === 'direct' ? (other?.displayName ?? 'Direct message') : (conv.title ?? 'Group chat'),
          planId: conv.planId,
          requestStatus: myMembership.requestStatus as 'accepted' | 'requested',
          members: membersList,
          lastMessage: latest
            ? {
                id: latest.msg.id,
                content: latest.msg.content,
                senderName: latest.sender.displayName,
                createdAt: latest.msg.createdAt.toISOString(),
                imageUrl: latest.msg.imageUrl,
              }
            : null,
          unreadCount,
        };
      })
      .sort((a, b) => {
        const ta = a.lastMessage ? Date.parse(a.lastMessage.createdAt) : 0;
        const tb = b.lastMessage ? Date.parse(b.lastMessage.createdAt) : 0;
        return tb - ta;
      });
  } catch (err) {
    throw sanitizeDbError(err, 'fetchConversationsForUser');
  }
}

export async function ensurePlanGroupConversation(planId: number, title: string, creatorId: number) {
  try {
    const existing = await db
      .select()
      .from(conversations)
      .where(eq(conversations.planId, planId))
      .limit(1);
    if (existing[0]) return existing[0];

    const [created] = await db
      .insert(conversations)
      .values({
        type: 'plan_group',
        title,
        planId,
      })
      .onConflictDoNothing()
      .returning();

    const conv = created ?? (await db.select().from(conversations).where(eq(conversations.planId, planId)).limit(1))[0];
    await db
      .insert(conversationMembers)
      .values({
        conversationId: conv.id,
        userId: creatorId,
        role: 'owner',
        requestStatus: 'accepted',
      })
      .onConflictDoNothing();
    return conv;
  } catch (err) {
    throw sanitizeDbError(err, 'ensurePlanGroupConversation');
  }
}

export async function fetchNotificationsForUser(userId: number) {
  try {
    const rows = await db
      .select({
        notif: notifications,
        actor: users,
      })
      .from(notifications)
      .leftJoin(users, eq(notifications.actorId, users.id))
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(40);

    return rows.map((r) => ({
      id: r.notif.id,
      type: r.notif.type,
      title: r.notif.title,
      body: r.notif.body,
      entityType: r.notif.entityType,
      entityId: r.notif.entityId,
      isRead: r.notif.isRead,
      createdAt: r.notif.createdAt.toISOString(),
      actor: r.actor
        ? {
            id: r.actor.id,
            username: r.actor.username,
            displayName: r.actor.displayName,
            avatarColor: r.actor.avatarColor,
            avatarUrl: r.actor.avatarUrl,
          }
        : null,
    }));
  } catch (err) {
    throw sanitizeDbError(err, 'fetchNotificationsForUser');
  }
}

export async function createNotification(input: {
  userId: number;
  actorId?: number | null;
  type: string;
  title: string;
  body: string;
  entityType?: string | null;
  entityId?: number | null;
}) {
  try {
    if (input.actorId && input.actorId === input.userId) return null;
    const [created] = await db
      .insert(notifications)
      .values({
        userId: input.userId,
        actorId: input.actorId ?? null,
        type: input.type,
        title: input.title,
        body: input.body,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
      })
      .returning();
    return created;
  } catch (err) {
    throw sanitizeDbError(err, 'createNotification');
  }
}

export async function saveUpload(ownerId: number, mimeType: string, dataBase64: string, sizeBytes: number) {
  try {
    const [row] = await db
      .insert(uploads)
      .values({ ownerId, mimeType, dataBase64, sizeBytes })
      .returning({ id: uploads.id });
    return row;
  } catch (err) {
    throw sanitizeDbError(err, 'saveUpload');
  }
}

export async function getUploadById(id: number) {
  try {
    const [row] = await db.select().from(uploads).where(eq(uploads.id, id)).limit(1);
    return row ?? null;
  } catch (err) {
    throw sanitizeDbError(err, 'getUploadById');
  }
}

export async function fetchTrendingActivities() {
  try {
    const rows = await db
      .select({
        region: activityPlans.region,
        category: activityPlans.category,
        count: sql<number>`count(*)::int`,
      })
      .from(activityPlans)
      .groupBy(activityPlans.region, activityPlans.category)
      .orderBy(desc(sql`count(*)`))
      .limit(5);

    return rows.map((r) => ({
      label: `${r.region} ${r.category}`,
      region: r.region,
      category: r.category,
      count: r.count,
    }));
  } catch (err) {
    throw sanitizeDbError(err, 'fetchTrendingActivities');
  }
}

export async function fetchAdminOverview() {
  try {
    const [userRows, reportRows, eventRows, postRows, msgCountRows, planCountRows] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)).limit(60),
      db
        .select({
          report: reports,
          reporter: users,
        })
        .from(reports)
        .innerJoin(users, eq(reports.reporterId, users.id))
        .orderBy(desc(reports.createdAt))
        .limit(50),
      fetchEvents(null, true),
      db
        .select({
          post: posts,
          author: users,
        })
        .from(posts)
        .innerJoin(users, eq(posts.authorId, users.id))
        .orderBy(desc(posts.createdAt))
        .limit(30),
      db.select({ count: sql<number>`count(*)::int` }).from(messages),
      db.select({ count: sql<number>`count(*)::int` }).from(activityPlans),
    ]);

    return {
      stats: {
        users: userRows.length,
        posts: postRows.length,
        plans: planCountRows[0]?.count ?? 0,
        events: eventRows.length,
        openReports: reportRows.filter((r) => r.report.status === 'open').length,
        messages: msgCountRows[0]?.count ?? 0,
      },
      users: userRows.map((u) => serializePublicUser(u)),
      reports: reportRows.map((r) => ({
        id: r.report.id,
        targetType: r.report.targetType,
        targetId: r.report.targetId,
        reason: r.report.reason,
        details: r.report.details,
        status: r.report.status,
        createdAt: r.report.createdAt.toISOString(),
        reporter: {
          id: r.reporter.id,
          username: r.reporter.username,
          displayName: r.reporter.displayName,
        },
      })),
      events: eventRows,
      posts: postRows.map((p) => ({
        id: p.post.id,
        caption: p.post.caption,
        city: p.post.city,
        category: p.post.category,
        isHidden: p.post.isHidden,
        createdAt: p.post.createdAt.toISOString(),
        author: {
          id: p.author.id,
          username: p.author.username,
          displayName: p.author.displayName,
          city: p.author.city,
          avatarColor: p.author.avatarColor,
          avatarUrl: p.author.avatarUrl,
          isVerified: p.author.isVerified,
          isOrganiserVerified: p.author.isOrganiserVerified,
          experienceLevel: p.author.experienceLevel,
        },
      })),
    };
  } catch (err) {
    throw sanitizeDbError(err, 'fetchAdminOverview');
  }
}

export async function getConversationMembership(conversationId: number, userId: number) {
  try {
    const [row] = await db
      .select()
      .from(conversationMembers)
      .where(and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.userId, userId)))
      .limit(1);
    return row ?? null;
  } catch (err) {
    throw sanitizeDbError(err, 'getConversationMembership');
  }
}

export async function fetchConversationMessages(conversationId: number) {
  try {
    const rows = await db
      .select({
        msg: messages,
        sender: users,
      })
      .from(messages)
      .innerJoin(users, eq(messages.senderId, users.id))
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.id)
      .limit(200);

    return rows.map((r) => ({
      id: r.msg.id,
      conversationId: r.msg.conversationId,
      senderId: r.msg.senderId,
      content: r.msg.content,
      imageUrl: r.msg.imageUrl,
      createdAt: r.msg.createdAt.toISOString(),
      sender: {
        id: r.sender.id,
        username: r.sender.username,
        displayName: r.sender.displayName,
        avatarColor: r.sender.avatarColor,
        avatarUrl: r.sender.avatarUrl,
      },
    }));
  } catch (err) {
    throw sanitizeDbError(err, 'fetchConversationMessages');
  }
}

// Keep unused imports clean if Drizzle expands
export { ne };
