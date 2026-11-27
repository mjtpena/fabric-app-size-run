import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';

import type { GroupOrder, OrderLine, PriceBreak, Schema, SizeCode } from '../model';
import { MAX_QTY_PER_PERSON } from './config';
import { checkMoq, computeSchedule, validateLineQty } from './rules';

export interface OrderSnapshot {
  orders: GroupOrder[];
  activeOrder: GroupOrder | null;
  breaks: PriceBreak[];
  lines: OrderLine[];
}

export async function loadOrderSnapshot(
  store: DataStore<Schema>,
  orderId?: string,
): Promise<OrderSnapshot> {
  const [orders, allBreaks, allLines] = await Promise.all([
    store.repo('GroupOrder').list(),
    store.repo('PriceBreak').list(),
    store.repo('OrderLine').list(),
  ]);

  const sortedOrders = [...orders].sort((a, b) => {
    if (a.status === 'open' && b.status !== 'open') return -1;
    if (b.status === 'open' && a.status !== 'open') return 1;
    return b.eventDate.localeCompare(a.eventDate);
  });

  const activeOrder =
    (orderId ? sortedOrders.find((o) => o.id === orderId) : undefined) ?? sortedOrders[0] ?? null;

  const breaks = activeOrder
    ? allBreaks.filter((b) => b.orderId === activeOrder.id).sort((a, b) => a.minQty - b.minQty)
    : [];
  const lines = activeOrder
    ? allLines
        .filter((l) => l.orderId === activeOrder.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];

  return { orders: sortedOrders, activeOrder, breaks, lines };
}

export interface UpsertLineInput {
  order: GroupOrder;
  existingLines: OrderLine[];
  personSub: string;
  personName: string;
  size: SizeCode;
  qty: number;
  now?: Date;
}

export async function upsertOrderLine(
  store: DataStore<Schema>,
  input: UpsertLineInput,
): Promise<OrderLine> {
  const now = input.now ?? new Date();
  const schedule = computeSchedule(input.order, now);
  if (schedule.isLocked) {
    throw new RuleError('Order lines are locked because the sign-up window has closed.');
  }

  const qtyErr = validateLineQty(input.qty);
  if (qtyErr) throw new RuleError(qtyErr);

  const existing = input.existingLines.find(
    (l) => l.orderId === input.order.id && l.personSub === input.personSub && l.size === input.size,
  );

  if (existing) {
    if (input.qty > MAX_QTY_PER_PERSON) {
      throw new RuleError(`At most ${MAX_QTY_PER_PERSON} units per person per size.`);
    }
    return store.repo('OrderLine').update(existing.id, { qty: input.qty });
  }

  return store.repo('OrderLine').create({
    id: crypto.randomUUID(),
    orderId: input.order.id,
    personSub: input.personSub,
    personName: input.personName,
    size: input.size,
    qty: input.qty,
    paid: false,
    organiserSub: input.order.organiserSub,
    createdAt: now.toISOString(),
  });
}

export async function removeOrderLine(
  store: DataStore<Schema>,
  order: GroupOrder,
  line: OrderLine,
  actorSub: string,
  now = new Date(),
): Promise<void> {
  const schedule = computeSchedule(order, now);
  if (schedule.isLocked && actorSub !== order.organiserSub) {
    throw new RuleError('Order lines are locked after the close date.');
  }
  if (actorSub !== line.personSub && actorSub !== order.organiserSub) {
    throw new PermissionError('Only the participant or organiser can remove this line.');
  }
  await store.repo('OrderLine').remove(line.id);
}

export async function toggleLinePaid(
  store: DataStore<Schema>,
  order: GroupOrder,
  line: OrderLine,
  actorSub: string,
): Promise<OrderLine> {
  if (actorSub !== order.organiserSub) {
    throw new PermissionError('Only the organiser can mark payments.');
  }
  return store.repo('OrderLine').update(line.id, { paid: !line.paid });
}

export async function placeGroupOrder(
  store: DataStore<Schema>,
  order: GroupOrder,
  lines: OrderLine[],
  actorSub: string,
  now = new Date(),
): Promise<GroupOrder> {
  if (actorSub !== order.organiserSub) {
    throw new PermissionError('Only the organiser can place the order.');
  }
  const total = lines.reduce((sum, l) => sum + l.qty, 0);
  const moq = checkMoq(order, total, now);
  if (!moq.met) {
    throw new RuleError(`Order is ${moq.shortfall} units short of the ${order.moq}-unit MOQ.`);
  }
  if (moq.lapsed) {
    throw new RuleError('Order lapsed below MOQ at the close date.');
  }
  return store.repo('GroupOrder').update(order.id, { status: 'ordered' });
}

export async function updateOrderSettings(
  store: DataStore<Schema>,
  order: GroupOrder,
  actorSub: string,
  patch: Partial<Pick<GroupOrder, 'bufferPct' | 'closesAt' | 'eventDate' | 'productionDays' | 'shippingDays' | 'moq' | 'setupFee'>>,
): Promise<GroupOrder> {
  if (actorSub !== order.organiserSub) {
    throw new PermissionError('Only the organiser can update order settings.');
  }
  if (patch.bufferPct !== undefined && (patch.bufferPct < 0 || patch.bufferPct > 25)) {
    throw new RuleError('Buffer percentage must be between 0% and 25%.');
  }
  return store.repo('GroupOrder').update(order.id, patch);
}
