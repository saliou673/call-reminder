import { RecurrenceRule } from '../types';

const FR_DAYS = [
  'dimanche',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
];

function nextWeekday(from: Date, dayOfWeek: number): Date {
  const result = new Date(from);
  const diff = (dayOfWeek - from.getDay() + 7) % 7 || 7;
  result.setDate(result.getDate() + diff);
  return result;
}

function applyTime(date: Date, hour: number, minute: number): Date {
  const result = new Date(date);
  result.setHours(hour, minute, 0, 0);
  return result;
}

export function computeNextOccurrence(rule: RecurrenceRule): Date {
  const now = new Date();
  const { hour, minute } = rule.time;

  switch (rule.type) {
    case 'weekly':
    case 'custom': {
      const days = rule.daysOfWeek ?? [];
      if (days.length === 0) {
        const next = new Date(now);
        next.setDate(next.getDate() + 7);
        return applyTime(next, hour, minute);
      }
      const candidates = days.map((d) => applyTime(nextWeekday(now, d), hour, minute));
      // Filter out past times (if today is one of the days but the time already passed, it's already shifted to +7 days)
      return candidates.reduce((earliest, c) => (c < earliest ? c : earliest));
    }

    case 'interval': {
      const days = rule.intervalDays ?? 1;
      const next = new Date(now);
      next.setDate(next.getDate() + days);
      return applyTime(next, hour, minute);
    }

    case 'monthly': {
      const dom = rule.dayOfMonth ?? 1;
      const next = new Date(now.getFullYear(), now.getMonth(), dom);
      applyTime(next, hour, minute);
      if (next <= now) {
        next.setMonth(next.getMonth() + 1);
      }
      return applyTime(next, hour, minute);
    }
  }
}

function padTime(hour: number, minute: number): string {
  return `${hour}h${minute.toString().padStart(2, '0')}`;
}

export function getRecurrenceLabel(rule: RecurrenceRule): string {
  const time = padTime(rule.time.hour, rule.time.minute);

  switch (rule.type) {
    case 'weekly': {
      const days = rule.daysOfWeek ?? [];
      if (days.length === 0) return `Chaque semaine à ${time}`;
      if (days.length === 1) return `Chaque ${FR_DAYS[days[0]]} à ${time}`;
      const dayLabels = days.map((d) => FR_DAYS[d]).join(', ');
      return `Chaque ${dayLabels} à ${time}`;
    }

    case 'interval': {
      const n = rule.intervalDays ?? 1;
      if (n === 1) return `Tous les jours à ${time}`;
      return `Tous les ${n} jours à ${time}`;
    }

    case 'monthly': {
      const dom = rule.dayOfMonth ?? 1;
      return `Le ${dom} de chaque mois à ${time}`;
    }

    case 'custom': {
      const days = rule.daysOfWeek ?? [];
      if (days.length === 0) return `Personnalisé à ${time}`;
      const dayLabels = days.map((d) => FR_DAYS[d]).join(', ');
      return `${dayLabels} à ${time}`;
    }
  }
}
