/** A calendar day with no time or time zone attached. `month` is 1-12. */
export type CivilDate = { year: number; month: number; day: number };

export type ZonedParts = CivilDate & { hour: number; minute: number; second: number };

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    // The calendar is pinned: many devices in the region default to the Hijri calendar.
    formatter = new Intl.DateTimeFormat('en-US-u-ca-gregory', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Wall-clock parts of an instant, in `timeZone` or in the device zone when omitted. */
export function getZonedParts(date: Date, timeZone?: string): ZonedParts {
  if (!timeZone) {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
    };
  }
  const values: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(date)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    // Some engines print midnight as 24 even with hourCycle h23.
    hour: values.hour % 24,
    minute: values.minute,
    second: values.second,
  };
}

export function civilDateOf(date: Date, timeZone?: string): CivilDate {
  const { year, month, day } = getZonedParts(date, timeZone);
  return { year, month, day };
}

export function addDays(date: CivilDate, amount: number): CivilDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + amount));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/** Local noon of the given day. Noon keeps the calendar day stable across DST changes. */
export function toDeviceDate(date: CivilDate): Date {
  return new Date(date.year, date.month - 1, date.day, 12);
}

/** 0 = Sunday. */
export function weekdayOf(date: CivilDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

export function dateKey(date: CivilDate): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`;
}

export function isSameDay(a: CivilDate, b: CivilDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}
