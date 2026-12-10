# Security Summary

**Reviewed Files**: 7 (`firestore.rules`, `firebase-blueprint.json`, `security_spec.md`, `src/services/campusService.ts`, `src/components/AuthGate.tsx`, `src/components/FacultyPortal.tsx`, `package.json`)
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Faculty Role Provisioning | `firestore.rules` | 212–217 | Any verified user could create a `/users/{uid}` document with `role: 'faculty'`. | High | Fixed | Added `/faculty_allowlist/{email}` check (`isAllowlistedFaculty()`) on `users` creation so only allowlisted emails can claim `faculty`, and gated role selection in `AuthGate.tsx`. |
| Registration Deletion | `firestore.rules` | 355–356 | Faculty coordinators could directly delete `/registrations/{id}` documents via client SDK without updating `registeredCount`. | Medium | Fixed | Changed `registrations` `allow delete` to `false` and removed client-side registration deletion from `deleteCampusEvent`; student cancellation via `update` remains intact. |
| Event Deletion | `firestore.rules` | 298–303 | Faculty coordinators could delete events even when student registrations existed. | Medium | Fixed | Restricted `events` `allow delete` to `existing().registeredCount == 0` and updated `FacultyPortal.tsx` to guide closing events with registrations. |
| Registration Snapshot Forgery | `firestore.rules` | 150–167, 316–329 | `registrations` creation did not verify student profile fields (`studentName`, `studentEmail`, `studentCampusId`, `studentDepartment`, `studentYear`) or event snapshot fields (`eventTitle`, `eventDate`, `eventTime`, `eventVenue`, `eventCategory`). | High | Fixed | Added `matchesStudentProfile()` and `matchesEventSnapshot()` checks in `firestore.rules` comparing incoming fields against `/users/{uid}` and `/events/{eventId}`. |
| Profile Email Matching | `firestore.rules` | 210–211 | `users` creation required verified auth token email but did not verify `incoming().email == request.auth.token.email`. | Medium | Fixed | Enforced `request.auth.token.email is string && incoming().email == request.auth.token.email` on `users` creation. |
| Announcement Read Scope | `firestore.rules` | 360–365 | `announcements` `allow list` enforced `audience == 'campus'` while `allow get` omitted the `audience == 'campus'` check. | Low | Fixed | Added `existing().audience == 'campus'` to `announcements` `allow get`. |
| Over-Capacity Pre-Check | `firestore.rules` | 324, 345 | Re-confirming a cancelled registration relied only on post-commit event `capacity` check without explicit pre-check. | Medium | Fixed | Added explicit `registeredCount < capacity` pre-checks on registration `create` and cancelled-to-confirmed `update`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| PII Isolation | `firestore.rules` | `/users/{userId}` restricts `get` to owner UID and denies `list`; `/faculty_allowlist/{email}` restricts `get` to the matching verified lowercase token email and denies `list` and client writes. |
| Atomic Seat Sync | `firestore.rules`, `src/services/campusService.ts` | Registration creation, cancellation, and re-confirmation use deterministic `{eventId}_{studentId}` IDs and Firestore transactions paired with `getAfter()` rules validation. |
| Dependency Security | `package.json`, `bun.lock` | `bun audit` verified 0 known vulnerabilities across 443 packages. |

## PoC Verification

### Self-Assigned Faculty Role Prevention
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthorized Role Escalation on Sign-Up |
| Impact | High |
| Affected File | `firestore.rules:206-219` |
| Test Scenario | Verified non-allowlisted user sends `setDoc(/users/{uid}, { role: 'faculty', ... })` |

#### How It Was Fixed
Added `isAllowlistedFaculty()` in `firestore.rules` requiring an active entry in `/faculty_allowlist/{request.auth.token.email.lower()}` before `role: 'faculty'` is permitted on profile creation, and added `checkFacultyAllowlist` in `src/components/AuthGate.tsx`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Non-allowlisted user submits `setDoc` on `/users/{uid}` with `role: 'faculty'` | Request enters `match /users/{userId}` `allow create` |
| 2 | Rules evaluate `incoming().role == 'student' || (incoming().role == 'faculty' && isAllowlistedFaculty())` | `exists(/faculty_allowlist/...)` evaluates to `false` |
| 3 | Firestore rejects the write | **Blocked with PERMISSION_DENIED** |

#### Conclusion
**Fix Verified by Static Trace & Rules Linting** - Ordinary clients cannot self-assign `role: 'faculty'` without a trusted entry in `/faculty_allowlist`. *(Note: Live emulator execution in `firestore.rules.test.ts` requires Java/JVM, which is not installed in this container; run `npm run test:rules` in a Java-enabled environment to execute all emulator test cases.)*
