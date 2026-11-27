import { describe, expect, it } from 'vitest';

import type { GroupOrder, PriceBreak, SizeCode } from '../model';
import {
  allocateSpares,
  analyzeSizeMix,
  buildOrderSheetCsv,
  checkMoq,
  computeSchedule,
  computeTierPrice,
  subBusinessDays,
  validateLineQty,
} from './rules';

const BREAKS: PriceBreak[] = [
  { id: 'b1', orderId: 'o1', minQty: 12, unitPrice: 38, organiserSub: 'org' },
  { id: 'b2', orderId: 'o1', minQty: 24, unitPrice: 31, organiserSub: 'org' },
  { id: 'b3', orderId: 'o1', minQty: 48, unitPrice: 26, organiserSub: 'org' },
];

const BASE_ORDER: GroupOrder = {
  id: 'o1',
  name: 'Winter Knit Run',
  supplier: 'North Loom Co',
  status: 'open',
  moq: 24,
  setupFee: 90,
  productionDays: 7,
  shippingDays: 3,
  eventDate: '2026-12-18T00:00:00.000Z',
  closesAt: '2026-12-02T00:00:00.000Z',
  bufferPct: 5,
  organiserSub: 'org',
  organiserName: 'Alex Rivera',
};

describe('Rule 1: Tier price and next break', () => {
  it('AC1: 30 sign-ups with 12@38, 24@31, 48@26 and $90 setup gives $34.00/head and 18 more saves $6.13', () => {
    const res = computeTierPrice(30, BREAKS, 90);
    expect(res.unitPrice).toBe(31);
    expect(res.perHead).toBeCloseTo(34.0, 2);
    expect(res.nextBreak).not.toBeNull();
    expect(res.nextBreak!.unitsNeeded).toBe(18);
    expect(res.nextBreak!.nextPerHead).toBeCloseTo(27.875, 3);
    expect(Number(res.nextBreak!.nextPerHead.toFixed(2))).toBe(27.88);
    expect(Number(res.nextBreak!.savingPerHead.toFixed(2))).toBe(6.13);
  });

  it('returns null nextBreak at or above the highest tier', () => {
    const res = computeTierPrice(50, BREAKS, 90);
    expect(res.unitPrice).toBe(26);
    expect(res.nextBreak).toBeNull();
  });

  it('uses the first tier unit price when below the lowest break', () => {
    const res = computeTierPrice(6, BREAKS, 90);
    expect(res.unitPrice).toBe(38);
    expect(res.perHead).toBeCloseTo(53, 2);
    expect(res.nextBreak?.unitsNeeded).toBe(6);
  });
});

describe('Rule 2: Minimum order (MOQ)', () => {
  it('AC2: 20 units against MOQ 24 shows 4-unit shortfall and cannot place', () => {
    const res = checkMoq(BASE_ORDER, 20, new Date('2026-11-28T00:00:00.000Z'));
    expect(res.met).toBe(false);
    expect(res.shortfall).toBe(4);
    expect(res.canPlace).toBe(false);
    expect(res.lapsed).toBe(false);
  });

  it('marks order as lapsed (effectiveStatus = closed) when below MOQ at closesAt', () => {
    const res = checkMoq(BASE_ORDER, 20, new Date('2026-12-03T00:00:00.000Z'));
    expect(res.lapsed).toBe(true);
    expect(res.effectiveStatus).toBe('closed');
    expect(res.canPlace).toBe(false);
  });

  it('allows placing once MOQ is met', () => {
    const res = checkMoq(BASE_ORDER, 24, new Date('2026-11-28T00:00:00.000Z'));
    expect(res.met).toBe(true);
    expect(res.shortfall).toBe(0);
    expect(res.canPlace).toBe(true);
  });
});

describe('Rule 3: Size mix chi-square', () => {
  it('AC3: flags unusual mix with 8 XXL where 2.7 are expected and names XXL', () => {
    const counts: Record<SizeCode, number> = {
      xs: 0,
      s: 1,
      m: 5,
      l: 10,
      xl: 4,
      xxl: 8,
      xxxl: 2,
    };
    const res = analyzeSizeMix(counts);
    expect(res.total).toBe(30);
    expect(res.unusual).toBe(true);
    expect(res.chiSquare).toBeGreaterThanOrEqual(12.59);
    expect(res.flaggedSizes.map((d) => d.size)).toContain('xxl');
  });

  it('does not flag unusual when total < MIN_FOR_CHI (20)', () => {
    const counts: Record<SizeCode, number> = {
      xs: 0,
      s: 0,
      m: 0,
      l: 0,
      xl: 0,
      xxl: 10,
      xxxl: 0,
    };
    const res = analyzeSizeMix(counts);
    expect(res.unusual).toBe(false);
  });

  it('does not flag a balanced reference-like mix', () => {
    const counts: Record<SizeCode, number> = {
      xs: 1,
      s: 4,
      m: 8,
      l: 8,
      xl: 5,
      xxl: 3,
      xxxl: 1,
    };
    const res = analyzeSizeMix(counts);
    expect(res.unusual).toBe(false);
  });
});

describe('Rule 4: Spare units', () => {
  it('AC4: 30 units at 5% buffer produce 2 spares assigned to L and M', () => {
    const spares = allocateSpares(30, 5);
    expect(spares.totalSpares).toBe(2);
    expect(spares.bySize.l).toBe(1);
    expect(spares.bySize.m).toBe(1);
    expect(spares.bySize.xs).toBe(0);
    expect(spares.bySize.xl).toBe(0);
  });

  it('returns 0 spares when bufferPct is 0', () => {
    const spares = allocateSpares(30, 0);
    expect(spares.totalSpares).toBe(0);
  });
});

describe('Rule 5: Backward last-order date and line lock', () => {
  it('AC5: event on Fri 18 Dec with 3 shipping + 7 production + 2 slack gives Wed 2 Dec, and 4 Dec close warns', () => {
    const order: GroupOrder = {
      ...BASE_ORDER,
      eventDate: '2026-12-18T00:00:00.000Z',
      closesAt: '2026-12-04T00:00:00.000Z',
      shippingDays: 3,
      productionDays: 7,
    };
    const sched = computeSchedule(order, new Date('2026-11-26T00:00:00.000Z'));
    expect(sched.lastOrderDate.toISOString().slice(0, 10)).toBe('2026-12-02');
    expect(sched.closesAfterLastOrder).toBe(true);
    expect(sched.isLocked).toBe(false);
  });

  it('subBusinessDays skips weekends accurately', () => {
    const mon = new Date('2026-12-07T00:00:00.000Z');
    expect(subBusinessDays(mon, 1).toISOString().slice(0, 10)).toBe('2026-12-04');
  });

  it('enforces MAX_QTY_PER_PERSON = 3', () => {
    expect(validateLineQty(0)).not.toBeNull();
    expect(validateLineQty(3)).toBeNull();
    expect(validateLineQty(4)).not.toBeNull();
  });

  it('builds a valid CSV order sheet', () => {
    const counts: Record<SizeCode, number> = { xs: 1, s: 3, m: 7, l: 8, xl: 9, xxl: 2, xxxl: 0 };
    const tier = computeTierPrice(30, BREAKS, 90);
    const spares = allocateSpares(30, 5);
    const csv = buildOrderSheetCsv(BASE_ORDER, counts, spares, tier);
    expect(csv).toContain('Order,Supplier,Size,Sign-ups,Spares,Order Qty,Unit Price,Line Total');
    expect(csv).toContain('TOTAL (+ setup fee)');
  });
});
