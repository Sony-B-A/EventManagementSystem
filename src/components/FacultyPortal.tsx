import { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Download,
  FolderKanban,
  LayoutDashboard,
  Megaphone,
  Pencil,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  createCampusEvent,
  deleteCampusEvent,
  subscribeAnnouncements,
  subscribeFacultyEvents,
  subscribeFacultyRegistrations,
  updateCampusEvent,
} from '../services/campusService';
import {
  EVENT_CATEGORIES,
  EVENT_TYPES,
  formatDisplayDate,
  formatDisplayTime,
  formatTimestamp,
  getTodayDateString,
  validateEventInput,
  type Announcement,
  type CampusEvent,
  type EventCategory,
  type EventRegistration,
  type EventStatus,
  type EventType,
  type UserProfile,
} from '../types/campus';
import { AnnouncementsView } from './AnnouncementsView';
import { PortalShell, type NavItem } from './PortalShell';
import { ProfileView } from './ProfileView';

type FacultyTab =
  | 'dashboard'
  | 'create'
  | 'manage'
  | 'registrations'
  | 'announcements'
  | 'profile';

interface FacultyPortalProps {
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
}

export function FacultyPortal({
  profile,
  onProfileUpdated,
}: FacultyPortalProps) {
  const [activeTab, setActiveTab] = useState<FacultyTab>('dashboard');
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);

  // Create Event state
  const today = getTodayDateString();
  const [createTitle, setCreateTitle] = useState('');
  const [createCategory, setCreateCategory] =
    useState<EventCategory>('Competitions');
  const [createType, setCreateType] = useState<EventType>('Individual');
  const [createDate, setCreateDate] = useState(today);
  const [createTime, setCreateTime] = useState('10:00');
  const [createVenue, setCreateVenue] = useState('');
  const [createDeadline, setCreateDeadline] = useState(today);
  const [createCapacity, setCreateCapacity] = useState('60');
  const [createStatus, setCreateStatus] = useState<EventStatus>('published');
  const [createDescription, setCreateDescription] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  // Manage Events state
  const [manageStatusFilter, setManageStatusFilter] = useState<
    'all' | EventStatus
  >('all');
  const [manageSearch, setManageSearch] = useState('');
  const [editingEvent, setEditingEvent] = useState<CampusEvent | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] =
    useState<EventCategory>('Competitions');
  const [editType, setEditType] = useState<EventType>('Individual');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editVenue, setEditVenue] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editCapacity, setEditCapacity] = useState('60');
  const [editStatus, setEditStatus] = useState<EventStatus>('published');
  const [editDescription, setEditDescription] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteEvent, setConfirmDeleteEvent] =
    useState<CampusEvent | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Registrations tab state
  const [selectedEventIdFilter, setSelectedEventIdFilter] = useState('all');
  const [regStatusFilter, setRegStatusFilter] = useState<
    'all' | 'confirmed' | 'cancelled'
  >('confirmed');
  const [regSearch, setRegSearch] = useState('');

  useEffect(() => {
    const unsubEvents = subscribeFacultyEvents(profile.uid, (data) => {
      setEvents(data);
      setLoadingEvents(false);
    });
    const unsubRegs = subscribeFacultyRegistrations(profile.uid, (data) => {
      setRegistrations(data);
    });
    const unsubAnns = subscribeAnnouncements((data) => {
      setAnnouncements(data);
    });

    return () => {
      unsubEvents();
      unsubRegs();
      unsubAnns();
    };
  }, [profile.uid]);

  const publishedEvents = useMemo(
    () => events.filter((e) => e.status === 'published'),
    [events]
  );

  const confirmedRegistrations = useMemo(
    () => registrations.filter((r) => r.status === 'confirmed'),
    [registrations]
  );

  const myAnnouncementsCount = useMemo(
    () => announcements.filter((a) => a.authorId === profile.uid).length,
    [announcements, profile.uid]
  );

  const filteredManageEvents = useMemo(() => {
    const q = manageSearch.trim().toLowerCase();
    return events.filter((ev) => {
      if (manageStatusFilter !== 'all' && ev.status !== manageStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q)
      );
    });
  }, [events, manageStatusFilter, manageSearch]);

  const filteredRegistrations = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return registrations.filter((r) => {
      if (
        selectedEventIdFilter !== 'all' &&
        r.eventId !== selectedEventIdFilter
      ) {
        return false;
      }
      if (regStatusFilter !== 'all' && r.status !== regStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.studentCampusId.toLowerCase().includes(q) ||
        r.studentEmail.toLowerCase().includes(q) ||
        r.studentDepartment.toLowerCase().includes(q) ||
        r.eventTitle.toLowerCase().includes(q)
      );
    });
  }, [registrations, selectedEventIdFilter, regStatusFilter, regSearch]);

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);

    const capNum = Number(createCapacity);
    const validationErr = validateEventInput({
      title: createTitle,
      description: createDescription,
      date: createDate,
      time: createTime,
      venue: createVenue,
      registrationDeadline: createDeadline,
      capacity: capNum,
    });

    if (validationErr) {
      setCreateError(validationErr);
      return;
    }

    setCreateBusy(true);
    try {
      await createCampusEvent(profile, {
        title: createTitle,
        description: createDescription,
        category: createCategory,
        eventType: createType,
        date: createDate,
        time: createTime,
        venue: createVenue,
        registrationDeadline: createDeadline,
        capacity: capNum,
        status: createStatus,
      });
      setCreateSuccess(
        createStatus === 'published'
          ? 'Event created and published to the Student Portal.'
          : 'Event saved as draft.'
      );
      setCreateTitle('');
      setCreateVenue('');
      setCreateDescription('');
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Unable to create event.'
      );
    } finally {
      setCreateBusy(false);
    }
  }

  function openEditEventModal(ev: CampusEvent) {
    setEditingEvent(ev);
    setEditTitle(ev.title);
    setEditCategory(ev.category);
    setEditType(ev.eventType);
    setEditDate(ev.date);
    setEditTime(ev.time);
    setEditVenue(ev.venue);
    setEditDeadline(ev.registrationDeadline);
    setEditCapacity(String(ev.capacity));
    setEditStatus(ev.status);
    setEditDescription(ev.description);
    setEditError(null);
  }

  async function handleSaveEventEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEvent) return;
    setEditError(null);

    const capNum = Number(editCapacity);
    const validationErr = validateEventInput({
      title: editTitle,
      description: editDescription,
      date: editDate,
      time: editTime,
      venue: editVenue,
      registrationDeadline: editDeadline,
      capacity: capNum,
      minCapacity: editingEvent.registeredCount,
    });

    if (validationErr) {
      setEditError(validationErr);
      return;
    }

    setEditBusy(true);
    try {
      await updateCampusEvent(editingEvent.id, profile, {
        title: editTitle,
        description: editDescription,
        category: editCategory,
        eventType: editType,
        date: editDate,
        time: editTime,
        venue: editVenue,
        registrationDeadline: editDeadline,
        capacity: capNum,
        status: editStatus,
      });
      setEditingEvent(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'Unable to update event.'
      );
    } finally {
      setEditBusy(false);
    }
  }

  async function handleQuickStatusChange(
    ev: CampusEvent,
    nextStatus: EventStatus
  ) {
    await updateCampusEvent(ev.id, profile, {
      title: ev.title,
      description: ev.description,
      category: ev.category,
      eventType: ev.eventType,
      date: ev.date,
      time: ev.time,
      venue: ev.venue,
      registrationDeadline: ev.registrationDeadline,
      capacity: ev.capacity,
      status: nextStatus,
    });
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteEvent) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await deleteCampusEvent(confirmDeleteEvent.id);
      setConfirmDeleteEvent(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete event.'
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  function handleExportCsv() {
    if (filteredRegistrations.length === 0) return;
    const headers = [
      'Student Name',
      'Roll Number',
      'Department',
      'Academic Year',
      'Email',
      'Event Title',
      'Event Date',
      'Status',
      'Notes',
    ];
    const escapeCell = (val: string) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredRegistrations.map((r) =>
      [
        r.studentName,
        r.studentCampusId,
        r.studentDepartment,
        r.studentYear,
        r.studentEmail,
        r.eventTitle,
        r.eventDate,
        r.status,
        r.notes,
      ]
        .map(escapeCell)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'campus-event-registrations.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'create',
      label: 'Create Event',
      icon: <CalendarPlus className="w-4 h-4" />,
    },
    {
      id: 'manage',
      label: 'Manage Events',
      icon: <FolderKanban className="w-4 h-4" />,
    },
    {
      id: 'registrations',
      label: 'Registrations',
      icon: <ClipboardList className="w-4 h-4" />,
    },
    {
      id: 'announcements',
      label: 'Announcements',
      icon: <Megaphone className="w-4 h-4" />,
    },
    { id: 'profile', label: 'My Profile', icon: <User className="w-4 h-4" /> },
  ];

  const pageHeaders: Record<FacultyTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Coordinator Dashboard',
      subtitle: `${profile.designation} · ${profile.department} · ${profile.campusId}`,
    },
    create: {
      title: 'Create Event',
      subtitle:
        'Publish a new competition, cultural event, annual day program, or workshop.',
    },
    manage: {
      title: 'Manage Events',
      subtitle:
        'Edit event details, toggle publication status, inspect seat fill, or remove events.',
    },
    registrations: {
      title: 'Event Registrations',
      subtitle:
        'Inspect confirmed and cancelled student registrations across your events.',
    },
    announcements: {
      title: 'Campus Announcements',
      subtitle:
        'Publish official updates for prize winners, cultural fests, freshers, and farewell.',
    },
    profile: {
      title: 'My Profile',
      subtitle: 'Manage your faculty coordinator details and department.',
    },
  };

  return (
    <PortalShell
      profile={profile}
      portalTitle="Faculty Coordinator Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as FacultyTab)}
      pageTitle={pageHeaders[activeTab].title}
      pageSubtitle={pageHeaders[activeTab].subtitle}
      headerAction={
        activeTab !== 'create' ? (
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Event</span>
          </button>
        ) : undefined
      }
    >
      {/* DASHBOARD TAB */}
      {activeTab === 'dashboard' && (
        <div className="space-y-8">
          {/* 4-column summary strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">
                Total Created Events
              </p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {events.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">
                Published Events
              </p>
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">
                {publishedEvents.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">
                Confirmed Registrations
              </p>
              <p className="text-2xl font-bold text-navy-900 tabular-nums">
                {confirmedRegistrations.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">
                My Announcements
              </p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {myAnnouncementsCount}
              </p>
            </div>
          </section>

          {/* Quick Actions */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-navy-900 text-white rounded-xl p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold mb-1.5">
                  Organize a Campus Event
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Configure venue, date, deadline, and seat capacity so students can register directly without external forms.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white text-navy-950 hover:bg-slate-100 text-xs font-semibold rounded-lg transition-colors"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Create New Event</span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 mb-1.5">
                  Broadcast Campus Announcement
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Publish competition prize results, cultural schedule updates, or freshers, farewell, and annual day notices.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setActiveTab('announcements')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white hover:bg-navy-800 text-xs font-semibold rounded-lg transition-colors"
                >
                  <Megaphone className="w-4 h-4" />
                  <span>Open Announcements</span>
                </button>
              </div>
            </div>
          </section>

          {/* Managed Events Overview Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <h2 className="text-base font-bold text-slate-900">
                Your Recent Events
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('manage')}
                className="text-xs font-semibold text-navy-800 hover:text-navy-950 whitespace-nowrap"
              >
                Manage all →
              </button>
            </div>
            {loadingEvents ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-10 bg-slate-100 rounded animate-pulse"
                  />
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-slate-600 mb-3">
                  You have not created any events yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className="px-4 py-2 bg-navy-900 text-white text-xs font-semibold rounded-lg"
                >
                  Create Your First Event
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-6">Event</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-6 text-right">Seats Filled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {events.slice(0, 5).map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-6 font-medium text-slate-900">
                          {ev.title}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {ev.category}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600">
                          {formatDisplayDate(ev.date)}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          <span
                            className={
                              ev.status === 'published'
                                ? 'text-emerald-700'
                                : ev.status === 'draft'
                                  ? 'text-slate-600'
                                  : 'text-red-700'
                            }
                          >
                            {ev.status === 'published'
                              ? 'Published'
                              : ev.status === 'draft'
                                ? 'Draft'
                                : 'Closed'}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right text-xs font-mono tabular-nums text-slate-700">
                          {ev.registeredCount} / {ev.capacity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Recent Registrations */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <h2 className="text-base font-bold text-slate-900">
                Recent Student Registrations
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('registrations')}
                className="text-xs font-semibold text-navy-800 hover:text-navy-950 whitespace-nowrap"
              >
                View all →
              </button>
            </div>
            {confirmedRegistrations.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-600">
                Student registrations for your published events will appear here.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-6">Student</th>
                      <th className="py-3 px-4">Roll No.</th>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-4">Event</th>
                      <th className="py-3 px-6 text-right">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {confirmedRegistrations.slice(0, 5).map((reg) => (
                      <tr key={reg.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-6 font-medium text-slate-900">
                          {reg.studentName}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-600">
                          {reg.studentCampusId}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {reg.studentDepartment}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          {reg.eventTitle}
                        </td>
                        <td className="py-3 px-6 text-right text-xs font-mono tabular-nums text-slate-500">
                          {formatTimestamp(reg.registeredAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* CREATE EVENT TAB */}
      {activeTab === 'create' && (
        <div className="max-w-3xl">
          <form
            onSubmit={handleCreateEvent}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div>
              <label
                htmlFor="ev-title"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Event Title
              </label>
              <input
                id="ev-title"
                type="text"
                required
                maxLength={120}
                value={createTitle}
                onChange={(e) => setCreateTitle(e.target.value)}
                placeholder="e.g., Inter-Collegiate Coding Hackathon 2026"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ev-category"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Category
                </label>
                <select
                  id="ev-category"
                  value={createCategory}
                  onChange={(e) =>
                    setCreateCategory(e.target.value as EventCategory)
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                >
                  {EVENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ev-type"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Event Type
                </label>
                <select
                  id="ev-type"
                  value={createType}
                  onChange={(e) => setCreateType(e.target.value as EventType)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                >
                  {EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="ev-date"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Event Date
                </label>
                <input
                  id="ev-date"
                  type="date"
                  required
                  value={createDate}
                  onChange={(e) => setCreateDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div>
                <label
                  htmlFor="ev-time"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Start Time
                </label>
                <input
                  id="ev-time"
                  type="time"
                  required
                  value={createTime}
                  onChange={(e) => setCreateTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div>
                <label
                  htmlFor="ev-deadline"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Registration Deadline
                </label>
                <input
                  id="ev-deadline"
                  type="date"
                  required
                  value={createDeadline}
                  onChange={(e) => setCreateDeadline(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="ev-venue"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Venue
                </label>
                <input
                  id="ev-venue"
                  type="text"
                  required
                  maxLength={120}
                  value={createVenue}
                  onChange={(e) => setCreateVenue(e.target.value)}
                  placeholder="e.g., Main Auditorium, Block A"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div>
                <label
                  htmlFor="ev-capacity"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Available Seats
                </label>
                <input
                  id="ev-capacity"
                  type="number"
                  required
                  min={1}
                  max={5000}
                  value={createCapacity}
                  onChange={(e) => setCreateCapacity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ev-desc"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Event Description &amp; Guidelines
              </label>
              <textarea
                id="ev-desc"
                required
                rows={4}
                maxLength={2000}
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
                placeholder="Describe event agenda, eligibility, team rules, and prizes..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>

            <div>
              <label
                htmlFor="ev-status"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Publication Status
              </label>
              <select
                id="ev-status"
                value={createStatus}
                onChange={(e) => setCreateStatus(e.target.value as EventStatus)}
                className="w-full sm:w-64 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
              >
                <option value="published">Publish Immediately</option>
                <option value="draft">Save as Draft</option>
              </select>
            </div>

            {createError && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
              >
                {createError}
              </div>
            )}

            {createSuccess && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {createSuccess}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('manage')}
                  className="font-semibold underline whitespace-nowrap"
                >
                  View in Manage Events
                </button>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('manage')}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createBusy}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg"
              >
                {createBusy
                  ? 'Saving Event...'
                  : createStatus === 'published'
                    ? 'Create & Publish Event'
                    : 'Save Event Draft'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MANAGE EVENTS TAB */}
      {activeTab === 'manage' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Events' },
                  { id: 'published', label: 'Published' },
                  { id: 'draft', label: 'Drafts' },
                  { id: 'closed', label: 'Closed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setManageStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    manageStatusFilter === tab.id
                      ? 'bg-navy-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={manageSearch}
                onChange={(e) => setManageSearch(e.target.value)}
                placeholder="Search your events..."
                className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>
          </div>

          {filteredManageEvents.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <h3 className="text-base font-semibold text-slate-900 mb-1">
                No events to manage
              </h3>
              <p className="text-sm text-slate-600 mb-4">
                Create an event to publish it to students and track seat availability.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('create')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-xs font-semibold rounded-lg"
              >
                <Plus className="w-4 h-4" />
                Create Event
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredManageEvents.map((ev) => (
                <article
                  key={ev.id}
                  className="bg-white border border-slate-200 rounded-xl p-6"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-navy-800">
                          {ev.category} · {ev.eventType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            ev.status === 'published'
                              ? 'text-emerald-700'
                              : ev.status === 'draft'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          {ev.status === 'published'
                            ? 'Published'
                            : ev.status === 'draft'
                              ? 'Draft'
                              : 'Closed'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {ev.registeredCount} / {ev.capacity} seats filled
                        </span>
                      </div>

                      <h3 className="text-lg font-semibold text-slate-900">
                        {ev.title}
                      </h3>

                      <p className="text-sm text-slate-600 line-clamp-2 max-w-3xl">
                        {ev.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500 pt-1 tabular-nums">
                        <span>
                          Date: {formatDisplayDate(ev.date)} at{' '}
                          {formatDisplayTime(ev.time)}
                        </span>
                        <span>Venue: {ev.venue}</span>
                        <span>
                          Deadline: {formatDisplayDate(ev.registrationDeadline)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEventIdFilter(ev.id);
                          setActiveTab('registrations');
                        }}
                        className="px-3 py-2 text-xs font-medium text-navy-900 bg-navy-50 hover:bg-navy-100 rounded-lg whitespace-nowrap"
                      >
                        Roster ({ev.registeredCount})
                      </button>

                      {ev.status !== 'published' ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickStatusChange(ev, 'published')
                          }
                          className="px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg whitespace-nowrap"
                        >
                          Publish
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleQuickStatusChange(ev, 'closed')}
                          className="px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg whitespace-nowrap"
                        >
                          Close Reg.
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditEventModal(ev)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>

                      {ev.registeredCount === 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setConfirmDeleteEvent(ev);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      ) : (
                        <span className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap">
                          Close instead of deleting
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REGISTRATIONS TAB */}
      {activeTab === 'registrations' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-4">
                <select
                  aria-label="Filter registrations by event"
                  value={selectedEventIdFilter}
                  onChange={(e) => setSelectedEventIdFilter(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                >
                  <option value="all">All My Events</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({ev.registeredCount}/{ev.capacity})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  aria-label="Filter registrations by status"
                  value={regStatusFilter}
                  onChange={(e) =>
                    setRegStatusFilter(
                      e.target.value as 'all' | 'confirmed' | 'cancelled'
                    )
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                >
                  <option value="confirmed">Confirmed Only</option>
                  <option value="cancelled">Cancelled Only</option>
                  <option value="all">All Statuses</option>
                </select>
              </div>

              <div className="md:col-span-3 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={regSearch}
                  onChange={(e) => setRegSearch(e.target.value)}
                  placeholder="Search student or roll no..."
                  className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div className="md:col-span-2 flex justify-end">
                <button
                  type="button"
                  disabled={filteredRegistrations.length === 0}
                  onClick={handleExportCsv}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-navy-900 hover:bg-navy-800 disabled:opacity-40 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredRegistrations.length === 0 ? (
              <div className="p-10 text-center">
                <h3 className="text-base font-semibold text-slate-900 mb-1">
                  No registrations match your filter
                </h3>
                <p className="text-sm text-slate-600">
                  Confirmed and cancelled student entries for your selected event will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50">
                      <th className="py-3.5 px-5">Student</th>
                      <th className="py-3.5 px-4">Roll No.</th>
                      <th className="py-3.5 px-4">Department &amp; Year</th>
                      <th className="py-3.5 px-4">Event</th>
                      <th className="py-3.5 px-4">Notes</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-5 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredRegistrations.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5">
                          <div className="font-medium text-slate-900">
                            {r.studentName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {r.studentEmail}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-700">
                          {r.studentCampusId}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{r.studentDepartment}</div>
                          <div className="text-slate-400">{r.studentYear}</div>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-800">
                          {r.eventTitle}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                          {r.notes || '—'}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          <span
                            className={
                              r.status === 'confirmed'
                                ? 'text-emerald-700'
                                : 'text-red-700'
                            }
                          >
                            {r.status === 'confirmed'
                              ? 'Confirmed'
                              : 'Cancelled'}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right text-xs font-mono tabular-nums text-slate-500">
                          {formatTimestamp(r.registeredAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ANNOUNCEMENTS TAB */}
      {activeTab === 'announcements' && (
        <AnnouncementsView
          profile={profile}
          announcements={announcements}
          events={events}
          canManage={true}
        />
      )}

      {/* PROFILE TAB */}
      {activeTab === 'profile' && (
        <ProfileView profile={profile} onProfileUpdated={onProfileUpdated} />
      )}

      {/* EDIT EVENT MODAL */}
      {editingEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-event-title"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-5">
              <h2
                id="edit-event-title"
                className="text-lg font-bold text-slate-900"
              >
                Edit Event
              </h2>
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                aria-label="Close edit event modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEventEdit} className="space-y-4">
              <div>
                <label
                  htmlFor="edit-title"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Event Title
                </label>
                <input
                  id="edit-title"
                  type="text"
                  required
                  maxLength={120}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="edit-cat"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="edit-cat"
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as EventCategory)
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-type"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Event Type
                  </label>
                  <select
                    id="edit-type"
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as EventType)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-status"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="edit-status"
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as EventStatus)
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="edit-date"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Date
                  </label>
                  <input
                    id="edit-date"
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-time"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Time
                  </label>
                  <input
                    id="edit-time"
                    type="time"
                    required
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-deadline"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Reg. Deadline
                  </label>
                  <input
                    id="edit-deadline"
                    type="date"
                    required
                    value={editDeadline}
                    onChange={(e) => setEditDeadline(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="edit-venue"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Venue
                  </label>
                  <input
                    id="edit-venue"
                    type="text"
                    required
                    maxLength={120}
                    value={editVenue}
                    onChange={(e) => setEditVenue(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-capacity"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Capacity (min {editingEvent.registeredCount})
                  </label>
                  <input
                    id="edit-capacity"
                    type="number"
                    required
                    min={Math.max(1, editingEvent.registeredCount)}
                    max={5000}
                    value={editCapacity}
                    onChange={(e) => setEditCapacity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-desc"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Description
                </label>
                <textarea
                  id="edit-desc"
                  required
                  rows={4}
                  maxLength={2000}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {editError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {editError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingEvent(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="px-5 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg"
                >
                  {editBusy ? 'Saving...' : 'Save Event Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE EVENT CONFIRMATION MODAL */}
      {confirmDeleteEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-event-title"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6">
            <h2
              id="delete-event-title"
              className="text-lg font-bold text-slate-900 mb-2"
            >
              Delete Event?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              Deleting <strong>{confirmDeleteEvent.title}</strong> will permanently remove this event. This action cannot be undone.
            </p>
            {deleteError && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
              >
                {deleteError}
              </div>
            )}
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteEvent(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg"
              >
                {deleteBusy ? 'Deleting...' : 'Delete Event'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
