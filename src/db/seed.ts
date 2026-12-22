import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityPlans,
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
  posts,
  stories,
  users,
} from './schema.ts';

const IMG = {
  harishchandragad: '/src/assets/images/harishchandragad_sunrise_1797938629084.jpg',
  lonavala: '/src/assets/images/lonavala_cycling_1797938631373.jpg',
  bhandardara: '/src/assets/images/bhandardara_camp_1797938630355.jpg',
  mumbaiRun: '/src/assets/images/mumbai_runners_1797938632098.jpg',
  konkanRide: '/src/assets/images/konkan_riders_1797938633607.jpg',
  kaas: '/src/assets/images/kaas_story_1797938631483.jpg',
};

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error('Seed failed:', err);
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existing = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  if ((existing[0]?.count ?? 0) > 0) {
    return;
  }

  console.log('Seeding Vaat Maharashtra community data...');

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        uid: 'seed:rohan_kulkarni',
        email: 'rohan@vaat.community',
        username: 'rohan_trails',
        displayName: 'Rohan Kulkarni',
        bio: 'Sahyadri fort trekker & ridge navigator based in Pune. Weekend sunrise summits, small groups, zero litter.',
        city: 'Pune',
        avatarColor: '#1A5B47',
        coverUrl: IMG.harishchandragad,
        interests: ['Trekking', 'Camping', 'Photography'],
        experienceLevel: 'Advanced',
        role: 'organiser',
        isVerified: true,
        isOrganiserVerified: true,
        phoneVerified: true,
        badges: ['Sahyadri Lead', 'Leave No Trace', '25+ Summits'],
        gender: 'male',
      },
      {
        uid: 'seed:meera_patil',
        email: 'meera@vaat.community',
        username: 'meera_rides',
        displayName: 'Meera Patil',
        bio: 'Endurance road cyclist climbing Lonavala and Sinhagad before work. Hosting women-friendly dawn spins.',
        city: 'Pune',
        avatarColor: '#2E6A7D',
        coverUrl: IMG.lonavala,
        interests: ['Cycling', 'Running', 'Trekking'],
        experienceLevel: 'Advanced',
        role: 'organiser',
        isVerified: true,
        isOrganiserVerified: true,
        phoneVerified: true,
        badges: ['Ghat Climber', 'Women Lead'],
        gender: 'female',
      },
      {
        uid: 'seed:aditya_sawant',
        email: 'aditya@vaat.community',
        username: 'aditya_konkan',
        displayName: 'Aditya Sawant',
        bio: 'Coastal motorcycle touring from Alibaug to Tarkarli. Mapping quiet fishing coves and tea stops.',
        city: 'Ratnagiri',
        avatarColor: '#7C4A2D',
        coverUrl: IMG.konkanRide,
        interests: ['Riding', 'Camping', 'Photography'],
        experienceLevel: 'Intermediate',
        role: 'member',
        isVerified: true,
        isOrganiserVerified: false,
        phoneVerified: true,
        badges: ['Konkan Explorer', 'Safe Convoy'],
        gender: 'male',
      },
      {
        uid: 'seed:ananya_joshi',
        email: 'ananya@vaat.community',
        username: 'ananya_runs',
        displayName: 'Ananya Joshi',
        bio: 'Marine Drive & SGNP trail runner. Building calm 5K–15K social morning clubs in South Mumbai.',
        city: 'Mumbai',
        avatarColor: '#8B3A4D',
        coverUrl: IMG.mumbaiRun,
        interests: ['Running', 'Sports', 'Trekking'],
        experienceLevel: 'Intermediate',
        role: 'organiser',
        isVerified: true,
        isOrganiserVerified: true,
        phoneVerified: true,
        badges: ['Dawn Pacer', 'Community Host'],
        gender: 'female',
      },
      {
        uid: 'seed:vikram_shinde',
        email: 'vikram@vaat.community',
        username: 'vikram_bhandardara',
        displayName: 'Vikram Shinde',
        bio: 'Stargazing & lakeside camp host near Bhandardara and Kalsubai. Certified wilderness first-aid.',
        city: 'Nashik',
        avatarColor: '#3B4D6B',
        coverUrl: IMG.bhandardara,
        interests: ['Camping', 'Trekking', 'Photography'],
        experienceLevel: 'Advanced',
        role: 'organiser',
        isVerified: true,
        isOrganiserVerified: true,
        phoneVerified: true,
        badges: ['First Aid Certified', 'Dark Sky Host'],
        gender: 'male',
      },
      {
        uid: 'seed:sneha_desai',
        email: 'sneha@vaat.community',
        username: 'sneha_kaas',
        displayName: 'Sneha Desai',
        bio: 'Botanical photographer and weekend hiker exploring Kaas, Vasota, and Mahabaleshwar ridges.',
        city: 'Satara',
        avatarColor: '#56643D',
        coverUrl: IMG.kaas,
        interests: ['Photography', 'Trekking', 'Camping'],
        experienceLevel: 'Intermediate',
        role: 'member',
        isVerified: false,
        isOrganiserVerified: false,
        phoneVerified: true,
        badges: ['Monsoon Chronicler'],
        gender: 'female',
      },
    ])
    .returning();

  const [rohan, meera, aditya, ananya, vikram, sneha] = insertedUsers;

  // Follow graph
  await db.insert(follows).values([
    { followerId: meera.id, followingId: rohan.id },
    { followerId: ananya.id, followingId: rohan.id },
    { followerId: sneha.id, followingId: rohan.id },
    { followerId: rohan.id, followingId: meera.id },
    { followerId: aditya.id, followingId: meera.id },
    { followerId: rohan.id, followingId: ananya.id },
    { followerId: sneha.id, followingId: ananya.id },
    { followerId: meera.id, followingId: vikram.id },
    { followerId: rohan.id, followingId: vikram.id },
    { followerId: aditya.id, followingId: vikram.id },
  ]);

  // Stories (expire 7 days out so preview stays vibrant)
  const nextWeek = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  await db.insert(stories).values([
    {
      authorId: sneha.id,
      mediaUrl: IMG.kaas,
      mediaType: 'image',
      caption: 'Morning mist drifting right across the Kaas plateau trail. Best light between 6:30 and 7:45 AM.',
      location: 'Kaas Pathar, Satara',
      category: 'Photography',
      expiresAt: nextWeek,
    },
    {
      authorId: rohan.id,
      mediaUrl: IMG.harishchandragad,
      mediaType: 'image',
      caption: 'Cloud inversion completely filled Kokankada basin this Saturday.',
      location: 'Harishchandragad',
      category: 'Trekking',
      expiresAt: nextWeek,
    },
    {
      authorId: meera.id,
      mediaUrl: IMG.lonavala,
      mediaType: 'image',
      caption: 'Smooth pace up the wet switchbacks to Tiger Point. Hot chai awaited at the top.',
      location: 'Lonavala Ghats',
      category: 'Cycling',
      expiresAt: nextWeek,
    },
    {
      authorId: ananya.id,
      mediaUrl: IMG.mumbaiRun,
      mediaType: 'image',
      caption: '6 AM Marine Drive loop — sea breeze, easy conversation pace, 8 km done.',
      location: 'Marine Drive, Mumbai',
      category: 'Running',
      expiresAt: nextWeek,
    },
    {
      authorId: aditya.id,
      mediaUrl: IMG.konkanRide,
      mediaType: 'image',
      caption: 'Cliffside lookout south of Ganpatipule. Zero traffic on the coastal stretch.',
      location: 'Ratnagiri Coast',
      category: 'Riding',
      expiresAt: nextWeek,
    },
  ]);

  // Posts
  const insertedPosts = await db
    .insert(posts)
    .values([
      {
        authorId: rohan.id,
        caption: 'Reached Kokankada twenty minutes before sunrise via Pachnai. A solid sea of clouds sat right at cliff height for nearly an hour — easily one of the calmest Sahyadri mornings this season.',
        location: 'Harishchandragad, Ahmednagar',
        city: 'Pune',
        category: 'Trekking',
        hashtags: ['harishchandragad', 'kokankada', 'sahyadri', 'sunrise'],
        media: [
          { url: IMG.harishchandragad, type: 'image', alt: 'Trekkers overlooking sea of clouds from Kokankada cliff at sunrise' },
          { url: IMG.bhandardara, type: 'image', alt: 'Dusk base camp near Bhandardara reservoir' },
        ],
        postType: 'post',
      },
      {
        authorId: meera.id,
        caption: 'Four riders, 68 km through misty Lonavala switchbacks, and not a single honk on the lower climb. Starting early at 5:30 AM makes the Western Ghats feel completely yours.',
        location: 'Lonavala Ghats, Pune District',
        city: 'Lonavala',
        category: 'Cycling',
        hashtags: ['lonavala', 'ghatcycling', 'pune', 'endurance'],
        media: [
          { url: IMG.lonavala, type: 'image', alt: 'Small group of cyclists climbing misty emerald ghat road in Lonavala' },
        ],
        postType: 'activity_update',
      },
      {
        authorId: ananya.id,
        caption: 'Our Saturday dawn group welcomed two first-time 10K runners today. Conversation pace along Marine Drive, cool Arabian Sea breeze, and filter coffee right after.',
        location: 'Marine Drive, South Mumbai',
        city: 'Mumbai',
        category: 'Running',
        hashtags: ['mumbairun', 'marinedrive', 'dawnclub', 'community'],
        media: [
          { url: IMG.mumbaiRun, type: 'image', alt: 'Five runners jogging happily along Marine Drive at golden sunrise' },
        ],
        postType: 'post',
      },
      {
        authorId: aditya.id,
        caption: 'Pulled off at this old stone parapet outside Ratnagiri after three hours on coastal hairpins. Riding slow with three friends beats highway racing every single time.',
        location: 'Aare Ware Coastal Road, Ratnagiri',
        city: 'Ratnagiri',
        category: 'Riding',
        hashtags: ['konkan', 'ratnagiri', 'coastalride', 'maharashtra'],
        media: [
          { url: IMG.konkanRide, type: 'image', alt: 'Three adventure motorcycles overlooking a turquoise Konkan cove' },
        ],
        postType: 'post',
      },
      {
        authorId: vikram.id,
        caption: 'Quiet blue hour at Arthur Lake before the stars came out over Kalsubai ridge. We kept the camp to six people so the shoreline stayed peaceful and spotless.',
        location: 'Bhandardara Lake, Ahmednagar',
        city: 'Bhandardara',
        category: 'Camping',
        hashtags: ['bhandardara', 'stargazing', 'lakesidecamp', 'nashik'],
        media: [
          { url: IMG.bhandardara, type: 'image', alt: 'Two canvas tents with warm lantern glow beside reflective Bhandardara lake' },
        ],
        postType: 'post',
      },
    ])
    .returning();

  const [postHarish, postLonavala, postMumbai, postKonkan, postBhandardara] = insertedPosts;

  await db.insert(postLikes).values([
    { postId: postHarish.id, userId: meera.id },
    { postId: postHarish.id, userId: ananya.id },
    { postId: postHarish.id, userId: vikram.id },
    { postId: postHarish.id, userId: sneha.id },
    { postId: postLonavala.id, userId: rohan.id },
    { postId: postLonavala.id, userId: ananya.id },
    { postId: postLonavala.id, userId: sneha.id },
    { postId: postMumbai.id, userId: rohan.id },
    { postId: postMumbai.id, userId: meera.id },
    { postId: postKonkan.id, userId: rohan.id },
    { postId: postKonkan.id, userId: vikram.id },
    { postId: postBhandardara.id, userId: sneha.id },
    { postId: postBhandardara.id, userId: meera.id },
  ]);

  await db.insert(postComments).values([
    { postId: postHarish.id, authorId: meera.id, content: 'That cloud line looks unreal. Which route did you take up?' },
    { postId: postHarish.id, authorId: rohan.id, content: 'Pachnai side — took us about 2 hours 40 minutes at an easy pace.' },
    { postId: postLonavala.id, authorId: ananya.id, content: 'Need to bring my road bike down from Mumbai for the next one!' },
    { postId: postMumbai.id, authorId: sneha.id, content: 'Love how welcoming the morning group looks. Joining next Saturday.' },
    { postId: postKonkan.id, authorId: vikram.id, content: 'Aare Ware never gets old in golden light.' },
  ]);

  // Small-group activity plans (core differentiating feature!)
  const insertedPlans = await db
    .insert(activityPlans)
    .values([
      {
        creatorId: rohan.id,
        title: 'Harishchandragad Sunrise Trek',
        destination: 'Harishchandragad (Kokankada)',
        region: 'Bhandardara',
        category: 'Trekking',
        planDate: '2026-12-26',
        planTime: '06:00 AM',
        groupSize: 5,
        difficulty: 'Moderate',
        distanceKm: 165,
        womenOnly: false,
        womenFriendly: true,
        description: 'Early ascent via Pachnai to catch golden light over Kokankada cliff. Carpooling split from Shivajinagar public hub. Carry 2L water, headlamp, and trail snacks.',
        meetingPoint: 'Shivajinagar Metro Plaza, Pune (public pickup)',
        imageUrl: IMG.harishchandragad,
      },
      {
        creatorId: meera.id,
        title: 'Women-Only Lonavala Ghat Climb',
        destination: 'Tiger Point & Bhushi Loop',
        region: 'Lonavala',
        category: 'Cycling',
        planDate: '2026-12-27',
        planTime: '05:45 AM',
        groupSize: 6,
        difficulty: 'Moderate',
        distanceKm: 64,
        womenOnly: true,
        womenFriendly: true,
        description: 'Supportive women-led cycling climb up the old highway with a sweep rider and breakfast halt at Lonavala town center. Helmets and rear blinkers required.',
        meetingPoint: 'Chandani Chowk Bus Bay, Pune',
        imageUrl: IMG.lonavala,
      },
      {
        creatorId: ananya.id,
        title: 'Marine Drive Easy 8K Dawn Run',
        destination: 'Marine Drive to Girgaon Chowpatty',
        region: 'Mumbai',
        category: 'Running',
        planDate: '2026-12-26',
        planTime: '06:15 AM',
        groupSize: 8,
        difficulty: 'Easy',
        distanceKm: 8,
        womenOnly: false,
        womenFriendly: true,
        description: 'Beginner-friendly conversational run along the promenade at 6:30–7:00 min/km pace, followed by optional stretching and South Indian filter coffee.',
        meetingPoint: 'NCPA Promenade Gate, Nariman Point',
        imageUrl: IMG.mumbaiRun,
      },
      {
        creatorId: aditya.id,
        title: 'Ratnagiri Coastal Lighthouse Ride',
        destination: 'Aare Ware & Jaigad Fort',
        region: 'Ratnagiri',
        category: 'Riding',
        planDate: '2027-01-03',
        planTime: '07:00 AM',
        groupSize: 6,
        difficulty: 'Easy',
        distanceKm: 110,
        womenOnly: false,
        womenFriendly: true,
        description: 'Relaxed convoy speed (65–75 km/h max) along Konkan coastal cliffs with photo stops at fishing jetties and fresh modak lunch.',
        meetingPoint: 'Ratnagiri Railway Station Circle',
        imageUrl: IMG.konkanRide,
      },
      {
        creatorId: vikram.id,
        title: 'Bhandardara Quiet Lake Camp',
        destination: 'Arthur Lake North Shore',
        region: 'Bhandardara',
        category: 'Camping',
        planDate: '2027-01-09',
        planTime: '04:00 PM',
        groupSize: 6,
        difficulty: 'Easy',
        distanceKm: 75,
        womenOnly: false,
        womenFriendly: true,
        description: 'Minimalist overnight camp with no loud speakers, home-cooked village dinner, and Milky Way stargazing session led by an amateur astronomer.',
        meetingPoint: 'Ghoti Toll Plaza Tea Point, NH160',
        imageUrl: IMG.bhandardara,
      },
      {
        creatorId: sneha.id,
        title: 'Kaas Ridge Photo Walk',
        destination: 'Kaas Plateau & Thoseghar View',
        region: 'Satara',
        category: 'Photography',
        planDate: '2027-01-10',
        planTime: '06:30 AM',
        groupSize: 5,
        difficulty: 'Easy',
        distanceKm: 28,
        womenOnly: true,
        womenFriendly: true,
        description: 'Slow-paced morning landscape and macro photography walk along designated stone trails. Phone cameras and mirrorless bodies equally welcome.',
        meetingPoint: 'Satara Powai Naka Bus Stand',
        imageUrl: IMG.kaas,
      },
    ])
    .returning();

  const [planHarish, planLonavala, planMumbai] = insertedPlans;

  // Accepted join requests so available spots accurately reflect realistic counts
  await db.insert(planJoinRequests).values([
    { planId: planHarish.id, userId: vikram.id, note: 'Bringing my extra headlamp and stove.', status: 'accepted' },
    { planId: planLonavala.id, userId: sneha.id, note: 'Comfortable with steady climbs.', status: 'accepted' },
    { planId: planLonavala.id, userId: ananya.id, note: 'Coming in from Mumbai Friday evening!', status: 'accepted' },
    { planId: planMumbai.id, userId: meera.id, note: 'Easy pace sounds ideal before the Sunday ride.', status: 'accepted' },
    { planId: planMumbai.id, userId: rohan.id, note: 'In town this weekend, would love to join.', status: 'accepted' },
  ]);

  // Private plan group chats automatically linked to plans
  const [harishConv] = await db
    .insert(conversations)
    .values({
      type: 'plan_group',
      title: 'Harishchandragad Sunrise Trek',
      planId: planHarish.id,
    })
    .returning();

  await db.insert(conversationMembers).values([
    { conversationId: harishConv.id, userId: rohan.id, role: 'owner', requestStatus: 'accepted' },
    { conversationId: harishConv.id, userId: vikram.id, role: 'member', requestStatus: 'accepted' },
  ]);

  await db.insert(messages).values([
    {
      conversationId: harishConv.id,
      senderId: rohan.id,
      content: 'Welcome everyone! Let us confirm Shivajinagar Metro Plaza pickup at 03:30 AM so we hit Pachnai base right by sunrise.',
    },
    {
      conversationId: harishConv.id,
      senderId: vikram.id,
      content: 'Sounds good. Weather forecast looks crystal clear with light breeze around Kokankada. I will bring extra ORS and trail mix.',
    },
  ]);

  // Events published by verified organisers
  const insertedEvents = await db
    .insert(events)
    .values([
      {
        organiserId: rohan.id,
        title: 'Sahyadri Winter Ridge & Navigation Workshop',
        destination: 'Rajmachi Fort, Lonavala',
        city: 'Pune',
        category: 'Trekking',
        eventDate: '2027-01-16',
        eventTime: '06:00 AM',
        totalSlots: 24,
        feeInr: 1250,
        description: 'Full-day guided hike covering contour map reading, safe monsoon & winter footing, Leave No Trace ethics, and emergency radio protocols. Includes village breakfast and lunch.',
        posterUrl: IMG.harishchandragad,
        status: 'active',
      },
      {
        organiserId: meera.id,
        title: 'Deccan Dawn Century Ride — Pune to Panshet',
        destination: 'Panshet Dam & Varasgaon',
        city: 'Pune',
        category: 'Cycling',
        eventDate: '2027-01-24',
        eventTime: '05:30 AM',
        totalSlots: 30,
        feeInr: 650,
        description: 'Supported 100 km endurance ride with lead car, mechanical backup, two hydration stations, and scenic lakeside finisher breakfast.',
        posterUrl: IMG.lonavala,
        status: 'active',
      },
      {
        organiserId: vikram.id,
        title: 'Bhandardara Dark Sky & Lakeside Retreat',
        destination: 'Arthur Lake, Bhandardara',
        city: 'Nashik',
        category: 'Camping',
        eventDate: '2027-02-06',
        eventTime: '03:30 PM',
        totalSlots: 18,
        feeInr: 1890,
        description: 'Guided astronomy night with dual telescopes, clean canvas tents, locally prepared Konkani-Marathi dinner, and sunrise boat ride.',
        posterUrl: IMG.bhandardara,
        status: 'active',
      },
      {
        organiserId: ananya.id,
        title: 'Mumbai Coastal Charity 10K Social Run',
        destination: 'Worli Sea Face to Nariman Point',
        city: 'Mumbai',
        category: 'Running',
        eventDate: '2027-01-31',
        eventTime: '06:00 AM',
        totalSlots: 50,
        feeInr: 0,
        description: 'Community-led timed 5K and 10K morning run supporting urban tree planting across Mumbai suburbs. Open to all paces.',
        posterUrl: IMG.mumbaiRun,
        status: 'active',
      },
    ])
    .returning();

  await db.insert(eventRegistrations).values([
    { eventId: insertedEvents[0].id, userId: meera.id },
    { eventId: insertedEvents[0].id, userId: sneha.id },
    { eventId: insertedEvents[1].id, userId: rohan.id },
    { eventId: insertedEvents[2].id, userId: aditya.id },
    { eventId: insertedEvents[3].id, userId: meera.id },
  ]);

  // Keep seed notification clean if referenced
  await db.insert(notifications).values([
    {
      userId: rohan.id,
      actorId: vikram.id,
      type: 'plan_request',
      title: 'Confirmed for Harishchandragad',
      body: 'Vikram Shinde joined Harishchandragad Sunrise Trek.',
      entityType: 'plan',
      entityId: planHarish.id,
      isRead: false,
    },
  ]);

  // Keep Drizzle eq import referenced cleanly
  void eq;

  console.log('Vaat seed completed.');
}
