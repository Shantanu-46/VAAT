import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAvailableSpots,
  canRequestToJoin,
  extractHashtags,
  filterActivityPlans,
  formatInrFee,
  formatRelativeTime,
  getInitials,
  isSafeMediaUrl,
  mergeUniqueMessages,
} from './activityRules';

test('calculateAvailableSpots clamps at zero and handles valid counts', () => {
  assert.equal(calculateAvailableSpots(5, 2), 3);
  assert.equal(calculateAvailableSpots(5, 5), 0);
  assert.equal(calculateAvailableSpots(5, 8), 0);
  assert.equal(calculateAvailableSpots(0, 0), 1);
});

test('canRequestToJoin enforces creator, full, duplicate, and women-only rules', () => {
  assert.deepEqual(
    canRequestToJoin({
      isCreator: true,
      availableSpots: 3,
      existingStatus: 'none',
      womenOnly: false,
    }),
    { allowed: false, reason: 'You are leading this plan.' },
  );

  assert.equal(
    canRequestToJoin({
      isCreator: false,
      availableSpots: 0,
      existingStatus: 'none',
      womenOnly: false,
    }).allowed,
    false,
  );

  assert.equal(
    canRequestToJoin({
      isCreator: false,
      availableSpots: 2,
      existingStatus: 'pending',
      womenOnly: false,
    }).allowed,
    false,
  );

  assert.equal(
    canRequestToJoin({
      isCreator: false,
      availableSpots: 2,
      existingStatus: 'none',
      womenOnly: true,
      userGender: 'male',
    }).allowed,
    false,
  );

  assert.equal(
    canRequestToJoin({
      isCreator: false,
      availableSpots: 2,
      existingStatus: 'none',
      womenOnly: true,
      userGender: 'female',
    }).allowed,
    true,
  );
});

test('filterActivityPlans matches query, category, region, distance, and women-only flags', () => {
  const sample = [
    {
      title: 'Harishchandragad Sunrise',
      destination: 'Kokankada',
      region: 'Ahmednagar',
      category: 'Trekking',
      difficulty: 'Moderate',
      distanceKm: 40,
      womenOnly: false,
      womenFriendly: true,
      description: 'Early morning ridge hike via Pachnai.',
    },
    {
      title: 'Lonavala Women Cycling Loop',
      destination: 'Tiger Point',
      region: 'Lonavala',
      category: 'Cycling',
      difficulty: 'Easy',
      distanceKm: 18,
      womenOnly: true,
      womenFriendly: true,
      description: 'Scenic recovery spin through misty ghats.',
    },
  ];

  assert.equal(filterActivityPlans(sample, { category: 'Trekking' }).length, 1);
  assert.equal(filterActivityPlans(sample, { maxDistanceKm: 20 }).length, 1);
  assert.equal(filterActivityPlans(sample, { womenOnlyOnly: true }).length, 1);
  assert.equal(filterActivityPlans(sample, { query: 'pachnai' })[0]?.title, 'Harishchandragad Sunrise');
});

test('extractHashtags normalizes, deduplicates, and rejects invalid tokens', () => {
  assert.deepEqual(extractHashtags('#Sahyadri, sahyadri  #konkan_coast x bad!tag'), [
    'sahyadri',
    'konkan_coast',
  ]);
});

test('isSafeMediaUrl permits app asset and upload paths and rejects javascript/data URLs', () => {
  assert.equal(isSafeMediaUrl('/src/assets/images/test.jpg'), true);
  assert.equal(isSafeMediaUrl('/api/uploads/12'), true);
  assert.equal(isSafeMediaUrl('/api/uploads/../secret'), false);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('data:text/html,<script>'), false);
  assert.equal(isSafeMediaUrl('https://example.com/photo.jpg'), true);
});

test('mergeUniqueMessages deduplicates and sorts chronologically by id', () => {
  const merged = mergeUniqueMessages(
    [
      { id: 2, content: 'second' },
      { id: 1, content: 'first' },
    ],
    [
      { id: 2, content: 'second' },
      { id: 3, content: 'third' },
    ],
  );
  assert.deepEqual(
    merged.map((m) => m.id),
    [1, 2, 3],
  );
});

test('formatRelativeTime, formatInrFee, and getInitials produce clean UI labels', () => {
  const base = Date.UTC(2026, 11, 22, 10, 0, 0);
  assert.equal(formatRelativeTime(new Date(base - 25_000), base), 'just now');
  assert.equal(formatRelativeTime(new Date(base - 18 * 60_000), base), '18m');
  assert.equal(formatRelativeTime(new Date(base - 3 * 3600_000), base), '3h');
  assert.equal(formatInrFee(0), 'Free');
  assert.equal(formatInrFee(1250), '₹1,250');
  assert.equal(getInitials('Aarav Deshmukh'), 'AD');
  assert.equal(getInitials('Meera'), 'ME');
});
