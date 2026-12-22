import { describe, expect, it } from 'vitest';
import { formatNumber, formatPercent, formatVnd, humanize } from './format';

describe('storefront formatting', () => {
  it('formats VND prices with grouped digits and the dong suffix', () => {
    expect(formatVnd(250000)).toBe('250.000 đ');
    expect(formatVnd(0)).toBe('0 đ');
    expect(formatVnd(null)).toBe('0 đ');
  });

  it('formats counts and percentages without locale surprises', () => {
    expect(formatNumber(1500)).toBe('1.500');
    expect(formatPercent(12.345)).toBe('12.35%');
  });

  it('humanizes enum labels used in badges and tables', () => {
    expect(humanize('BANK_TRANSFER_QR')).toBe('Bank Transfer Qr');
    expect(humanize('AWAITING_MANAGER')).toBe('Awaiting Manager');
  });
});
