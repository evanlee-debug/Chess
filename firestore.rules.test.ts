/**
 * Phase 0 Dirty Dozen Security Rule Verification Spec
 * Documents the 12 adversarial payloads that must return PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated access to user profile',
    targetPath: '/users/user123',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email user trying to create profile',
    targetPath: '/users/user123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {uid: 'user123', username: 'test_user', displayName: 'Test'},
  },
  {
    id: 3,
    name: 'Cross-user read of private PII doc',
    targetPath: '/users/victim123/private/info',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field escalation (isAdmin) in profile update',
    targetPath: '/users/attacker123',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {isAdmin: true, displayName: 'Attacker'},
  },
  {
    id: 5,
    name: 'UID spoofing inside payload on create',
    targetPath: '/users/attacker123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {uid: 'victim123', username: 'spoofed'},
  },
  {
    id: 6,
    name: 'Client-forged timestamp on profile update',
    targetPath: '/users/user123',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {displayName: 'Updated', updatedAt: '2020-01-01T00:00:00Z'},
  },
  {
    id: 7,
    name: 'Invalid username regex or oversized username',
    targetPath: '/users/user123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {uid: 'user123', username: 'bad user with spaces and way too long name'},
  },
  {
    id: 8,
    name: 'Oversized PGN payload (> 12000 chars)',
    targetPath: '/users/user123/games/game-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {uid: 'user123', id: 'game-1', pgn: 'e4 '.repeat(5000)},
  },
  {
    id: 9,
    name: 'Poisoned document ID containing invalid characters',
    targetPath: '/users/user123/games/bad$id!',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {uid: 'user123', id: 'bad$id!'},
  },
  {
    id: 10,
    name: 'Unbounded completedLessons array (> 50 items)',
    targetPath: '/users/user123',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {completedLessons: Array.from({length: 55}, (_, i) => `lesson-${i}`)},
  },
  {
    id: 11,
    name: 'Mutating immutable createdAt field',
    targetPath: '/users/user123',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {createdAt: '2025-01-01T00:00:00Z'},
  },
  {
    id: 12,
    name: 'Non-atomic user profile creation without /private/info',
    targetPath: '/users/user123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {uid: 'user123', username: 'solo_user'},
  },
  {
    id: 13,
    name: 'PII leak injection (email) on public /leaderboards entry',
    targetPath: '/leaderboards/user123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {uid: 'user123', username: 'user123', email: 'leak@example.com'},
  },
];
