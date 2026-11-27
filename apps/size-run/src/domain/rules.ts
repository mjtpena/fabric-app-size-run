import type { GroupOrder, OrderLine, OrderStatus, PriceBreak, SizeCode } from '../model';
import {
  CHI_CRITICAL,
  LATE_JOINER_WINDOW_DAYS,
  MAX_QTY_PER_PERSON,
  MIN_FOR_CHI,
  REFERENCE_CURVE,
  SIZES,
  SIZE_LABEL,
  SLACK_BUSINESS_DAYS,
} from './config';

export interface NextBreakInfo {
  minQty: number;
  unitsNeeded: number;
  unitPrice: number;
  nextPerHead: number;
  savingPerHead: number;
}

export interface TierPriceResult {
  total: number;
  unitPrice: number;
  perHead: number;
  totalCost: number;
  activeBreak: PriceBreak | null;
  sortedBreaks: PriceBreak[];
  nextBreak: NextBreakInfo | null;
}

/** Rule 1: Tier price + next price break saving. */
export function computeTierPrice(
  total: number,
  breaks: PriceBreak[],
  setupFee: number,
): TierPriceResult {
  const sorted = [...breaks].sort((a, b) => a.minQty - b.minQty);
  if (sorted.length === 0) {
    return {
      total,
      unitPrice: 0,
      perHead: total > 0 ? setupFee / total : 0,
      totalCost: setupFee,
      activeBreak: null,
      sortedBreaks: [],
      nextBreak: null,
    };
  }

  let active: PriceBreak | null = null;
  for (const b of sorted) {
    if (b.minQty <= total) active = b;
  }
  const fallback = sorted[0]!;
  const unitPrice = active ? active.unitPrice : fallback.unitPrice;
  const perHead = total > 0 ? unitPrice + setupFee / total : unitPrice + setupFee;
  const totalCost = total * unitPrice + setupFee;

  const next = sorted.find((b) => b.minQty > total) ?? null;
  let nextBreak: NextBreakInfo | null = null;
  if (next) {
    const unitsNeeded = next.minQty - total;
    const nextPerHead = next.unitPrice + setupFee / next.minQty;
    const savingPerHead = Math.max(0, perHead - nextPerHead);
    nextBreak = {
      minQty: next.minQty,
      unitsNeeded,
      unitPrice: next.unitPrice,
      nextPerHead,
      savingPerHead,
    };
  }

  return {
    total,
    unitPrice,
    perHead,
    totalCost,
    activeBreak: active,
    sortedBreaks: sorted,
    nextBreak,
  };
}

export interface MoqStatus {
  total: number;
  moq: number;
  met: boolean;
  shortfall: number;
  lapsed: boolean;
  effectiveStatus: OrderStatus;
  canPlace: boolean;
}

/** Rule 2: Minimum order check and lapsed-at-close status. */
export function checkMoq(order: GroupOrder, total: number, now: Date): MoqStatus {
  const shortfall = Math.max(0, order.moq - total);
  const met = shortfall === 0;
  const pastClose = now.getTime() >= new Date(order.closesAt).getTime();
  const lapsed = order.status === 'open' && pastClose && !met;
  const effectiveStatus: OrderStatus = lapsed ? 'closed' : order.status;
  const canPlace = met && (order.status === 'open' || order.status === 'closed') && !lapsed;
  return { total, moq: order.moq, met, shortfall, lapsed, effectiveStatus, canPlace };
}

export interface SizeDeviation {
  size: SizeCode;
  label: string;
  observed: number;
  expected: number;
  diff: number;
  contribution: number;
  flagged: boolean;
}

export interface SizeMixAnalysis {
  total: number;
  chiSquare: number;
  unusual: boolean;
  deviations: SizeDeviation[];
  flaggedSizes: SizeDeviation[];
}

/** Aggregate line quantities by size. */
export function countBySize(lines: OrderLine[]): Record<SizeCode, number> {
  const counts: Record<SizeCode, number> = { xs: 0, s: 0, m: 0, l: 0, xl: 0, xxl: 0, xxxl: 0 };
  for (const line of lines) {
    counts[line.size] += line.qty;
  }
  return counts;
}

/** Rule 3: Pearson chi-square test against REFERENCE_CURVE (df = 6, critical = 12.59, min = 20). */
export function analyzeSizeMix(counts: Record<SizeCode, number>): SizeMixAnalysis {
  const total = SIZES.reduce((sum, s) => sum + counts[s], 0);
  if (total === 0) {
    return {
      total: 0,
      chiSquare: 0,
      unusual: false,
      deviations: SIZES.map((s) => ({
        size: s,
        label: SIZE_LABEL[s],
        observed: 0,
        expected: 0,
        diff: 0,
        contribution: 0,
        flagged: false,
      })),
      flaggedSizes: [],
    };
  }

  let chiSquare = 0;
  const raw = SIZES.map((s) => {
    const observed = counts[s];
    const expected = (total * REFERENCE_CURVE[s]) / 100;
    const diff = observed - expected;
    const contribution = expected > 0 ? (diff * diff) / expected : 0;
    chiSquare += contribution;
    return { size: s, label: SIZE_LABEL[s], observed, expected, diff, contribution };
  });

  const unusual = total >= MIN_FOR_CHI && chiSquare >= CHI_CRITICAL;
  const deviations: SizeDeviation[] = raw.map((d) => ({
    ...d,
    flagged: unusual && (d.contribution >= 2.5 || Math.abs(d.diff) >= 2.5),
  }));

  // If unusual is true but no single cell crossed 2.5, flag the top contributor.
  if (unusual && !deviations.some((d) => d.flagged)) {
    const top = [...deviations].sort((a, b) => b.contribution - a.contribution)[0];
    if (top) top.flagged = true;
  }

  const flaggedSizes = [...deviations]
    .filter((d) => d.flagged)
    .sort((a, b) => b.contribution - a.contribution);

  return { total, chiSquare, unusual, deviations, flaggedSizes };
}

