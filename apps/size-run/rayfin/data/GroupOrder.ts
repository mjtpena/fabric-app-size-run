import { date, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type OrderStatus = 'open' | 'closed' | 'ordered' | 'delivered';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
  exclude: ['organiserSub'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
export class GroupOrder {
  @uuid()
  id!: string;

  @text({ min: 3, max: 80 })
  name!: string;

  @text({ min: 2, max: 60 })
  supplier!: string;

  @set('open', 'closed', 'ordered', 'delivered')
  status!: OrderStatus;

  @int()
  moq!: number;

  @decimal()
  setupFee!: number;

  @int()
  productionDays!: number;

  @int()
  shippingDays!: number;

  @date()
  eventDate!: Date;

  @date()
  closesAt!: Date;

  @int()
  bufferPct!: number;

  @text({ max: 100 })
  organiserSub!: string;

  @text({ max: 100 })
  organiserName!: string;
}
