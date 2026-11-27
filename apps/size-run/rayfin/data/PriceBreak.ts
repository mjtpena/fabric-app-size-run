import { decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
  exclude: ['organiserSub', 'orderId'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
export class PriceBreak {
  @uuid()
  id!: string;

  @uuid()
  orderId!: string;

  @int()
  minQty!: number;

  @decimal()
  unitPrice!: number;

  @text({ max: 100 })
  organiserSub!: string;
}
