# Security Specification & Dirty Dozen Threat Tests

## 1. Data Invariants
1. A `/users/{userId}` document must belong strictly to the authenticated user (`request.auth.uid == userId`), with `email_verified == true` and atomic paired creation of `/users/{userId}/private/info`.
2. PII (`email`) is strictly isolated in `/users/{userId}/private/info` and never stored in `/users/{userId}` or accessible to other users.
3. Every subcollection document under `/users/{userId}/games`, `/users/{userId}/customBots`, and `/users/{userId}/customLines` is gated by Master Gate verification (`exists(/databases/.../users/{userId})` and `get(...).data.uid == request.auth.uid`) and bound to `incoming().uid == request.auth.uid`.
4. All string fields enforce explicit `.size()` boundaries matching `firebase-blueprint.json`, all IDs satisfy `^[a-zA-Z0-9_\-]+$`, all arrays enforce `.size()` bounds, and all timestamps enforce `== request.time`.
5. Updates are partitioned into explicit action branches using `affectedKeys().hasOnly(...)` with immutable `uid` and `createdAt`.
6. `/leaderboards/{userId}` strictly forbids PII fields (`email`), allows signed-in reads, and permits creates/updates only by `isOwner(userId)` with `updatedAt == request.time`.

## 2. The Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write attempt to `/users/user123`.
2. Unverified email account (`email_verified: false`) attempting `/users/user123` create.
3. Cross-user `get` or `list` attempt on `/users/victimUid` or `/users/victimUid/private/info`.
4. Shadow field injection (`{ isAdmin: true, role: 'super' }` or `email`) on `/users/{uid}` or `/leaderboards/{uid}` create/update.
5. Identity spoofing (`uid: 'victimUid'`) inside incoming payload while path is `/users/attackerUid`.
6. Backdated/forged client `createdAt` or `updatedAt` timestamp not equal to `request.time`.
7. Poisoned oversized `username` (`> 24` chars) or invalid characters (`"bad user!"`).
8. Poisoned 1MB `pgn` string (`> 12000` chars) on `/users/{uid}/games/{gameId}`.
9. Poisoned ID path parameter (`gameId` length > 128 or containing `$`).
10. Unbounded array (> 60 elements) in `completedLessons`, (> 80) in `unlockedAchievements`, or (> 10) in `trashTalk`.
11. Modifying immutable `uid` or `createdAt` during an update on `/users/{uid}`.
12. Creating `/users/{uid}` alone without atomic paired `/users/{uid}/private/info` write (`existsAfter` check).
