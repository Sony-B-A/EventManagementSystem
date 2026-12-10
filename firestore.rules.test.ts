import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'campus-events-security-test';

let testEnv: RulesTestEnvironment;

const STUDENT_UID = 'student_101';
const STUDENT_EMAIL = 'aarav.student@college.edu';
const STUDENT_2_UID = 'student_102';
const STUDENT_2_EMAIL = 'priya.student@college.edu';

const FACULTY_UID = 'faculty_201';
const FACULTY_EMAIL = 'dr.mehta@college.edu';
const FACULTY_2_UID = 'faculty_202';
const FACULTY_2_EMAIL = 'prof.rao@college.edu';

function makeStudentProfile(uid = STUDENT_UID, email = STUDENT_EMAIL) {
  return {
    uid,
    email,
    displayName: 'Aarav Sharma',
    role: 'student',
    department: 'Computer Science & Engineering',
    campusId: 'CS2026-042',
    academicYear: '2nd Year',
    designation: 'Student',
    phone: '+91 98765 43210',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function makeFacultyProfile(uid = FACULTY_UID, email = FACULTY_EMAIL) {
  return {
    uid,
    email,
    displayName: 'Dr. Ananya Mehta',
    role: 'faculty',
    department: 'Computer Science & Engineering',
    campusId: 'FAC-108',
    academicYear: 'N/A',
    designation: 'Faculty Coordinator',
    phone: '+91 98111 22334',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function makeEventPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Annual Coding Hackathon',
    description: '24-hour collegiate software engineering competition for undergraduate teams.',
    category: 'Competitions',
    eventType: 'Team',
    date: '2026-12-20',
    time: '09:30',
    venue: 'Innovation Hall B',
    registrationDeadline: '2026-12-18',
    capacity: 2,
    registeredCount: 0,
    status: 'published',
    createdBy: FACULTY_UID,
    coordinatorName: 'Dr. Ananya Mehta',
    coordinatorDepartment: 'Computer Science & Engineering',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeRegistrationPayload(
  eventId: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    eventId,
    eventTitle: 'Annual Coding Hackathon',
    eventDate: '2026-12-20',
    eventTime: '09:30',
    eventVenue: 'Innovation Hall B',
    eventCategory: 'Competitions',
    facultyId: FACULTY_UID,
    studentId: STUDENT_UID,
    studentName: 'Aarav Sharma',
    studentEmail: STUDENT_EMAIL,
    studentCampusId: 'CS2026-042',
    studentDepartment: 'Computer Science & Engineering',
    studentYear: '2nd Year',
    status: 'confirmed',
    notes: 'Team Binary',
    registeredAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeAnnouncementPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Hackathon Prize Winners Announced',
    content: 'Congratulations to all winning teams. Certificates can be collected from Block A.',
    category: 'Competition Prizes',
    priority: 'important',
    audience: 'campus',
    relatedEventId: 'evt_1',
    relatedEventTitle: 'Annual Coding Hackathon',
    authorId: FACULTY_UID,
    authorName: 'Dr. Ananya Mehta',
    authorDepartment: 'Computer Science & Engineering',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

async function seedBaselineData() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = Timestamp.now();

    await setDoc(doc(db, 'faculty_allowlist', FACULTY_EMAIL), {
      email: FACULTY_EMAIL,
      active: true,
      department: 'Computer Science & Engineering',
      designation: 'Faculty Coordinator',
      addedBy: 'institutional-admin',
      createdAt: now,
    });

    await setDoc(doc(db, 'faculty_allowlist', FACULTY_2_EMAIL), {
      email: FACULTY_2_EMAIL,
      active: true,
      department: 'Arts & Humanities',
      designation: 'Cultural Coordinator',
      addedBy: 'institutional-admin',
      createdAt: now,
    });

    await setDoc(doc(db, 'faculty_allowlist', 'inactive.prof@college.edu'), {
      email: 'inactive.prof@college.edu',
      active: false,
      addedBy: 'institutional-admin',
      createdAt: now,
    });

    await setDoc(doc(db, 'users', STUDENT_UID), {
      ...makeStudentProfile(STUDENT_UID, STUDENT_EMAIL),
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'users', FACULTY_UID), {
      ...makeFacultyProfile(FACULTY_UID, FACULTY_EMAIL),
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'users', FACULTY_2_UID), {
      ...makeFacultyProfile(FACULTY_2_UID, FACULTY_2_EMAIL),
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'events', 'evt_pub'), {
      ...makeEventPayload(),
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'events', 'evt_draft'), {
      ...makeEventPayload({ status: 'draft', title: 'Draft Cultural Gala' }),
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'events', 'evt_full'), {
      ...makeEventPayload({ capacity: 1, registeredCount: 1, title: 'Full Workshop' }),
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'announcements', 'ann_campus'), {
      ...makeAnnouncementPayload(),
      createdAt: now,
      updatedAt: now,
    });
  });
}

describe('Campus Event Management System — Firestore Security Rules', () => {
  before(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: fs.readFileSync('firestore.rules', 'utf8'),
      },
    });
  });

  after(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedBaselineData();
  });

  describe('Positive Flows (Legitimate Student & Faculty Operations)', () => {
    it('allows verified student to create own profile, update allowed fields, and read campus announcements', async () => {
      const s2Db = testEnv
        .authenticatedContext(STUDENT_2_UID, {
          email: STUDENT_2_EMAIL,
          email_verified: true,
        })
        .firestore();

      await assertSucceeds(
        setDoc(
          doc(s2Db, 'users', STUDENT_2_UID),
          makeStudentProfile(STUDENT_2_UID, STUDENT_2_EMAIL)
        )
      );

      await assertSucceeds(
        updateDoc(doc(s2Db, 'users', STUDENT_2_UID), {
          displayName: 'Priya Nair',
          phone: '+91 90000 11111',
          updatedAt: serverTimestamp(),
        })
      );

      await assertSucceeds(getDoc(doc(s2Db, 'announcements', 'ann_campus')));
      await assertSucceeds(
        getDocs(
          query(
            collection(s2Db, 'announcements'),
            where('audience', '==', 'campus')
          )
        )
      );
    });

    it('allows allowlisted faculty user to register, create/edit/publish/close event, delete 0-reg event, and manage announcements', async () => {
      const fEmail = 'new.faculty@college.edu';
      const fUid = 'faculty_new';
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'faculty_allowlist', fEmail), {
          email: fEmail,
          active: true,
          addedBy: 'institutional-admin',
          createdAt: Timestamp.now(),
        });
      });

      const fDb = testEnv
        .authenticatedContext(fUid, { email: fEmail, email_verified: true })
        .firestore();

      await assertSucceeds(getDoc(doc(fDb, 'faculty_allowlist', fEmail)));
      await assertSucceeds(
        setDoc(doc(fDb, 'users', fUid), makeFacultyProfile(fUid, fEmail))
      );

      await assertSucceeds(
        setDoc(
          doc(fDb, 'events', 'evt_new'),
          makeEventPayload({ createdBy: fUid })
        )
      );

      await assertSucceeds(
        updateDoc(doc(fDb, 'events', 'evt_new'), {
          status: 'closed',
          updatedAt: serverTimestamp(),
        })
      );

      await assertSucceeds(deleteDoc(doc(fDb, 'events', 'evt_new')));

      await assertSucceeds(
        setDoc(
          doc(fDb, 'announcements', 'ann_new'),
          makeAnnouncementPayload({ authorId: fUid })
        )
      );
    });

    it('allows atomic student registration, notes update, cancellation, and re-confirmation', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();

      const regRef = doc(sDb, 'registrations', `evt_pub_${STUDENT_UID}`);
      const evtRef = doc(sDb, 'events', 'evt_pub');

      // 1. Atomic register
      const regBatch = writeBatch(sDb);
      regBatch.set(regRef, makeRegistrationPayload('evt_pub'));
      regBatch.update(evtRef, {
        registeredCount: 1,
        updatedAt: serverTimestamp(),
      });
      await assertSucceeds(regBatch.commit());

      // 2. Update notes
      await assertSucceeds(
        updateDoc(regRef, {
          notes: 'Updated Team Name',
          updatedAt: serverTimestamp(),
        })
      );

      // 3. Atomic cancel
      const cancelBatch = writeBatch(sDb);
      cancelBatch.update(regRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      cancelBatch.update(evtRef, {
        registeredCount: 0,
        updatedAt: serverTimestamp(),
      });
      await assertSucceeds(cancelBatch.commit());

      // 4. Atomic re-confirm
      const reconfirmBatch = writeBatch(sDb);
      reconfirmBatch.update(regRef, {
        status: 'confirmed',
        updatedAt: serverTimestamp(),
      });
      reconfirmBatch.update(evtRef, {
        registeredCount: 1,
        updatedAt: serverTimestamp(),
      });
      await assertSucceeds(reconfirmBatch.commit());
    });
  });

  describe('Negative Flows (Original 12 Dirty Dozen Payloads)', () => {
    it('1. blocks student role escalation on profile update', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(
        updateDoc(doc(sDb, 'users', STUDENT_UID), {
          role: 'faculty',
          updatedAt: serverTimestamp(),
        })
      );
    });

    it('2. blocks shadow field injection on user creation', async () => {
      const s2Db = testEnv
        .authenticatedContext(STUDENT_2_UID, {
          email: STUDENT_2_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(
        setDoc(doc(s2Db, 'users', STUDENT_2_UID), {
          ...makeStudentProfile(STUDENT_2_UID, STUDENT_2_EMAIL),
          isAdmin: true,
        })
      );
    });

    it('3. blocks cross-user PII read and users collection list', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(getDoc(doc(sDb, 'users', FACULTY_UID)));
      await assertFails(getDocs(collection(sDb, 'users')));
    });

    it('4. blocks student from creating an event', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(
        setDoc(
          doc(sDb, 'events', 'evt_student_hijack'),
          makeEventPayload({ createdBy: STUDENT_UID })
        )
      );
    });

    it('5. blocks cross-faculty event hijack (update/delete)', async () => {
      const f2Db = testEnv
        .authenticatedContext(FACULTY_2_UID, {
          email: FACULTY_2_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(
        updateDoc(doc(f2Db, 'events', 'evt_pub'), {
          title: 'Hijacked Title',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(deleteDoc(doc(f2Db, 'events', 'evt_pub')));
    });

    it('6. blocks direct event registeredCount spoofing without atomic registration write', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(
        updateDoc(doc(sDb, 'events', 'evt_pub'), {
          registeredCount: 1,
          updatedAt: serverTimestamp(),
        })
      );
    });

    it('7. blocks arbitrary/duplicate registration ID', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      const batch = writeBatch(sDb);
      batch.set(
        doc(sDb, 'registrations', 'random_custom_id'),
        makeRegistrationPayload('evt_pub')
      );
      batch.update(doc(sDb, 'events', 'evt_pub'), {
        registeredCount: 1,
        updatedAt: serverTimestamp(),
      });
      await assertFails(batch.commit());
    });

    it('8. blocks registering for a draft event', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      const batch = writeBatch(sDb);
      batch.set(
        doc(sDb, 'registrations', `evt_draft_${STUDENT_UID}`),
        makeRegistrationPayload('evt_draft', { eventTitle: 'Draft Cultural Gala' })
      );
      batch.update(doc(sDb, 'events', 'evt_draft'), {
        registeredCount: 1,
        updatedAt: serverTimestamp(),
      });
      await assertFails(batch.commit());
    });

    it('9. blocks over-capacity registration', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      const batch = writeBatch(sDb);
      batch.set(
        doc(sDb, 'registrations', `evt_full_${STUDENT_UID}`),
        makeRegistrationPayload('evt_full', { eventTitle: 'Full Workshop' })
      );
      batch.update(doc(sDb, 'events', 'evt_full'), {
        registeredCount: 2,
        updatedAt: serverTimestamp(),
      });
      await assertFails(batch.commit());
    });

    it('10. blocks forged faculty attribution on registration', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      const batch = writeBatch(sDb);
      batch.set(
        doc(sDb, 'registrations', `evt_pub_${STUDENT_UID}`),
        makeRegistrationPayload('evt_pub', { facultyId: FACULTY_2_UID })
      );
      batch.update(doc(sDb, 'events', 'evt_pub'), {
        registeredCount: 1,
        updatedAt: serverTimestamp(),
      });
      await assertFails(batch.commit());
    });

    it('11. blocks oversized title and oversized document ID poisoning', async () => {
      const fDb = testEnv
        .authenticatedContext(FACULTY_UID, {
          email: FACULTY_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(
        setDoc(
          doc(fDb, 'events', 'evt_oversized'),
          makeEventPayload({ title: 'A'.repeat(500) })
        )
      );
      await assertFails(
        setDoc(doc(fDb, 'events', 'x'.repeat(200)), makeEventPayload())
      );
    });

    it('12. blocks unverified email token and forged client timestamp', async () => {
      const unverifiedDb = testEnv
        .authenticatedContext(STUDENT_2_UID, {
          email: STUDENT_2_EMAIL,
          email_verified: false,
        })
        .firestore();
      await assertFails(
        setDoc(
          doc(unverifiedDb, 'users', STUDENT_2_UID),
          makeStudentProfile(STUDENT_2_UID, STUDENT_2_EMAIL)
        )
      );

      const fDb = testEnv
        .authenticatedContext(FACULTY_UID, {
          email: FACULTY_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(
        setDoc(
          doc(fDb, 'events', 'evt_forged_time'),
          makeEventPayload({ createdAt: Timestamp.fromMillis(1000000) })
        )
      );
    });
  });

  describe('Negative Flows (Hardened Safeguards 13–21)', () => {
    it('13. blocks ordinary user from self-assigning faculty role without allowlist', async () => {
      const attackerDb = testEnv
        .authenticatedContext('attacker_1', {
          email: 'random.user@college.edu',
          email_verified: true,
        })
        .firestore();
      await assertFails(
        setDoc(
          doc(attackerDb, 'users', 'attacker_1'),
          makeFacultyProfile('attacker_1', 'random.user@college.edu')
        )
      );
    });

    it('14. blocks user with inactive allowlist entry from claiming faculty role', async () => {
      const inactiveDb = testEnv
        .authenticatedContext('faculty_inactive', {
          email: 'inactive.prof@college.edu',
          email_verified: true,
        })
        .firestore();
      await assertFails(
        setDoc(
          doc(inactiveDb, 'users', 'faculty_inactive'),
          makeFacultyProfile('faculty_inactive', 'inactive.prof@college.edu')
        )
      );
    });

    it('15. blocks ordinary clients from listing or writing faculty_allowlist', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(getDocs(collection(sDb, 'faculty_allowlist')));
      await assertFails(
        setDoc(doc(sDb, 'faculty_allowlist', STUDENT_EMAIL), {
          email: STUDENT_EMAIL,
          active: true,
          addedBy: STUDENT_UID,
          createdAt: serverTimestamp(),
        })
      );
    });

    it('16. blocks profile creation when email does not match request.auth.token.email', async () => {
      const s2Db = testEnv
        .authenticatedContext(STUDENT_2_UID, {
          email: STUDENT_2_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(
        setDoc(
          doc(s2Db, 'users', STUDENT_2_UID),
          makeStudentProfile(STUDENT_2_UID, 'spoofed.other@college.edu')
        )
      );
    });

    it('17. blocks forged student identity fields on registration creation', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      const batch = writeBatch(sDb);
      batch.set(
        doc(sDb, 'registrations', `evt_pub_${STUDENT_UID}`),
        makeRegistrationPayload('evt_pub', {
          studentName: 'Fake Student Name',
          studentCampusId: 'FAKE-999',
        })
      );
      batch.update(doc(sDb, 'events', 'evt_pub'), {
        registeredCount: 1,
        updatedAt: serverTimestamp(),
      });
      await assertFails(batch.commit());
    });

    it('18. blocks forged event snapshot fields on registration creation', async () => {
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      const batch = writeBatch(sDb);
      batch.set(
        doc(sDb, 'registrations', `evt_pub_${STUDENT_UID}`),
        makeRegistrationPayload('evt_pub', {
          eventTitle: 'Tampered Event Title',
          eventVenue: 'Unauthorized Room',
        })
      );
      batch.update(doc(sDb, 'events', 'evt_pub'), {
        registeredCount: 1,
        updatedAt: serverTimestamp(),
      });
      await assertFails(batch.commit());
    });

    it('19. blocks faculty coordinator and student from directly deleting registration documents', async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const now = Timestamp.now();
        await setDoc(
          doc(ctx.firestore(), 'registrations', `evt_pub_${STUDENT_UID}`),
          {
            ...makeRegistrationPayload('evt_pub'),
            registeredAt: now,
            updatedAt: now,
          }
        );
      });

      const fDb = testEnv
        .authenticatedContext(FACULTY_UID, {
          email: FACULTY_EMAIL,
          email_verified: true,
        })
        .firestore();
      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();

      await assertFails(
        deleteDoc(doc(fDb, 'registrations', `evt_pub_${STUDENT_UID}`))
      );
      await assertFails(
        deleteDoc(doc(sDb, 'registrations', `evt_pub_${STUDENT_UID}`))
      );
    });

    it('20. blocks faculty coordinator from deleting an event with existing registrations', async () => {
      const fDb = testEnv
        .authenticatedContext(FACULTY_UID, {
          email: FACULTY_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(deleteDoc(doc(fDb, 'events', 'evt_full')));
    });

    it('21. blocks reading announcements whose audience is not campus', async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const now = Timestamp.now();
        await setDoc(doc(ctx.firestore(), 'announcements', 'ann_private'), {
          ...makeAnnouncementPayload({ audience: 'internal' }),
          createdAt: now,
          updatedAt: now,
        });
      });

      const sDb = testEnv
        .authenticatedContext(STUDENT_UID, {
          email: STUDENT_EMAIL,
          email_verified: true,
        })
        .firestore();
      await assertFails(getDoc(doc(sDb, 'announcements', 'ann_private')));
    });
  });

  it('keeps testEnv assertion helper wired cleanly', () => {
    assert.ok(testEnv);
  });
});
