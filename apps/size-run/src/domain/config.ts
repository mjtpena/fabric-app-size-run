import type { SizeCode } from '../model';

export const SIZES: readonly SizeCode[] = ['xs', 's', 'm', 'l', 'xl', 'xxl', 'xxxl'] as const;

export const SIZE_LABEL: Record<SizeCode, string> = {
  xs: 'XS',
  s: 'S',
  m: 'M',
  l: 'L',
  xl: 'XL',
  xxl: 'XXL',
  xxxl: 'XXXL',
};

/** Reference distribution (% of total) for a typical office group merch run. */
export const REFERENCE_CURVE: Record<SizeCode, number> = {
  xs: 3,
  s: 12,
  m: 27,
  l: 28,
  xl: 17,
  xxl: 9,
  xxxl: 4,
};

/** Real garment chest width (cm) for grading nest proportions and Tape size guide. */
export const CHEST_CM: Record<SizeCode, number> = {
  xs: 92,
  s: 98,
  m: 104,
  l: 112,
  xl: 120,
  xxl: 128,
  xxxl: 136,
};

export const LENGTH_CM: Record<SizeCode, number> = {
  xs: 64,
  s: 67,
  m: 70,
  l: 73,
  xl: 76,
  xxl: 79,
  xxxl: 81,
};

/** Pearson chi-square critical value for df = 6 at p < 0.05. */
export const CHI_CRITICAL = 12.59;

/** Minimum total units before chi-square size-mix warnings fire. */
export const MIN_FOR_CHI = 20;

/** Extra business days of slack built into the backward last-order date. */
export const SLACK_BUSINESS_DAYS = 2;

/** Maximum units per person per size line. */
export const MAX_QTY_PER_PERSON = 3;

/** Days before close considered "late joiner" for the late-joiners lens. */
export const LATE_JOINER_WINDOW_DAYS = 3;
