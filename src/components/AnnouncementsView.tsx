import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Megaphone,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  createAnnouncement,
  deleteAnnouncement,
  updateAnnouncement,
} from '../services/campusService';
import {
  ANNOUNCEMENT_CATEGORIES,
  formatTimestamp,
  validateAnnouncementInput,
  type Announcement,
  type AnnouncementCategory,
  type AnnouncementPriority,
  type CampusEvent,
  type UserProfile,
} from '../types/campus';

interface AnnouncementsViewProps {
  profile: UserProfile;
  announcements: Announcement[];
  events?: CampusEvent[];
  canManage: boolean;
}

export function AnnouncementsView({
  profile,
  announcements,
  events = [],
  canManage,
}: AnnouncementsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | AnnouncementCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('Competition Prizes');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [relatedEventId, setRelatedEventId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredAnnouncements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return announcements.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.relatedEventTitle.toLowerCase().includes(q)
      );
    });
  }, [announcements, categoryFilter, searchQuery]);

  function openCreateModal() {
    setEditingAnnouncement(null);
    setTitle('');
    setContent('');
    setCategory('Competition Prizes');
    setPriority('normal');
    setRelatedEventId('');
    setFormError(null);
    setComposerOpen(true);
  }

  function openEditModal(item: Announcement) {
    setEditingAnnouncement(item);
    setTitle(item.title);
    setContent(item.content);
    setCategory(item.category);
    setPriority(item.priority);
    setRelatedEventId(item.relatedEventId);
    setFormError(null);
    setComposerOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const err = validateAnnouncementInput({ title, content });
    if (err) {
      setFormError(err);
      return;
    }

    const linkedEvent = events.find((ev) => ev.id === relatedEventId);
    const payload = {
      title,
      content,
      category,
      priority,
      relatedEventId: linkedEvent ? linkedEvent.id : '',
      relatedEventTitle: linkedEvent ? linkedEvent.title : '',
    };

    setSubmitting(true);
    try {
      if (editingAnnouncement) {
        await updateAnnouncement(editingAnnouncement.id, profile, payload);
      } else {
        await createAnnouncement(profile, payload);
      }
      setComposerOpen(false);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Failed to publish announcement.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await deleteAnnouncement(id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search announcements, prizes, or events..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Publish Announcement</span>
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {(['All', ...ANNOUNCEMENT_CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-navy-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Announcements List */}
      {filteredAnnouncements.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="w-11 h-11 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center mx-auto mb-3">
            <Megaphone className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            No announcements found
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {searchQuery || categoryFilter !== 'All'
              ? 'Try clearing your filters or searching with different keywords.'
              : canManage
                ? 'Publish your first campus announcement for competition prizes, cultural events, freshers, farewell, or annual day.'
                : 'Official notices from faculty coordinators will appear here once published.'}
          </p>
          {canManage && !searchQuery && categoryFilter === 'All' && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-semibold rounded-lg hover:bg-navy-800"
            >
              <Plus className="w-4 h-4" />
              Publish First Announcement
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAnnouncements.map((item) => {
            const isOwner = canManage && item.authorId === profile.uid;
            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
                      <span className="font-semibold text-navy-800">
                        {item.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatTimestamp(item.createdAt)}
                      </span>
                      {item.priority === 'important' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Important Notice
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900">
                      {item.title}
                    </h3>
                  </div>

                  {isOwner && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDelete(item.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {deletingId === item.id ? 'Deleting...' : 'Delete'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line mb-4">
                  {item.content}
                </p>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Published by <strong className="text-slate-700">{item.authorName}</strong> ·{' '}
                    {item.authorDepartment}
                  </span>
                  {item.relatedEventTitle && (
                    <span className="text-navy-800 font-medium">
                      Related Event: {item.relatedEventTitle}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Faculty Announcement Composer Modal */}
      {composerOpen && canManage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ann-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-5">
              <h2
                id="ann-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingAnnouncement
                  ? 'Edit Announcement'
                  : 'Publish Campus Announcement'}
              </h2>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close announcement modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label
                  htmlFor="ann-title"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Headline
                </label>
                <input
                  id="ann-title"
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Inter-Department Hackathon Winners & Prize Distribution"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ann-category"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Announcement Category
                  </label>
                  <select
                    id="ann-category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as AnnouncementCategory)
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                  >
                    {ANNOUNCEMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ann-priority"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Priority Level
                  </label>
                  <select
                    id="ann-priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as AnnouncementPriority)
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                  >
                    <option value="normal">Standard Notice</option>
                    <option value="important">Important Notice</option>
                  </select>
                </div>
              </div>

              {events.length > 0 && (
                <div>
                  <label
                    htmlFor="ann-event"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Link to Event (Optional)
                  </label>
                  <select
                    id="ann-event"
                    value={relatedEventId}
                    onChange={(e) => setRelatedEventId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                  >
                    <option value="">None (General Campus Announcement)</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} ({ev.date})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="ann-content"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Announcement Details
                </label>
                <textarea
                  id="ann-content"
                  required
                  rows={5}
                  maxLength={2500}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Share full details, prize winners, venue timings, or instructions for students..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {formError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg"
                >
                  {submitting
                    ? 'Saving...'
                    : editingAnnouncement
                      ? 'Save Changes'
                      : 'Publish Announcement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
