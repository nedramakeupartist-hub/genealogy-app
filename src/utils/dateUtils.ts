import { DateInfo } from '../types/person';

export function formatDate(dateInfo: DateInfo | undefined): string {
  if (!dateInfo) return '';

  if (dateInfo.date) {
    try {
      const date = new Date(dateInfo.date);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return dateInfo.date;
    }
  }

  if (dateInfo.year) {
    const prefix = dateInfo.approximate ? 'c. ' : '';
    if (dateInfo.month && dateInfo.day) {
      return `${prefix}${dateInfo.month}/${dateInfo.day}/${dateInfo.year}`;
    }
    if (dateInfo.month) {
      return `${prefix}${dateInfo.month}/${dateInfo.year}`;
    }
    return `${prefix}${dateInfo.year}`;
  }

  if (dateInfo.beforeDate) {
    return `before ${dateInfo.beforeDate}`;
  }

  if (dateInfo.afterDate) {
    return `after ${dateInfo.afterDate}`;
  }

  return '';
}

export function formatYear(dateInfo: DateInfo | undefined): string {
  if (!dateInfo) return '?';

  if (dateInfo.year) {
    return dateInfo.approximate ? `c. ${dateInfo.year}` : String(dateInfo.year);
  }

  if (dateInfo.date) {
    try {
      return String(new Date(dateInfo.date).getFullYear());
    } catch {
      return '?';
    }
  }

  return '?';
}

export function formatLifespan(
  birthDate: DateInfo | undefined,
  deathDate: DateInfo | undefined,
  isLiving?: boolean
): string {
  const birthYear = formatYear(birthDate);
  const deathYear = isLiving ? 'present' : formatYear(deathDate);

  if (birthYear === '?' && deathYear === '?') {
    return '';
  }

  return `${birthYear} - ${deathYear}`;
}

export function getYearFromDateInfo(dateInfo: DateInfo | undefined): number | undefined {
  if (!dateInfo) return undefined;

  if (dateInfo.year) return dateInfo.year;

  if (dateInfo.date) {
    try {
      return new Date(dateInfo.date).getFullYear();
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export function createDateInfo(
  year?: number,
  month?: number,
  day?: number,
  approximate = false
): DateInfo {
  const dateInfo: DateInfo = {};

  if (year) dateInfo.year = year;
  if (month) dateInfo.month = month;
  if (day) dateInfo.day = day;
  if (approximate) dateInfo.approximate = approximate;

  // Also create ISO date string if we have a complete date
  if (year && month && day) {
    const date = new Date(year, month - 1, day);
    dateInfo.date = date.toISOString().split('T')[0];
  }

  return dateInfo;
}

export function calculateAge(birthDate: DateInfo | undefined, endDate?: DateInfo): number | undefined {
  const birthYear = getYearFromDateInfo(birthDate);
  if (!birthYear) return undefined;

  const endYear = endDate ? getYearFromDateInfo(endDate) : new Date().getFullYear();
  if (!endYear) return undefined;

  return endYear - birthYear;
}

export function formatAgeDisplay(
  birthDate: DateInfo | undefined,
  deathDate: DateInfo | undefined,
  isLiving: boolean
): string {
  const age = calculateAge(birthDate, isLiving ? undefined : deathDate);
  if (age === undefined) return '';
  return isLiving ? `Age: ${age}` : `Lived: ${age} years`;
}
