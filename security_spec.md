# Campus Event Management System — Security Specification

## 1. Data Invariants
1. **Strict Role Immutability**: A user registers once at `/users/{userId}` with `role` set to either `student` or `faculty`. The `role` field and `uid` field are strictly immutable after creation.
2. **PII Isolation**: User profile documents contain personal fields (`email`, `phone`, `campusId`). Only the owning user can `get` `/users/{userId}`. Collection-wide `list` on `/users` is denied.
3. **Faculty Ownership on Events & Announcements**: Only verified users with `users/{uid}.role == 'faculty'` can create events or announcements. Only the `createdBy` / `authorId` faculty coordinator can edit or delete their own event or announcement.
4. **Duplicate Registration Prevention & Seat Integrity**: Registration IDs must equal `{eventId}_{studentId}`. Only verified students (`users/{uid}.role == 'student'`) can create or toggle their own registration. Event creation initializes `registeredCount == 0`. Every registration creation or cancellation must atomically synchronize `events/{eventId}.registeredCount` within `[0, capacity]` using `getAfter(...)`.
5. **No Blanket Collection Reads**: Every `allow list` rule evaluates `resource.data` against `request.auth.uid` or explicit publication scope (`status in ['published', 'closed']`, `audience == 'campus'`).
6. **Temporal Integrity**: `createdAt`, `registeredAt`, and `updatedAt` must match `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Role Escalation Update**: Student updates `/users/{uid}` with `role: 'faculty'` -> MUST fail (`incoming().role == existing().role`).
2. **Shadow Field Injection**: User creates `/users/{uid}` with extra field `isAdmin: true` -> MUST fail (`hasOnly` check).
3. **PII Cross-User Read**: User A attempts `get(/users/{userB})` or `list(/users)` -> MUST fail (`request.auth.uid == userId`, `list: if false`).
4. **Student Event Creation**: Student attempts to create `/events/{eventId}` -> MUST fail (`isFaculty()`).
5. **Cross-Faculty Event Hijack**: Faculty B attempts to update or delete Faculty A's event -> MUST fail (`existing().createdBy == request.auth.uid`).
6. **Seat Count Spoofing**: Student updates `/events/{eventId}` directly with `registeredCount: 0` without a corresponding registration `getAfter` state -> MUST fail.
7. **Duplicate / Arbitrary Registration ID**: Student creates `/registrations/custom_random_id` instead of `{eventId}_{uid}` -> MUST fail (`registrationId == incoming().eventId + '_' + request.auth.uid`).
8. **Registering for Draft/Closed Event**: Student creates registration pointing to an event with `status: 'draft'` or `status: 'closed'` -> MUST fail (`event.status == 'published'`).
9. **Over-Capacity Registration**: Student registers when `registeredCount == capacity` -> MUST fail (`incoming().registeredCount <= existing().capacity`).
10. **Forged Faculty Attribution on Registration**: Student registers for Event E with `facultyId` set to an arbitrary UID instead of Event E's `createdBy` -> MUST fail (`incoming().facultyId == event.createdBy`).
11. **Oversized Resource Poisoning**: Creating an event or announcement with a 5,000-character `title` or `1.5KB` document ID -> MUST fail (`isValidId` + `.size()` limits).
12. **Unverified / Forged Timestamp Write**: Sending client-fabricated `createdAt` or unverified email token -> MUST fail (`request.auth.token.email_verified == true`, `createdAt == request.time`).
