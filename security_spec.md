# Campus Event Management System — Security Specification

## 1. Data Invariants
1. **Trusted Faculty Role Provisioning**: Only verified users whose lowercase token email (`request.auth.token.email.lower()`) exists in `/faculty_allowlist/{email}` with `active == true` may register with `role: 'faculty'`. Ordinary clients cannot list or write `/faculty_allowlist`; self-registration defaults to `role: 'student'`.
2. **Strict Role & Identity Immutability**: After `/users/{userId}` creation, `uid`, `email`, `role`, and `createdAt` are immutable. On creation, `email` must equal `request.auth.token.email` and `request.auth.token.email_verified == true` is required.
3. **PII Isolation**: User profile documents contain personal fields (`email`, `phone`, `campusId`). Only the owning user can `get` `/users/{userId}`. Collection-wide `list` on `/users` is denied.
4. **Faculty Ownership on Events & Announcements**: Only verified users with `users/{uid}.role == 'faculty'` can create events or announcements. Only the `createdBy` / `authorId` faculty coordinator can edit or delete their own event or announcement.
5. **Safe Deletion Boundaries**:
   - Direct client deletion of `/registrations/{registrationId}` is denied (`allow delete: if false`) so `registeredCount` cannot be desynchronized. Students cancel via `update` (`status: 'confirmed' -> 'cancelled'`) paired atomically with `registeredCount - 1`.
   - Client deletion of `/events/{eventId}` is permitted only by the owning faculty coordinator when `existing().registeredCount == 0`. Events with registrations must be closed (`status: 'closed'`) via client update or purged via a trusted backend cleanup operation.
6. **Registration Snapshot Integrity & Duplicate Prevention**:
   - Registration IDs must equal `{eventId}_{studentId}`.
   - On creation, `studentName`, `studentEmail`, `studentCampusId`, `studentDepartment`, and `studentYear` must match the authenticated student's `/users/{uid}` document.
   - `facultyId`, `eventTitle`, `eventDate`, `eventTime`, `eventVenue`, and `eventCategory` must match the target `/events/{eventId}` document.
   - Event creation initializes `registeredCount == 0`. Every registration creation, cancellation, or re-confirmation must atomically synchronize `events/{eventId}.registeredCount` within `[0, capacity]` using `getAfter(...)`.
7. **Scoped Queries & Announcement Access**:
   - Every `allow list` rule evaluates `resource.data` against `request.auth.uid` or explicit publication scope (`status in ['published', 'closed']`, `audience == 'campus'`).
   - Announcement `get` and `list` are both restricted to authenticated users (`request.auth != null`) and documents with `audience == 'campus'`.
8. **Temporal Integrity**: `createdAt`, `registeredAt`, and `updatedAt` must match `request.time`.

## 2. Attack Payloads Blocked by Rules

### Original 12 Payloads ("Dirty Dozen")
1. **Role Escalation Update**: Student updates `/users/{uid}` with `role: 'faculty'` -> MUST fail (`incoming().role == existing().role` and `affectedKeys()` exclusion).
2. **Shadow Field Injection**: User creates `/users/{uid}` with extra field `isAdmin: true` -> MUST fail (`hasOnly` check).
3. **PII Cross-User Read**: User A attempts `get(/users/{userB})` or `list(/users)` -> MUST fail (`request.auth.uid == userId`, `list: if false`).
4. **Student Event Creation**: Student attempts to create `/events/{eventId}` -> MUST fail (`isFaculty()`).
5. **Cross-Faculty Event Hijack**: Faculty B attempts to update or delete Faculty A's event -> MUST fail (`existing().createdBy == request.auth.uid`).
6. **Seat Count Spoofing**: Student updates `/events/{eventId}` directly with `registeredCount: 0` without a corresponding registration `getAfter` state -> MUST fail.
7. **Duplicate / Arbitrary Registration ID**: Student creates `/registrations/custom_random_id` instead of `{eventId}_{uid}` -> MUST fail (`registrationId == incoming().eventId + '_' + request.auth.uid`).
8. **Registering for Draft/Closed Event**: Student creates registration pointing to an event with `status: 'draft'` or `status: 'closed'` -> MUST fail (`event.status == 'published'`).
9. **Over-Capacity Registration**: Student registers when `registeredCount == capacity` -> MUST fail (`registeredCount < capacity` and `incoming().registeredCount <= existing().capacity`).
10. **Forged Faculty Attribution on Registration**: Student registers for Event E with `facultyId` set to an arbitrary UID instead of Event E's `createdBy` -> MUST fail (`matchesEventSnapshot`).
11. **Oversized Resource Poisoning**: Creating an event or announcement with a 5,000-character `title` or `1.5KB` document ID -> MUST fail (`isValidId` + `.size()` limits).
12. **Unverified / Forged Timestamp Write**: Sending client-fabricated `createdAt` or unverified email token -> MUST fail (`request.auth.token.email_verified == true`, `createdAt == request.time`).

