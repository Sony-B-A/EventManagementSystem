import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'faculty';

export type EventCategory =
  | 'Competitions'
  | 'Cultural Events'
  | 'Annual Day'
  | 'Other';

export type EventType = 'Individual' | 'Team' | 'Workshop' | 'Ceremony';

export type EventStatus = 'draft' | 'published' | 'closed';

export type RegistrationStatus = 'confirmed' | 'cancelled';

export type AnnouncementCategory =
  | 'Competition Prizes'
  | 'Cultural Events'
  | 'Freshers'
  | 'Farewell'
  | 'Annual Day'
  | 'General';

export type AnnouncementPriority = 'normal' | 'important';

export const EVENT_CATEGORIES: EventCategory[] = [
  'Competitions',
  'Cultural Events',
  'Annual Day',
  'Other',
];

export const EVENT_TYPES: EventType[] = [
  'Individual',
  'Team',
  'Workshop',
  'Ceremony',
];

export const ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  'Competition Prizes',
  'Cultural Events',
  'Freshers',
  'Farewell',
  'Annual Day',
  'General',
];

export const ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Postgraduate',
];

export const CAMPUS_DEPARTMENTS = [
  'Computer Science & Engineering',
  'Electronics & Communication',
  'Mechanical Engineering',
  'Civil Engineering',
  'Business Administration',
  'Arts & Humanities',
  'Sciences',
  'Cultural & Student Affairs',
];

export const CATEGORY_IMAGES: Record<EventCategory, string> = {
  Competitions: '/src/assets/images/category_competitions_1796911821784.jpg',
  'Cultural Events': '/src/assets/images/category_cultural_1796911822260.jpg',
  'Annual Day': '/src/assets/images/category_annual_day_1796911824253.jpg',
  Other: '/src/assets/images/category_campus_other_1796911823662.jpg',
};