export interface SpareAllocation {
  totalSpares: number;
  bySize: Record<SizeCode, number>;
}

/** Rule 4: Spare units = ceil(total * bufferPct / 100), distributed via largest-remainder on REFERENCE_CURVE. */
export function allocateSpares(total: number, bufferPct: number): SpareAllocation {
  const bySize: Record<SizeCode, number> = { xs: 0, s: 0, m: 0, l: 0, xl: 0, xxl: 0, xxxl: 0 };
  if (total <= 0 || bufferPct <= 0) {
    return { totalSpares: 0, bySize };
  }
  const totalSpares = Math.ceil((total * bufferPct) / 100);
  const quotas = SIZES.map((size) => {
    const exact = (totalSpares * REFERENCE_CURVE[size]) / 100;
    const floor = Math.floor(exact);
    return { size, floor, remainder: exact - floor, share: REFERENCE_CURVE[size] };
  });

  let assigned = 0;
  for (const q of quotas) {
    bySize[q.size] = q.floor;
    assigned += q.floor;
  }

  const left = totalSpares - assigned;
  const ranked = [...quotas].sort((a, b) => {
    if (Math.abs(b.remainder - a.remainder) > 1e-9) return b.remainder - a.remainder;
    return b.share - a.share;
  });
  for (let i = 0; i < left; i++) {
    bySize[ranked[i]!.size] += 1;
  }

  return { totalSpares, bySize };
}

/** Subtract business days (Mon-Fri) in UTC to keep date math deterministic across timezones. */
export function subBusinessDays(date: Date, businessDays: number): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  let remaining = Math.max(0, Math.floor(businessDays));
  while (remaining > 0) {
    d.setUTCDate(d.getUTCDate() - 1);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      remaining -= 1;
    }
  }
  return d;
}

export interface ScheduleAnalysis {
  lastOrderDate: Date;
  totalLeadBusinessDays: number;
  closesAfterLastOrder: boolean;
  daysToLastOrder: number;
  isLocked: boolean;
}

/** Rule 5: Backward last-order date and lock check. */
export function computeSchedule(order: GroupOrder, now: Date): ScheduleAnalysis {
  const eventDate = new Date(order.eventDate);
  const closesAt = new Date(order.closesAt);
  const totalLeadBusinessDays = order.shippingDays + order.productionDays + SLACK_BUSINESS_DAYS;
  const lastOrderDate = subBusinessDays(eventDate, totalLeadBusinessDays);

  const closesUtc = Date.UTC(closesAt.getUTCFullYear(), closesAt.getUTCMonth(), closesAt.getUTCDate());
  const lastUtc = Date.UTC(lastOrderDate.getUTCFullYear(), lastOrderDate.getUTCMonth(), lastOrderDate.getUTCDate());
  const nowUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  const closesAfterLastOrder = closesUtc > lastUtc;
  const daysToLastOrder = Math.ceil((lastUtc - nowUtc) / 86_400_000);
  const isLocked = order.status !== 'open' || now.getTime() >= closesAt.getTime();

  return {
    lastOrderDate,
    totalLeadBusinessDays,
    closesAfterLastOrder,
    daysToLastOrder,
    isLocked,
  };
}

/** Validate a line quantity against MAX_QTY_PER_PERSON. */
export function validateLineQty(qty: number): string | null {
  if (!Number.isInteger(qty) || qty < 1) return 'Quantity must be at least 1.';
  if (qty > MAX_QTY_PER_PERSON) return `At most ${MAX_QTY_PER_PERSON} units per person per size.`;
  return null;
}

/** Identify late joiners (lines created within LATE_JOINER_WINDOW_DAYS of closesAt). */
export function isLateJoiner(line: OrderLine, closesAtIso: string): boolean {
  const closeMs = new Date(closesAtIso).getTime();
  const createdMs = new Date(line.createdAt).getTime();
  return closeMs - createdMs <= LATE_JOINER_WINDOW_DAYS * 86_400_000;
}

/** Build a CSV supplier order sheet for the Cutting table. */
export function buildOrderSheetCsv(
  order: GroupOrder,
  counts: Record<SizeCode, number>,
  spares: SpareAllocation,
  tier: TierPriceResult,
): string {
  const header = ['Order', 'Supplier', 'Size', 'Sign-ups', 'Spares', 'Order Qty', 'Unit Price', 'Line Total'];
  const rows = SIZES.map((s) => {
    const qty = counts[s];
    const sp = spares.bySize[s];
    const total = qty + sp;
    return [
      `"${order.name.replace(/"/g, '""')}"`,
      `"${order.supplier.replace(/"/g, '""')}"`,
      SIZE_LABEL[s],
      String(qty),
      String(sp),
      String(total),
      tier.unitPrice.toFixed(2),
      (total * tier.unitPrice).toFixed(2),
    ].join(',');
  });
  const grandQty = SIZES.reduce((sum, s) => sum + counts[s] + spares.bySize[s], 0);
  const totalRow = [
    '"TOTAL (+ setup fee)"',
    '""',
    'ALL',
    String(tier.total),
    String(spares.totalSpares),
    String(grandQty),
    tier.perHead.toFixed(2),
    (grandQty * tier.unitPrice + order.setupFee).toFixed(2),
  ].join(',');
  return [header.join(','), ...rows, totalRow].join('\n');
}

/** Format a UTC date as "Wed 2 Dec". */
export function formatShortDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