### Additional Hardened Payloads (13–21)
13. **Self-Assigned Faculty Registration**: Verified user NOT on `/faculty_allowlist` attempts to create `/users/{uid}` with `role: 'faculty'` -> MUST fail (`isAllowlistedFaculty()`).
14. **Inactive Allowlist Faculty Registration**: User whose `/faculty_allowlist/{email}` has `active: false` attempts `role: 'faculty'` -> MUST fail (`active == true`).
15. **Client Allowlist Tampering**: Ordinary user attempts `create`, `update`, `delete`, or `list` on `/faculty_allowlist` -> MUST fail.
16. **Profile Email Spoofing**: User creates `/users/{uid}` with `email` different from `request.auth.token.email` -> MUST fail (`incoming().email == request.auth.token.email`).
17. **Forged Student Identity on Registration**: Student submits registration with modified `studentName`, `studentCampusId`, `studentDepartment`, `studentYear`, or `studentEmail` -> MUST fail (`matchesStudentProfile`).
18. **Forged Event Snapshot on Registration**: Student submits registration with modified `eventTitle`, `eventDate`, `eventTime`, `eventVenue`, or `eventCategory` -> MUST fail (`matchesEventSnapshot`).
19. **Direct Registration Deletion**: Faculty coordinator or student attempts to `delete` `/registrations/{registrationId}` directly -> MUST fail (`allow delete: if false`).
20. **Deleting Event with Active Registrations**: Faculty coordinator attempts to `delete` `/events/{eventId}` when `registeredCount > 0` -> MUST fail (`existing().registeredCount == 0`).
21. **Non-Campus Announcement Read**: Authenticated user attempts `get` on an `/announcements/{id}` document where `audience != 'campus'` -> MUST fail (`existing().audience == 'campus'`).

## 3. Limitations That Cannot Be Enforced Safely with Firestore Rules Alone
1. **Checking Cancelled Registration Docs Before Event Deletion**: Firestore Rules cannot execute collection queries (`where('eventId', '==', eventId)`) to verify whether cancelled registration documents remain when `registeredCount == 0`. Full cascade cleanup or historical-record checks require a trusted backend (Firebase Admin SDK / Cloud Function).
2. **Cascade Registration Deletion / Purges**: Removing registration documents alongside an event or purging stale registrations safely requires an atomic Admin SDK backend transaction rather than client SDK access.
3. **Provisioning `/faculty_allowlist` Entries**: Because ordinary clients are blocked from writing `/faculty_allowlist`, adding or revoking faculty coordinators must be done via the Firebase Console or a trusted Admin SDK service (note: Starter Tier Google-hosted projects do not grant AI Studio server code IAM access unless upgraded to a user-owned project).
4. **Timezone-Exact Registration Deadlines**: `registrationDeadline` is stored as a `YYYY-MM-DD` string; enforcing exact local-midnight cutoffs across campus timezones cannot be reliably performed against UTC `request.time` in Firestore Rules without storing a `Timestamp` deadline or enforcing deadlines on a trusted backend.
5. **Propagating Profile or Event Edits to Existing Registration Snapshots**: If a faculty coordinator edits an event's title/venue or a student edits their profile after registration, Firestore Rules do not automatically fan out updates to existing `/registrations` documents; backend triggers or Admin SDK batch updates are required for automatic propagation.
