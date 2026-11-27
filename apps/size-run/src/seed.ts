import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { Schema, SizeCode } from './model';

function addDays(base: Date, days: number): string {
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + days));
  return d.toISOString();
}

function deterministicUuid(tag: string, n: number): string {
  const hex = n.toString(16).padStart(12, '0');
  const prefix = tag.padEnd(8, '0').slice(0, 8);
  return `${prefix}-0000-4000-8000-${hex}`;
}

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const now = ctx.now;
  const organiserSub = ctx.people[0]?.sub ?? ctx.personas[0]?.sub ?? 'demo-admin';
  const organiserName = ctx.people[0]?.displayName ?? ctx.personas[0]?.name ?? 'Alex Rivera';

  const openOrderId = deterministicUuid('10000001', 1);
  const pastOrderId = deterministicUuid('10000002', 2);

  await store.repo('GroupOrder').create({
    id: openOrderId,
    name: 'Winter Fair Isle Crewneck',
    supplier: 'North Loom Knitwear',
    status: 'open',
    moq: 24,
    setupFee: 90,
    productionDays: 7,
    shippingDays: 3,
    eventDate: addDays(now, 16),
    closesAt: addDays(now, 3),
    bufferPct: 5,
    organiserSub,
    organiserName,
  });

  await store.repo('GroupOrder').create({
    id: pastOrderId,
    name: 'Autumn Quarter-Zip Fleece',
    supplier: 'Harbour Stitch Co',
    status: 'delivered',
    moq: 24,
    setupFee: 75,
    productionDays: 6,
    shippingDays: 3,
    eventDate: addDays(now, -45),
    closesAt: addDays(now, -62),
    bufferPct: 5,
    organiserSub,
    organiserName,
  });

  const openBreaks = [
    { minQty: 12, unitPrice: 38 },
    { minQty: 24, unitPrice: 31 },
    { minQty: 48, unitPrice: 26 },
  ];
  for (let i = 0; i < openBreaks.length; i++) {
    await store.repo('PriceBreak').create({
      id: deterministicUuid('20000001', i + 1),
      orderId: openOrderId,
      minQty: openBreaks[i]!.minQty,
      unitPrice: openBreaks[i]!.unitPrice,
      organiserSub,
    });
  }

  const pastBreaks = [
    { minQty: 12, unitPrice: 42 },
    { minQty: 24, unitPrice: 35 },
    { minQty: 48, unitPrice: 29 },
  ];
  for (let i = 0; i < pastBreaks.length; i++) {
    await store.repo('PriceBreak').create({
      id: deterministicUuid('20000002', i + 1),
      orderId: pastOrderId,
      minQty: pastBreaks[i]!.minQty,
      unitPrice: pastBreaks[i]!.unitPrice,
      organiserSub,
    });
  }

  const participants: Array<{ sub: string; name: string; size: SizeCode; qty: number; paid: boolean; daysAgo: number }> = [
    { sub: organiserSub, name: organiserName, size: 'l', qty: 1, paid: true, daysAgo: 9 },
    { sub: 'demo-participant', name: 'Sam Taylor', size: 'm', qty: 2, paid: true, daysAgo: 8 },
    { sub: 'demo-viewer', name: 'Jordan Lee', size: 'xl', qty: 1, paid: false, daysAgo: 1 },
    { sub: 'p-04', name: 'Priya Nair', size: 'xs', qty: 1, paid: true, daysAgo: 8 },
    { sub: 'p-05', name: 'Hannah Brooks', size: 's', qty: 1, paid: true, daysAgo: 7 },
    { sub: 'p-06', name: 'Devon Park', size: 's', qty: 1, paid: false, daysAgo: 2 },
    { sub: 'p-07', name: 'Mateo Silva', size: 'm', qty: 1, paid: true, daysAgo: 7 },
    { sub: 'p-08', name: 'Claire Wu', size: 'm', qty: 1, paid: true, daysAgo: 6 },
    { sub: 'p-09', name: 'Owen Grant', size: 'l', qty: 2, paid: true, daysAgo: 6 },
    { sub: 'p-10', name: 'Nadia Osei', size: 'l', qty: 1, paid: true, daysAgo: 5 },
    { sub: 'p-11', name: 'Liam Patel', size: 'l', qty: 2, paid: false, daysAgo: 1 },
    { sub: 'p-12', name: 'Tessa Morgan', size: 'xl', qty: 2, paid: true, daysAgo: 6 },
    { sub: 'p-13', name: 'Callum Reid', size: 'xl', qty: 2, paid: true, daysAgo: 5 },
    { sub: 'p-14', name: 'Gabe Morales', size: 'xl', qty: 2, paid: false, daysAgo: 2 },
    { sub: 'p-15', name: 'Avery Chen', size: 'xl', qty: 1, paid: true, daysAgo: 5 },
    { sub: 'p-16', name: 'Rowan Bell', size: 'xl', qty: 2, paid: true, daysAgo: 4 },
    { sub: 'p-17', name: 'Sienna Ross', size: 'xl', qty: 1, paid: false, daysAgo: 1 },
    { sub: 'p-18', name: 'Marcus Cole', size: 'xl', qty: 2, paid: true, daysAgo: 3 },
    { sub: 'p-19', name: 'Eleni Kosta', size: 'xxl', qty: 1, paid: true, daysAgo: 4 },
    { sub: 'p-20', name: 'Tariq Hassan', size: 'xxl', qty: 1, paid: false, daysAgo: 1 },
    { sub: 'p-21', name: 'Freya Lind', size: 'xxl', qty: 1, paid: true, daysAgo: 3 },
    { sub: 'p-22', name: 'Noah Bennett', size: 'xxxl', qty: 1, paid: true, daysAgo: 2 },
  ];

  for (let i = 0; i < participants.length; i++) {
    const p = participants[i]!;
    await store.repo('OrderLine').create({
      id: deterministicUuid('30000001', i + 1),
      orderId: openOrderId,
      personSub: p.sub,
      personName: p.name,
      size: p.size,
      qty: p.qty,
      paid: p.paid,
      organiserSub,
      createdAt: addDays(now, -p.daysAgo),
    });
  }

  const pastLines: Array<{ sub: string; name: string; size: SizeCode; qty: number }> = [
    { sub: organiserSub, name: organiserName, size: 'l', qty: 2 },
    { sub: 'demo-participant', name: 'Sam Taylor', size: 'm', qty: 2 },
    { sub: 'p-04', name: 'Priya Nair', size: 'xs', qty: 1 },
    { sub: 'p-05', name: 'Hannah Brooks', size: 's', qty: 3 },
    { sub: 'p-07', name: 'Mateo Silva', size: 'm', qty: 6 },
    { sub: 'p-09', name: 'Owen Grant', size: 'l', qty: 6 },
    { sub: 'p-12', name: 'Tessa Morgan', size: 'xl', qty: 5 },
    { sub: 'p-19', name: 'Eleni Kosta', size: 'xxl', qty: 2 },
    { sub: 'p-22', name: 'Noah Bennett', size: 'xxxl', qty: 1 },
  ];
  for (let i = 0; i < pastLines.length; i++) {
    const p = pastLines[i]!;
    await store.repo('OrderLine').create({
      id: deterministicUuid('30000002', i + 1),
      orderId: pastOrderId,
      personSub: p.sub,
      personName: p.name,
      size: p.size,
      qty: p.qty,
      paid: true,
      organiserSub,
      createdAt: addDays(now, -65),
    });
  }
}