export const HERO_CAMPUS_IMAGE =
  '/src/assets/images/campus_hero_quad_1796911821817.jpg';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
  campusId: string;
  academicYear: string;
  designation: string;
  phone: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CampusEvent {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  eventType: EventType;
  date: string;
  time: string;
  venue: string;
  registrationDeadline: string;
  capacity: number;
  registeredCount: number;
  status: EventStatus;
  createdBy: string;
  coordinatorName: string;
  coordinatorDepartment: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface EventRegistration {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  eventVenue: string;
  eventCategory: EventCategory;
  facultyId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentCampusId: string;
  studentDepartment: string;
  studentYear: string;
  status: RegistrationStatus;
  notes: string;
  registeredAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  audience: 'campus';
  relatedEventId: string;
  relatedEventTitle: string;
  authorId: string;
  authorName: string;
  authorDepartment: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

// Validation Constraints synchronized with firebase-blueprint.json
export const FIELD_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  timePattern: /^\d{2}:\d{2}$/,
  displayNameMin: 2,
  displayNameMax: 80,
  departmentMin: 2,
  departmentMax: 80,
  campusIdMin: 2,
  campusIdMax: 40,
  academicYearMax: 40,
  designationMax: 80,
  phoneMax: 24,
  eventTitleMin: 3,
  eventTitleMax: 120,
  eventDescMin: 10,
  eventDescMax: 2000,
  venueMin: 2,
  venueMax: 120,
  capacityMin: 1,
  capacityMax: 5000,
  notesMax: 300,
  annTitleMin: 3,
  annTitleMax: 140,
  annContentMin: 10,
  annContentMax: 2500,
};

export function validateProfileInput(input: {
  displayName: string;
  department: string;
  campusId: string;
  academicYear: string;
  designation: string;
  phone: string;
  role: UserRole;
}): string | null {
  const name = input.displayName.trim();
  const dept = input.department.trim();
  const cid = input.campusId.trim();
  const year = input.academicYear.trim();
  const desig = input.designation.trim();
  const phone = input.phone.trim();

  if (name.length < FIELD_LIMITS.displayNameMin || name.length > FIELD_LIMITS.displayNameMax) {
    return `Full name must be between ${FIELD_LIMITS.displayNameMin} and ${FIELD_LIMITS.displayNameMax} characters.`;
  }
  if (dept.length < FIELD_LIMITS.departmentMin || dept.length > FIELD_LIMITS.departmentMax) {
    return `Department must be between ${FIELD_LIMITS.departmentMin} and ${FIELD_LIMITS.departmentMax} characters.`;
  }
  if (cid.length < FIELD_LIMITS.campusIdMin || cid.length > FIELD_LIMITS.campusIdMax) {
    return `${input.role === 'student' ? 'Roll Number' : 'Faculty ID'} must be between ${FIELD_LIMITS.campusIdMin} and ${FIELD_LIMITS.campusIdMax} characters.`;
  }
  if (year.length > FIELD_LIMITS.academicYearMax) {
    return `Academic year must be under ${FIELD_LIMITS.academicYearMax} characters.`;
  }
  if (desig.length > FIELD_LIMITS.designationMax) {
    return `Designation must be under ${FIELD_LIMITS.designationMax} characters.`;
  }
  if (phone.length > FIELD_LIMITS.phoneMax) {
    return `Phone number must be under ${FIELD_LIMITS.phoneMax} characters.`;
  }
  return null;
}

export function validateEventInput(input: {
  title: string;
  description: string;
  date: string;
  time: string;
  venue: string;
  registrationDeadline: string;
  capacity: number;
  minCapacity?: number;
}): string | null {
  const title = input.title.trim();
  const desc = input.description.trim();
  const venue = input.venue.trim();

  if (title.length < FIELD_LIMITS.eventTitleMin || title.length > FIELD_LIMITS.eventTitleMax) {
    return `Event title must be between ${FIELD_LIMITS.eventTitleMin} and ${FIELD_LIMITS.eventTitleMax} characters.`;
  }
  if (desc.length < FIELD_LIMITS.eventDescMin || desc.length > FIELD_LIMITS.eventDescMax) {
    return `Description must be between ${FIELD_LIMITS.eventDescMin} and ${FIELD_LIMITS.eventDescMax} characters.`;
  }
  if (!FIELD_LIMITS.datePattern.test(input.date)) {
    return 'Please select a valid event date (YYYY-MM-DD).';
  }
  if (!FIELD_LIMITS.timePattern.test(input.time)) {
    return 'Please select a valid event time (HH:MM).';
  }
  if (venue.length < FIELD_LIMITS.venueMin || venue.length > FIELD_LIMITS.venueMax) {
    return `Venue must be between ${FIELD_LIMITS.venueMin} and ${FIELD_LIMITS.venueMax} characters.`;
  }
  if (!FIELD_LIMITS.datePattern.test(input.registrationDeadline)) {
    return 'Please select a valid registration deadline (YYYY-MM-DD).';
  }
  if (input.registrationDeadline > input.date) {
    return 'Registration deadline cannot be after the event date.';
  }
  if (
    !Number.isInteger(input.capacity) ||
    input.capacity < FIELD_LIMITS.capacityMin ||
    input.capacity > FIELD_LIMITS.capacityMax
  ) {
    return `Seat capacity must be a whole number between ${FIELD_LIMITS.capacityMin} and ${FIELD_LIMITS.capacityMax}.`;
  }
  if (input.minCapacity !== undefined && input.capacity < input.minCapacity) {
    return `Capacity cannot be lower than the ${input.minCapacity} currently confirmed registrations.`;
  }
  return null;
}

export function validateAnnouncementInput(input: {
  title: string;
  content: string;
}): string | null {
  const title = input.title.trim();
  const content = input.content.trim();
  if (title.length < FIELD_LIMITS.annTitleMin || title.length > FIELD_LIMITS.annTitleMax) {
    return `Announcement title must be between ${FIELD_LIMITS.annTitleMin} and ${FIELD_LIMITS.annTitleMax} characters.`;
  }
  if (content.length < FIELD_LIMITS.annContentMin || content.length > FIELD_LIMITS.annContentMax) {
    return `Announcement content must be between ${FIELD_LIMITS.annContentMin} and ${FIELD_LIMITS.annContentMax} characters.`;
  }
  return null;
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!FIELD_LIMITS.datePattern.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDisplayTime(timeStr: string): string {
  if (!FIELD_LIMITS.timePattern.test(timeStr)) return timeStr;
  const [hh, mm] = timeStr.split(':').map(Number);
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 || 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${suffix}`;
}

export function formatTimestamp(ts?: Timestamp): string {
  if (!ts) return 'Just now';
  try {
    return ts.toDate().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}
