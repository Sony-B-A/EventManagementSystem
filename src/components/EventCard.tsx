import { useState } from 'react';
import {
  Award,
  Calendar,
  Clock,
  MapPin,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import {
  CATEGORY_IMAGES,
  formatDisplayDate,
  formatDisplayTime,
  getTodayDateString,
  type CampusEvent,
  type EventCategory,
} from '../types/campus';

interface EventCardProps {
  event: CampusEvent;
  isRegistered?: boolean;
  onSelect: (event: CampusEvent) => void;
  actionLabel?: string;
}

function getCategoryIcon(category: EventCategory) {
  switch (category) {
    case 'Competitions':
      return <Trophy className="w-6 h-6 text-white/90" />;
    case 'Cultural Events':
      return <Sparkles className="w-6 h-6 text-white/90" />;
    case 'Annual Day':
      return <Award className="w-6 h-6 text-white/90" />;
    default:
      return <Calendar className="w-6 h-6 text-white/90" />;
  }
}

export function EventCard({
  event,
  isRegistered = false,
  onSelect,
  actionLabel,
}: EventCardProps) {
  const [imgError, setImgError] = useState(false);
  const today = getTodayDateString();
  const seatsLeft = Math.max(0, event.capacity - event.registeredCount);
  const isDeadlinePassed = event.registrationDeadline < today;
  const isPastEvent = event.date < today;
  const isClosed = event.status === 'closed' || isDeadlinePassed || isPastEvent;
  const isFull = seatsLeft === 0;

  let statusText = `${seatsLeft} of ${event.capacity} seats left`;
  let statusColor = 'text-emerald-700';

  if (event.status === 'draft') {
    statusText = 'Draft';
    statusColor = 'text-slate-600';
  } else if (isRegistered) {
    statusText = 'Registered';
    statusColor = 'text-navy-800';
  } else if (event.status === 'closed' || isPastEvent) {
    statusText = 'Closed';
    statusColor = 'text-red-700';
  } else if (isDeadlinePassed) {
    statusText = 'Deadline Passed';
    statusColor = 'text-amber-700';
  } else if (isFull) {
    statusText = 'Seats Full';
    statusColor = 'text-red-700';
  } else if (seatsLeft <= 5) {
    statusText = `Only ${seatsLeft} left`;
    statusColor = 'text-amber-700';
  }

  return (
    <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-colors hover:border-slate-300">
      <div className="relative h-44 bg-navy-900 overflow-hidden">
        {!imgError ? (
          <img
            src={CATEGORY_IMAGES[event.category]}
            alt={`${event.title} — ${event.category}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 flex flex-col items-center justify-center p-4 text-center">
            {getCategoryIcon(event.category)}
            <span className="mt-2 text-xs font-medium text-white/80">
              {event.category}
            </span>
          </div>
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-navy-950/15 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-xs font-medium text-white">
          <span className="truncate">
            {event.category} · {event.eventType}
          </span>
          <span className="font-mono tabular-nums shrink-0">
            {formatDisplayDate(event.date)}
          </span>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-3 mb-2">
          <h3 className="text-base font-semibold text-slate-900 leading-snug line-clamp-2">
            {event.title}
          </h3>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed line-clamp-2 mb-4">
          {event.description}
        </p>

        <div className="space-y-1.5 text-xs text-slate-600 mb-5 mt-auto">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="tabular-nums">
              {formatDisplayTime(event.time)} · Reg. closes{' '}
              {formatDisplayDate(event.registrationDeadline)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className={`font-medium tabular-nums ${statusColor}`}>
              {statusText}
            </span>
          </div>
        </div>

        <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 truncate">
            {event.coordinatorDepartment}
          </span>
          <button
            type="button"
            onClick={() => onSelect(event)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 ${
              isRegistered
                ? 'bg-navy-50 text-navy-900 border border-navy-200 hover:bg-navy-100'
                : isClosed || isFull
                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  : 'bg-navy-900 text-white hover:bg-navy-800'
            }`}
          >
            {actionLabel ??
              (isRegistered
                ? 'View Registration'
                : isClosed || isFull
                  ? 'View Details'
                  : 'View & Register')}
          </button>
        </div>
      </div>
    </article>
  );
}
