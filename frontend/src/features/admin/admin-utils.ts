import { useEffect, useState } from 'react';

export function shortId(value: string | null | undefined) {
  if (!value) return 'Not recorded';
  return value.length > 8 ? value.slice(0, 8) : value;
}

export function formatDecimal(value: number | null | undefined, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '0';
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(value);
}

/** Inventory turnover can be well below 0.1 in short demo windows; keep three of its decimals. */
export function formatTurnover(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value) || value === 0) return '0';
  const magnitude = Math.abs(value);
  if (magnitude < 0.1) return formatDecimal(value, 3);
  return formatDecimal(value, 2);
}

export function prettifyJson(value: string | null) {
  if (!value) return null;
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

export function toDateTimeLocalValue(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`;
}

export function toIsoString(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
