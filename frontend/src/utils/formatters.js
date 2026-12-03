export const RESOURCE_TYPE_LABELS = {
  CLASSROOM: 'Classroom',
  COMPUTER_LAB: 'Computer Lab',
  SEMINAR_HALL: 'Seminar Hall',
  MEETING_ROOM: 'Meeting Room',
};

export const EQUIPMENT_OPTIONS = [
  { id: 'projector', label: 'Projector' },
  { id: 'workstations', label: 'Workstations' },
  { id: 'whiteboard', label: 'Whiteboard' },
  { id: 'smartboard', label: 'Smartboard' },
  { id: 'microphone', label: 'Microphone' },
  { id: 'audio_system', label: 'Audio System' },
  { id: 'video_conferencing', label: 'Video Conferencing' },
  { id: 'ac', label: 'Air Conditioning' },
  { id: 'tv_display', label: 'TV Display' },
  { id: 'ethernet', label: 'High-Speed Ethernet' },
];

export const STATUS_STYLES = {
  PENDING: {
    bg: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    label: 'Pending Approval',
  },
  CONFIRMED: {
    bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
    label: 'Confirmed',
  },
  REJECTED: {
    bg: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-500',
    label: 'Rejected',
  },
  CANCELLED: {
    bg: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
    label: 'Cancelled',
  },
};

export function formatEquipmentLabel(tag) {
  const found = EQUIPMENT_OPTIONS.find((e) => e.id === tag);
  if (found) return found.label;
  return String(tag || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeRange(startIso, endIso) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '—';
  const datePart = start.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const sTime = start.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const eTime = end.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return `${datePart} · ${sTime} – ${eTime}`;
}

export function toDateInputValue(date = new Date()) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const apiErr = err?.response?.data?.error;
  if (apiErr?.details?.length) {
    return `${apiErr.message}: ${apiErr.details.map((d) => d.message).join(', ')}`;
  }
  if (apiErr?.message) return apiErr.message;
  if (err?.response?.status === 500 && !apiErr) {
    return 'Cannot reach the backend API on port 5000 (or database is not connected). Start PostgreSQL and run the backend server.';
  }
  if (err?.message === 'Network Error') {
    return 'Cannot reach the CampusSlot Pro API server. Ensure the backend is running on port 5000.';
  }
  return err?.message || fallback;
}
