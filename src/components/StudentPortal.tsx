import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Home,
  MapPin,
  Megaphone,
  Search,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  cancelStudentRegistration,
  registerStudentForEvent,
  subscribeAnnouncements,
  subscribePublishedEvents,
  subscribeStudentRegistrations,
  updateRegistrationNotes,
} from '../services/campusService';
import {
  CATEGORY_IMAGES,
  EVENT_CATEGORIES,
  EVENT_TYPES,
  formatDisplayDate,
  formatDisplayTime,
  formatTimestamp,
  getTodayDateString,
  HERO_CAMPUS_IMAGE,
  type Announcement,
  type CampusEvent,
  type EventCategory,
  type EventRegistration,
  type EventType,
  type UserProfile,
} from '../types/campus';
import { AnnouncementsView } from './AnnouncementsView';
import { EventCard } from './EventCard';
import { PortalShell, type NavItem } from './PortalShell';
import { ProfileView } from './ProfileView';

type StudentTab = 'home' | 'explore' | 'registrations' | 'announcements' | 'profile';
type DateFilter = 'upcoming' | 'week' | 'month' | 'all' | 'custom';
type RegStatusFilter = 'all' | 'open' | 'registered' | 'closed';

interface StudentPortalProps {
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
}

export function StudentPortal({
  profile,
  onProfileUpdated,
}: StudentPortalProps) {
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [heroImgError, setHeroImgError] = useState(false);

  // Explore Events filters (upcoming shown by default)
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | EventCategory>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | EventType>('All');
  const [dateFilter, setDateFilter] = useState<DateFilter>('upcoming');
  const [customDate, setCustomDate] = useState('');
  const [regStatusFilter, setRegStatusFilter] = useState<RegStatusFilter>('all');

  // My Registrations filter & editing
  const [myRegTab, setMyRegTab] = useState<'all' | 'confirmed' | 'cancelled'>('all');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotesText, setEditingNotesText] = useState('');
  const [notesSaving, setNotesSaving] = useState(false);

  // Event Detail / Registration Modal
  const [selectedEvent, setSelectedEvent] = useState<CampusEvent | null>(null);
  const [regNotes, setRegNotes] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [modalImgError, setModalImgError] = useState(false);

  useEffect(() => {
    const unsubEvents = subscribePublishedEvents((data) => {
      setEvents(data);
      setLoadingEvents(false);
    });
    const unsubRegs = subscribeStudentRegistrations(profile.uid, (data) => {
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

  const registrationMap = useMemo(() => {
    const map = new Map<string, EventRegistration>();
    registrations.forEach((r) => map.set(r.eventId, r));
    return map;
  }, [registrations]);

  const confirmedRegistrations = useMemo(
    () => registrations.filter((r) => r.status === 'confirmed'),
    [registrations]
  );

  const today = getTodayDateString();

  const upcomingEvents = useMemo(
    () => events.filter((ev) => ev.date >= today),
    [events, today]
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const nowDate = new Date();
    const weekLater = new Date(nowDate);
    weekLater.setDate(nowDate.getDate() + 7);
    const weekStr = weekLater.toISOString().slice(0, 10);
    const monthLater = new Date(nowDate);
    monthLater.setMonth(nowDate.getMonth() + 1);
    const monthStr = monthLater.toISOString().slice(0, 10);

    return events.filter((ev) => {
      if (categoryFilter !== 'All' && ev.category !== categoryFilter) {
        return false;
      }
      if (typeFilter !== 'All' && ev.eventType !== typeFilter) {
        return false;
      }
      if (dateFilter === 'upcoming' && ev.date < today) return false;
      if (dateFilter === 'week' && (ev.date < today || ev.date > weekStr))
        return false;
      if (dateFilter === 'month' && (ev.date < today || ev.date > monthStr))
        return false;
      if (dateFilter === 'custom' && customDate && ev.date !== customDate)
        return false;

      const reg = registrationMap.get(ev.id);
      const isConfirmed = reg?.status === 'confirmed';
      const isClosedOrFull =
        ev.status !== 'published' ||
        ev.registrationDeadline < today ||
        ev.date < today ||
        ev.registeredCount >= ev.capacity;

      if (regStatusFilter === 'registered' && !isConfirmed) return false;
      if (regStatusFilter === 'open' && (isConfirmed || isClosedOrFull))
        return false;
      if (regStatusFilter === 'closed' && !isClosedOrFull) return false;

      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q) ||
        ev.coordinatorDepartment.toLowerCase().includes(q)
      );
    });
  }, [
    events,
    searchQuery,
    categoryFilter,
    typeFilter,
    dateFilter,
    customDate,
    regStatusFilter,
    registrationMap,
    today,
  ]);

  const filteredMyRegistrations = useMemo(() => {
    if (myRegTab === 'all') return registrations;
    return registrations.filter((r) => r.status === myRegTab);
  }, [registrations, myRegTab]);

  // Keep selectedEvent synchronized with live snapshot updates
  const liveSelectedEvent = useMemo(() => {
    if (!selectedEvent) return null;
    return events.find((e) => e.id === selectedEvent.id) ?? selectedEvent;
  }, [events, selectedEvent]);

  const selectedRegistration = liveSelectedEvent
    ? registrationMap.get(liveSelectedEvent.id)
    : undefined;

  function openEventModal(ev: CampusEvent) {
    setSelectedEvent(ev);
    const existing = registrationMap.get(ev.id);
    setRegNotes(existing?.notes ?? '');
    setActionError(null);
    setActionSuccess(null);
    setModalImgError(false);
  }

  async function handleRegister() {
    if (!liveSelectedEvent) return;
    setActionError(null);
    setActionSuccess(null);
    setActionBusy(true);
    try {
      await registerStudentForEvent(liveSelectedEvent.id, profile, regNotes);
      setActionSuccess('Registration confirmed. Your seat is reserved.');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to complete registration.'
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCancelRegistration(reg: EventRegistration) {
    setActionError(null);
    setActionSuccess(null);
    setActionBusy(true);
    try {
      await cancelStudentRegistration(reg);
      setActionSuccess('Your registration has been cancelled and seat released.');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to cancel registration.'
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSaveNotes(regId: string) {
    setNotesSaving(true);
    try {
      await updateRegistrationNotes(regId, editingNotesText);
      setEditingNotesId(null);
    } finally {
      setNotesSaving(false);
    }
  }

  const navItems: NavItem[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-4 h-4" /> },
    {
      id: 'explore',
      label: 'Explore Events',
      icon: <Compass className="w-4 h-4" />,
    },
    {
      id: 'registrations',
      label: 'My Registrations',
      icon: <ClipboardCheck className="w-4 h-4" />,
    },
    {
      id: 'announcements',
      label: 'Announcements',
      icon: <Megaphone className="w-4 h-4" />,
    },
    { id: 'profile', label: 'My Profile', icon: <User className="w-4 h-4" /> },
  ];

  const pageHeaders: Record<StudentTab, { title: string; subtitle: string }> = {
    home: {
      title: `Welcome, ${profile.displayName.split(' ')[0]}`,
      subtitle: `${profile.department} · ${profile.academicYear} · ${profile.campusId}`,
    },
    explore: {
      title: 'Explore Events',
      subtitle:
        'Discover upcoming competitions, cultural nights, annual day ceremonies, and campus workshops.',
    },
    registrations: {
      title: 'My Registrations',
      subtitle:
        'Track your confirmed seats, update participation notes, or manage cancellations.',
    },
    announcements: {
      title: 'Campus Announcements',
      subtitle:
        'Official notices on competition prizes, cultural festivals, freshers, farewell, and annual day.',
    },
    profile: {
      title: 'My Profile',
      subtitle: 'Manage your student identity and department details.',
    },
  };

  return (
    <PortalShell
      profile={profile}
      portalTitle="Student Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as StudentTab)}
      pageTitle={pageHeaders[activeTab].title}
      pageSubtitle={pageHeaders[activeTab].subtitle}
      headerAction={
        activeTab !== 'explore' ? (
          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Browse Events</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : undefined
      }
    >
      {/* HOME TAB */}
      {activeTab === 'home' && (
        <div className="space-y-8">
          {/* Hero Card */}
          <section className="bg-navy-900 text-white rounded-2xl overflow-hidden border border-navy-800 grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-center">
              <p className="text-xs font-medium text-slate-300 mb-2">
                Centralized Campus Hub
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug mb-3 [text-wrap:balance]">
                Discover campus events and register in one place.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed mb-6 max-w-xl">
                Browse verified faculty-coordinated events, check live seat availability, and stay informed on prize announcements and cultural schedules.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('explore')}
                  className="px-4 py-2.5 bg-white text-navy-950 hover:bg-slate-100 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  Explore Upcoming Events
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('announcements')}
                  className="px-4 py-2.5 bg-navy-800 text-white hover:bg-navy-700 border border-navy-700 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  View Announcements
                </button>
              </div>
            </div>
            <div className="lg:col-span-5 relative min-h-[200px] bg-navy-950">
              {!heroImgError ? (
                <img
                  src={HERO_CAMPUS_IMAGE}
                  alt="College campus courtyard"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover lg:absolute lg:inset-0"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-navy-950 to-navy-800" />
              )}
              <div
                className="absolute inset-0 bg-gradient-to-r from-navy-900/60 via-transparent to-transparent"
                aria-hidden="true"
              />
            </div>
          </section>

          {/* Summary Metrics Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">
                Upcoming Events
              </p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {upcomingEvents.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">
                My Confirmed Registrations
              </p>
              <p className="text-2xl font-bold text-navy-900 tabular-nums">
                {confirmedRegistrations.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">
                Campus Announcements
              </p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {announcements.length}
              </p>
            </div>
          </section>

          {/* Upcoming Events Highlight */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-slate-900">
                Upcoming Campus Events
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('explore')}
                className="text-xs font-semibold text-navy-800 hover:text-navy-950 whitespace-nowrap"
              >
                View all events →
              </button>
            </div>

            {loadingEvents ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            ) : upcomingEvents.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                <p className="text-sm text-slate-600">
                  No upcoming events have been published yet. Check back soon for new campus activities.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {upcomingEvents.slice(0, 3).map((ev) => (
                  <EventCard
                    key={ev.id}
                    event={ev}
                    isRegistered={
                      registrationMap.get(ev.id)?.status === 'confirmed'
                    }
                    onSelect={openEventModal}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Recent Announcements */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-slate-900">
                Latest Announcements
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('announcements')}
                className="text-xs font-semibold text-navy-800 hover:text-navy-950 whitespace-nowrap"
              >
                All announcements →
              </button>
            </div>

            {announcements.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                <p className="text-sm text-slate-600">
                  No campus announcements published yet.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {announcements.slice(0, 4).map((ann) => (
                  <div key={ann.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                        <span className="font-semibold text-navy-800">
                          {ann.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTimestamp(ann.createdAt)}
                        </span>
                        {ann.priority === 'important' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-amber-700">
                              Important
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {ann.title}
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                        {ann.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('announcements')}
                      className="text-xs font-semibold text-navy-800 hover:text-navy-950 whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      Read notice
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* EXPLORE EVENTS TAB */}
      {activeTab === 'explore' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events by title, venue, or department..."
                  className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div className="md:col-span-2">
                <select
                  aria-label="Filter by date range"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value as DateFilter)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="week">Next 7 Days</option>
                  <option value="month">Next 30 Days</option>
                  <option value="all">All Dates</option>
                  <option value="custom">Specific Date</option>
                </select>
              </div>

              {dateFilter === 'custom' && (
                <div className="md:col-span-2">
                  <input
                    type="date"
                    aria-label="Select specific event date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                  />
                </div>
              )}

              <div className={dateFilter === 'custom' ? 'md:col-span-3' : 'md:col-span-3'}>
                <select
                  aria-label="Filter by registration status"
                  value={regStatusFilter}
                  onChange={(e) =>
                    setRegStatusFilter(e.target.value as RegStatusFilter)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                >
                  <option value="all">All Statuses</option>
                  <option value="open">Open for Registration</option>
                  <option value="registered">Already Registered</option>
                  <option value="closed">Seats Full / Closed</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  aria-label="Filter by event type"
                  value={typeFilter}
                  onChange={(e) =>
                    setTypeFilter(e.target.value as 'All' | EventType)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                >
                  <option value="All">All Types</option>
                  {EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Filter Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['All', ...EVENT_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      categoryFilter === cat
                        ? 'bg-navy-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                Showing {filteredEvents.length} event
                {filteredEvents.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {loadingEvents ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <div className="w-11 h-11 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center mx-auto mb-3">
                <Calendar className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-1">
                No matching events found
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto mb-4">
                Adjust your category, date, or registration filters to view more campus events.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('All');
                  setTypeFilter('All');
                  setDateFilter('upcoming');
                  setCustomDate('');
                  setRegStatusFilter('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-xs font-semibold text-navy-900 bg-navy-50 hover:bg-navy-100 rounded-lg"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredEvents.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  isRegistered={
                    registrationMap.get(ev.id)?.status === 'confirmed'
                  }
                  onSelect={openEventModal}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* MY REGISTRATIONS TAB */}
      {activeTab === 'registrations' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Registrations' },
                  { id: 'confirmed', label: 'Confirmed' },
                  { id: 'cancelled', label: 'Cancelled' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMyRegTab(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    myRegTab === tab.id
                      ? 'bg-navy-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {filteredMyRegistrations.length} record
              {filteredMyRegistrations.length === 1 ? '' : 's'}
            </span>
          </div>

          {filteredMyRegistrations.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <div className="w-11 h-11 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center mx-auto mb-3">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-1">
                No event registrations yet
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto mb-4">
                Explore upcoming campus events and reserve your seat in one click.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('explore')}
                className="px-4 py-2 bg-navy-900 text-white text-xs font-semibold rounded-lg hover:bg-navy-800"
              >
                Explore Events
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredMyRegistrations.map((reg) => {
                const linkedEvent = events.find((e) => e.id === reg.eventId);
                const isConfirmed = reg.status === 'confirmed';
                const canReconfirm =
                  !isConfirmed &&
                  linkedEvent &&
                  linkedEvent.status === 'published' &&
                  linkedEvent.registrationDeadline >= today &&
                  linkedEvent.registeredCount < linkedEvent.capacity;

                return (
                  <div
                    key={reg.id}
                    className="bg-white border border-slate-200 rounded-xl p-6"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-navy-800">
                            {reg.eventCategory}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              isConfirmed ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {isConfirmed ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            {isConfirmed ? 'Confirmed' : 'Cancelled'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Registered {formatTimestamp(reg.registeredAt)}
                          </span>
                        </div>

                        <h3 className="text-lg font-semibold text-slate-900">
                          {reg.eventTitle}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {formatDisplayDate(reg.eventDate)} at{' '}
                            {formatDisplayTime(reg.eventTime)}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            {reg.eventVenue}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {linkedEvent && (
                          <button
                            type="button"
                            onClick={() => openEventModal(linkedEvent)}
                            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                          >
                            Event Details
                          </button>
                        )}
                        {isConfirmed ? (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleCancelRegistration(reg)}
                            className="px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg whitespace-nowrap"
                          >
                            Cancel Registration
                          </button>
                        ) : (
                          canReconfirm &&
                          linkedEvent && (
                            <button
                              type="button"
                              onClick={() => openEventModal(linkedEvent)}
                              className="px-3.5 py-2 text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg whitespace-nowrap"
                            >
                              Re-register
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {/* Participation Notes */}
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      {editingNotesId === reg.id ? (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            maxLength={300}
                            value={editingNotesText}
                            onChange={(e) => setEditingNotesText(e.target.value)}
                            placeholder="Team members or participation notes..."
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={notesSaving}
                              onClick={() => handleSaveNotes(reg.id)}
                              className="px-3 py-1.5 text-xs font-semibold bg-navy-900 text-white rounded-lg"
                            >
                              {notesSaving ? 'Saving...' : 'Save Note'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingNotesId(null)}
                              className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
                          <span>
                            <strong className="text-slate-700">Notes:</strong>{' '}
                            {reg.notes || 'None provided'}
                          </span>
                          {isConfirmed && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNotesId(reg.id);
                                setEditingNotesText(reg.notes);
                              }}
                              className="text-navy-800 font-semibold hover:underline whitespace-nowrap"
                            >
                              Edit Note
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ANNOUNCEMENTS TAB */}
      {activeTab === 'announcements' && (
        <AnnouncementsView
          profile={profile}
          announcements={announcements}
          canManage={false}
        />
      )}

      {/* PROFILE TAB */}
      {activeTab === 'profile' && (
        <ProfileView profile={profile} onProfileUpdated={onProfileUpdated} />
      )}

      {/* EVENT DETAIL & REGISTRATION MODAL */}
      {liveSelectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-event-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="relative h-52 bg-navy-900">
              {!modalImgError ? (
                <img
                  src={CATEGORY_IMAGES[liveSelectedEvent.category]}
                  alt={liveSelectedEvent.title}
                  referrerPolicy="no-referrer"
                  onError={() => setModalImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-navy-950 to-navy-800" />
              )}
              <div
                className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-navy-950/25 to-transparent"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event details"
                className="absolute top-4 right-4 p-2 rounded-lg bg-navy-950/70 text-white hover:bg-navy-950"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-4 left-6 right-6 text-white">
                <p className="text-xs font-medium text-slate-200 mb-1">
                  {liveSelectedEvent.category} · {liveSelectedEvent.eventType}
                </p>
                <h2
                  id="student-event-modal-title"
                  className="text-xl sm:text-2xl font-bold leading-snug"
                >
                  {liveSelectedEvent.title}
                </h2>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Calendar className="w-4 h-4 text-navy-700 shrink-0" />
                  <span className="tabular-nums">
                    <strong>Date:</strong>{' '}
                    {formatDisplayDate(liveSelectedEvent.date)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Clock className="w-4 h-4 text-navy-700 shrink-0" />
                  <span className="tabular-nums">
                    <strong>Time:</strong>{' '}
                    {formatDisplayTime(liveSelectedEvent.time)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <MapPin className="w-4 h-4 text-navy-700 shrink-0" />
                  <span>
                    <strong>Venue:</strong> {liveSelectedEvent.venue}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-slate-700">
                  <Users className="w-4 h-4 text-navy-700 shrink-0" />
                  <span className="tabular-nums">
                    <strong>Availability:</strong>{' '}
                    {Math.max(
                      0,
                      liveSelectedEvent.capacity -
                        liveSelectedEvent.registeredCount
                    )}{' '}
                    / {liveSelectedEvent.capacity} seats left
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-2">
                  Event Description
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {liveSelectedEvent.description}
                </p>
              </div>

              <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <span>
                  Coordinated by{' '}
                  <strong className="text-slate-800">
                    {liveSelectedEvent.coordinatorName}
                  </strong>{' '}
                  ({liveSelectedEvent.coordinatorDepartment})
                </span>
                <span className="font-mono tabular-nums">
                  Reg. Deadline:{' '}
                  {formatDisplayDate(liveSelectedEvent.registrationDeadline)}
                </span>
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {actionError}
                </div>
              )}

              {actionSuccess && (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{actionSuccess}</span>
                </div>
              )}

              {/* Registration Controls */}
              {selectedRegistration?.status === 'confirmed' ? (
                <div className="p-4 bg-navy-50 border border-navy-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-xs text-navy-900">
                    <p className="font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      You are registered for this event
                    </p>
                    {selectedRegistration.notes && (
                      <p className="mt-1 text-slate-600">
                        Note: {selectedRegistration.notes}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleCancelRegistration(selectedRegistration)}
                    className="px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg whitespace-nowrap shrink-0"
                  >
                    {actionBusy ? 'Updating...' : 'Cancel Registration'}
                  </button>
                </div>
              ) : (
                (() => {
                  const closedByStatus =
                    liveSelectedEvent.status !== 'published';
                  const deadlinePassed =
                    liveSelectedEvent.registrationDeadline < today;
                  const pastEvent = liveSelectedEvent.date < today;
                  const full =
                    liveSelectedEvent.registeredCount >=
                    liveSelectedEvent.capacity;

                  if (closedByStatus || deadlinePassed || pastEvent || full) {
                    return (
                      <div className="p-4 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium">
                        {closedByStatus
                          ? 'Registrations for this event have been closed by the coordinator.'
                          : pastEvent
                            ? 'This event has already taken place.'
                            : deadlinePassed
                              ? 'The registration deadline for this event has passed.'
                              : 'All available seats for this event are currently filled.'}
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-3 pt-2">
                      <div>
                        <label
                          htmlFor="event-reg-notes"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Participation / Team Notes (Optional)
                        </label>
                        <input
                          id="event-reg-notes"
                          type="text"
                          maxLength={300}
                          value={regNotes}
                          onChange={(e) => setRegNotes(e.target.value)}
                          placeholder="e.g., Team name, partner details, or instrument preference"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(null)}
                          className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={handleRegister}
                          className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
                        >
                          {actionBusy
                            ? 'Confirming Seat...'
                            : 'Confirm Registration'}
                        </button>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
