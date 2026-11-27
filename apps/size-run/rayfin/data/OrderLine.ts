import { boolean, date, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type SizeCode = 'xs' | 's' | 'm' | 'l' | 'xl' | 'xxl' | 'xxxl';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.personSub).or(claims.sub.eq(item.organiserSub)),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.personSub).or(claims.sub.eq(item.organiserSub)),
  exclude: ['organiserSub', 'orderId', 'createdAt'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.personSub).or(claims.sub.eq(item.organiserSub)),
})
export class OrderLine {
  @uuid()
  id!: string;

  @uuid()
  orderId!: string;

  @text({ max: 100 })
  personSub!: string;

  @text({ max: 100 })
  personName!: string;

  @set('xs', 's', 'm', 'l', 'xl', 'xxl', 'xxxl')
  size!: SizeCode;

  @int()
  qty!: number;

  @boolean()
  paid!: boolean;

  @text({ max: 100 })
  organiserSub!: string;

  @date()
  createdAt!: Date;
}
