# Reading Room Security Specification

## Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`tasks`, `sessions`, `history`) is strictly private to the authenticated owner (`request.auth.uid == userId && resource.data.ownerId == request.auth.uid`).
2. All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. `ownerId` and `createdAt` are immutable after document creation.
4. Timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
5. All string fields enforce explicit `.size()` bounds; all document IDs match `^[a-zA-Z0-9_\-]+$` with length <= 128 on single-doc operations.
6. No extra shadow fields are allowed on create (`hasOnly`) or update (`affectedKeys().hasOnly(...)`).
7. Points values in `history` must match category rules: `professional == 15`, `personal == 10`.
8. Focus session durations must be integers between `1` and `240` minutes.

## Dirty Dozen Adversarial Payloads
1. **Unauthenticated read**: `GET /users/alice/tasks/t1` with `auth: null` -> DENIED.
2. **Cross-user read**: `GET /users/alice/tasks/t1` with `auth.uid: 'bob'` -> DENIED.
3. **Owner spoofing on create**: `CREATE /users/alice/tasks/t2` with `ownerId: 'bob'` -> DENIED.
4. **Unverified email write**: `CREATE /users/alice/tasks/t3` with `email_verified: false` -> DENIED.
5. **Shadow ghost field on create**: `CREATE /users/alice/tasks/t4` with extra `isAdmin: true` -> DENIED.
6. **Shadow ghost field on update**: `UPDATE /users/alice/tasks/t1` adding `bonus: 999` -> DENIED.
7. **ID poisoning**: `CREATE /users/alice/tasks/invalid$id!@` -> DENIED.
8. **String length exhaustion**: `CREATE /users/alice/tasks/t5` with 500-char `text` -> DENIED.
9. **Point forgery**: `CREATE /users/alice/history/h1` with `category: 'personal', points: 500` -> DENIED.
10. **Client timestamp forgery**: `CREATE /users/alice/sessions/s1` with arbitrary past `createdAt` -> DENIED.
11. **Duration out-of-bounds**: `CREATE /users/alice/sessions/s2` with `minutes: 9999` -> DENIED.
12. **Immutable owner overwrite**: `UPDATE /users/alice/tasks/t1` changing `ownerId` -> DENIED.
