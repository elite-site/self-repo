export interface EventRegistration {
  id: string;
  eventId: string;
  studentId?: string;
  status: string;
  registeredAt?: string;
  createdAt?: string;
  teamId?: string | null;
  team?: {
    id: string;
    name: string;
    status?: string;
  } | null;
  event?: Event;
}

export function isActiveRegistration(status?: string | null): boolean {
  if (!status) return false;
  const s = status.toUpperCase();
  return s === 'PENDING' || s === 'CONFIRMED' || s === 'REGISTERED' || s === 'WAITLISTED' || s === 'ACTIVE';
}

export const DEFAULT_TEAM_MIN = 2;
export const DEFAULT_TEAM_MAX = 6;

export type EventStatus =
  | 'DRAFT'
  | 'OPEN'
  | 'CLOSED'
  | 'ARCHIVED'
  | 'PUBLISHED'
  | 'Ended'
  | (string & {});

export interface Event {
  id: string;
  title: string;
  name?: string;
  description?: string;
  date?: string;
  startDate?: string;
  deadline?: string | null;
  registrationStart?: string | null;
  registrationEnd?: string | null;
  type?: string;
  eligibility?: string;
  status?: EventStatus;
  isPast?: boolean;
  capacity?: number | null;
  registeredCount?: number;
  isEligible?: boolean;
  ineligibilityReason?: string | null;
  year?: number;
  teamEnabled?: boolean;
  teamMin?: number;
  teamMax?: number;
  maxTeamSize?: number;
  minTeamSize?: number;
  registrationFields?: Array<{
    id: string;
    label: string;
    type?: string;
    fieldType?: string;
    required?: boolean;
    isRequired?: boolean;
    options?: string[];
  }>;
}

export interface EventStateClassification {
  isOpenForRegistration: boolean;
  badgeLabel: 'Open' | 'Deadline Passed' | 'Full' | 'Closed';
  reason?: string;
}

export function classifyEventState(
  event: Event,
  now: number = Date.now(),
): EventStateClassification {
  const status = event.status?.toUpperCase();
  if (
    status === 'CLOSED' ||
    status === 'ARCHIVED' ||
    status === 'DRAFT' ||
    status === 'ENDED' ||
    event.isPast === true
  ) {
    return {
      isOpenForRegistration: false,
      badgeLabel: 'Closed',
      reason:
        status === 'DRAFT'
          ? 'This event is not yet open for registration.'
          : 'Registrations are closed for this event.',
    };
  }

  if (event.registrationStart) {
    const startTs = Date.parse(event.registrationStart);
    if (!Number.isNaN(startTs) && startTs > now) {
      return {
        isOpenForRegistration: false,
        badgeLabel: 'Closed',
        reason: 'Registration window has not started yet.',
      };
    }
  }

  const deadlineValue =
    event.registrationEnd !== undefined ? event.registrationEnd : event.deadline;
  if (deadlineValue) {
    const deadlineTs = Date.parse(deadlineValue);
    if (!Number.isNaN(deadlineTs) && deadlineTs < now) {
      return {
        isOpenForRegistration: false,
        badgeLabel: 'Deadline Passed',
        reason: 'The registration deadline for this event has passed.',
      };
    }
  }

  if (
    typeof event.capacity === 'number' &&
    typeof event.registeredCount === 'number' &&
    event.registeredCount >= event.capacity
  ) {
    return {
      isOpenForRegistration: false,
      badgeLabel: 'Full',
      reason: 'This event has reached full registration capacity.',
    };
  }

  if (event.isEligible === false) {
    return {
      isOpenForRegistration: false,
      badgeLabel: 'Closed',
      reason: event.ineligibilityReason || 'You are not eligible to register for this event.',
    };
  }

  return {
    isOpenForRegistration: true,
    badgeLabel: 'Open',
  };
}

function getEventSortTimestamp(event: Event): number | null {
  const raw = event.startDate || event.date || event.registrationEnd || event.deadline;
  if (!raw) return null;
  const ts = Date.parse(raw);
  return Number.isNaN(ts) ? null : ts;
}

export function sortEvents(events: Event[], now: number = Date.now()): Event[] {
  return [...events].sort((a, b) => {
    const openA = classifyEventState(a, now).isOpenForRegistration;
    const openB = classifyEventState(b, now).isOpenForRegistration;
    if (openA !== openB) return openA ? -1 : 1;

    const timeA = getEventSortTimestamp(a);
    const timeB = getEventSortTimestamp(b);
    if (timeA === null && timeB === null) return a.title.localeCompare(b.title);
    if (timeA === null) return 1;
    if (timeB === null) return -1;
    return openA ? timeA - timeB : timeB - timeA;
  });
}

export type PublicEventDetail = Event;
