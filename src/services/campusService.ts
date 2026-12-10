import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  FIELD_LIMITS,
  getTodayDateString,
  type Announcement,
  type AnnouncementCategory,
  type AnnouncementPriority,
  type CampusEvent,
  type EventCategory,
  type EventRegistration,
  type EventStatus,
  type EventType,
  type UserProfile,
  type UserRole,
} from '../types/campus';

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkFacultyAllowlist(email: string): Promise<{
  eligible: boolean;
  department?: string;
  designation?: string;
}> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return { eligible: false };
  try {
    const snap = await getDoc(doc(db, 'faculty_allowlist', normalized));
    if (!snap.exists()) return { eligible: false };
    const data = snap.data() as {
      active?: boolean;
      department?: string;
      designation?: string;
    };
    if (data.active !== true) return { eligible: false };
    return {
      eligible: true,
      department: data.department,
      designation: data.designation,
    };
  } catch {
    return { eligible: false };
  }
}

export async function createUserProfile(input: {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
  campusId: string;
  academicYear: string;
  designation: string;
  phone: string;
}): Promise<UserProfile> {
  const path = `users/${input.uid}`;
  const payload = {
    uid: input.uid,
    email: input.email.trim(),
    displayName: input.displayName.trim(),
    role: input.role,
    department: input.department.trim(),
    campusId: input.campusId.trim(),
    academicYear: input.role === 'student' ? input.academicYear.trim() : 'N/A',
    designation: input.role === 'faculty' ? input.designation.trim() : 'Student',
    phone: input.phone.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', input.uid), payload);
    const created = await getDoc(doc(db, 'users', input.uid));
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    department: string;
    campusId: string;
    academicYear: string;
    designation: string;
    phone: string;
  }
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim(),
      department: updates.department.trim(),
      campusId: updates.campusId.trim(),
      academicYear: updates.academicYear.trim(),
      designation: updates.designation.trim(),
      phone: updates.phone.trim(),
      updatedAt: serverTimestamp(),
    });
    const updated = await getDoc(doc(db, 'users', uid));
    return updated.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribePublishedEvents(
  onData: (events: CampusEvent[]) => void
): Unsubscribe {
  const path = 'events';
  const q = query(
    collection(db, 'events'),
    where('status', 'in', ['published', 'closed']),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CampusEvent, 'id'>),
      }));
      items.sort((a, b) => {
        const dateCmp = a.date.localeCompare(b.date);
        return dateCmp !== 0 ? dateCmp : a.time.localeCompare(b.time);
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeFacultyEvents(
  facultyUid: string,
  onData: (events: CampusEvent[]) => void
): Unsubscribe {
  const path = 'events';
  const q = query(
    collection(db, 'events'),
    where('createdBy', '==', facultyUid),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CampusEvent, 'id'>),
      }));
      items.sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        return dateCmp !== 0 ? dateCmp : b.time.localeCompare(a.time);
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createCampusEvent(
  faculty: UserProfile,
  input: {
    title: string;
    description: string;
    category: EventCategory;
    eventType: EventType;
    date: string;
    time: string;
    venue: string;
    registrationDeadline: string;
    capacity: number;
    status: EventStatus;
  }
): Promise<string> {
  const eventRef = doc(collection(db, 'events'));
  const path = `events/${eventRef.id}`;
  try {
    await setDoc(eventRef, {
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      eventType: input.eventType,
      date: input.date,
      time: input.time,
      venue: input.venue.trim(),
      registrationDeadline: input.registrationDeadline,
      capacity: Math.trunc(input.capacity),
      registeredCount: 0,
      status: input.status,
      createdBy: faculty.uid,
      coordinatorName: faculty.displayName,
      coordinatorDepartment: faculty.department,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return eventRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCampusEvent(
  eventId: string,
  faculty: UserProfile,
  input: {
    title: string;
    description: string;
    category: EventCategory;
    eventType: EventType;
    date: string;
    time: string;
    venue: string;
    registrationDeadline: string;
    capacity: number;
    status: EventStatus;
  }
): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await updateDoc(doc(db, 'events', eventId), {
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      eventType: input.eventType,
      date: input.date,
      time: input.time,
      venue: input.venue.trim(),
      registrationDeadline: input.registrationDeadline,
      capacity: Math.trunc(input.capacity),
      status: input.status,
      coordinatorName: faculty.displayName,
      coordinatorDepartment: faculty.department,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCampusEvent(eventId: string): Promise<void> {
  const path = `events/${eventId}`;
  try {
    const snap = await getDoc(doc(db, 'events', eventId));
    if (snap.exists()) {
      const data = snap.data() as Omit<CampusEvent, 'id'>;
      if (data.registeredCount > 0) {
        throw new Error(
          'APP_VALIDATION:Events with registered students cannot be deleted directly. Close the event instead.'
        );
      }
    }
    await deleteDoc(doc(db, 'events', eventId));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('APP_VALIDATION:')) {
      throw new Error(error.message.replace('APP_VALIDATION:', ''));
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeStudentRegistrations(
  studentUid: string,
  onData: (registrations: EventRegistration[]) => void
): Unsubscribe {
  const path = 'registrations';
  const q = query(
    collection(db, 'registrations'),
    where('studentId', '==', studentUid),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<EventRegistration, 'id'>),
      }));
      items.sort((a, b) => {
        const tA = a.registeredAt?.toMillis?.() ?? 0;
        const tB = b.registeredAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeFacultyRegistrations(
  facultyUid: string,
  onData: (registrations: EventRegistration[]) => void
): Unsubscribe {
  const path = 'registrations';
  const q = query(
    collection(db, 'registrations'),
    where('facultyId', '==', facultyUid),
    limit(300)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<EventRegistration, 'id'>),
      }));
      items.sort((a, b) => {
        const tA = a.registeredAt?.toMillis?.() ?? 0;
        const tB = b.registeredAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function registerStudentForEvent(
  eventId: string,
  student: UserProfile,
  notes: string
): Promise<void> {
  const regId = `${eventId}_${student.uid}`;
  const eventRef = doc(db, 'events', eventId);
  const regRef = doc(db, 'registrations', regId);
  const cleanNotes = notes.trim().slice(0, FIELD_LIMITS.notesMax);
  const today = getTodayDateString();

  try {
    await runTransaction(db, async (transaction) => {
      const eventSnap = await transaction.get(eventRef);
      if (!eventSnap.exists()) {
        throw new Error('APP_VALIDATION:This event is no longer available.');
      }
      const eventData = eventSnap.data() as Omit<CampusEvent, 'id'>;
      if (eventData.status !== 'published') {
        throw new Error('APP_VALIDATION:Registrations for this event are currently closed.');
      }
      if (eventData.registrationDeadline < today) {
        throw new Error('APP_VALIDATION:The registration deadline for this event has passed.');
      }
      if (eventData.registeredCount >= eventData.capacity) {
        throw new Error('APP_VALIDATION:All seats for this event are currently filled.');
      }

      const regSnap = await transaction.get(regRef);
      if (regSnap.exists()) {
        const existingReg = regSnap.data() as Omit<EventRegistration, 'id'>;
        if (existingReg.status === 'confirmed') {
          throw new Error('APP_VALIDATION:You are already registered for this event.');
        }
        transaction.update(regRef, {
          status: 'confirmed',
          notes: cleanNotes,
          updatedAt: serverTimestamp(),
        });
      } else {
        transaction.set(regRef, {
          eventId,
          eventTitle: eventData.title,
          eventDate: eventData.date,
          eventTime: eventData.time,
          eventVenue: eventData.venue,
          eventCategory: eventData.category,
          facultyId: eventData.createdBy,
          studentId: student.uid,
          studentName: student.displayName,
          studentEmail: student.email,
          studentCampusId: student.campusId,
          studentDepartment: student.department,
          studentYear: student.academicYear,
          status: 'confirmed',
          notes: cleanNotes,
          registeredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      transaction.update(eventRef, {
        registeredCount: eventData.registeredCount + 1,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('APP_VALIDATION:')) {
      throw new Error(error.message.replace('APP_VALIDATION:', ''));
    }
    handleFirestoreError(error, OperationType.WRITE, `registrations/${regId}`);
  }
}

export async function cancelStudentRegistration(
  registration: EventRegistration
): Promise<void> {
  const eventRef = doc(db, 'events', registration.eventId);
  const regRef = doc(db, 'registrations', registration.id);

  try {
    await runTransaction(db, async (transaction) => {
      const regSnap = await transaction.get(regRef);
      if (!regSnap.exists()) {
        throw new Error('APP_VALIDATION:Registration record was not found.');
      }
      const regData = regSnap.data() as Omit<EventRegistration, 'id'>;
      if (regData.status !== 'confirmed') {
        throw new Error('APP_VALIDATION:This registration is already cancelled.');
      }

      const eventSnap = await transaction.get(eventRef);
      if (!eventSnap.exists()) {
        throw new Error('APP_VALIDATION:Associated event could not be found.');
      }
      const eventData = eventSnap.data() as Omit<CampusEvent, 'id'>;

      transaction.update(regRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      transaction.update(eventRef, {
        registeredCount: Math.max(0, eventData.registeredCount - 1),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('APP_VALIDATION:')) {
      throw new Error(error.message.replace('APP_VALIDATION:', ''));
    }
    handleFirestoreError(error, OperationType.UPDATE, `registrations/${registration.id}`);
  }
}

export async function updateRegistrationNotes(
  registrationId: string,
  notes: string
): Promise<void> {
  const path = `registrations/${registrationId}`;
  try {
    await updateDoc(doc(db, 'registrations', registrationId), {
      notes: notes.trim().slice(0, FIELD_LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAnnouncements(
  onData: (announcements: Announcement[]) => void
): Unsubscribe {
  const path = 'announcements';
  const q = query(
    collection(db, 'announcements'),
    where('audience', '==', 'campus'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Announcement, 'id'>),
      }));
      items.sort((a, b) => {
        const tA = a.createdAt?.toMillis?.() ?? 0;
        const tB = b.createdAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createAnnouncement(
  faculty: UserProfile,
  input: {
    title: string;
    content: string;
    category: AnnouncementCategory;
    priority: AnnouncementPriority;
    relatedEventId: string;
    relatedEventTitle: string;
  }
): Promise<string> {
  const annRef = doc(collection(db, 'announcements'));
  const path = `announcements/${annRef.id}`;
  try {
    await setDoc(annRef, {
      title: input.title.trim(),
      content: input.content.trim(),
      category: input.category,
      priority: input.priority,
      audience: 'campus',
      relatedEventId: input.relatedEventId.trim(),
      relatedEventTitle: input.relatedEventTitle.trim(),
      authorId: faculty.uid,
      authorName: faculty.displayName,
      authorDepartment: faculty.department,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return annRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAnnouncement(
  announcementId: string,
  faculty: UserProfile,
  input: {
    title: string;
    content: string;
    category: AnnouncementCategory;
    priority: AnnouncementPriority;
    relatedEventId: string;
    relatedEventTitle: string;
  }
): Promise<void> {
  const path = `announcements/${announcementId}`;
  try {
    await updateDoc(doc(db, 'announcements', announcementId), {
      title: input.title.trim(),
      content: input.content.trim(),
      category: input.category,
      priority: input.priority,
      audience: 'campus',
      relatedEventId: input.relatedEventId.trim(),
      relatedEventTitle: input.relatedEventTitle.trim(),
      authorName: faculty.displayName,
      authorDepartment: faculty.department,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAnnouncement(announcementId: string): Promise<void> {
  const path = `announcements/${announcementId}`;
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
