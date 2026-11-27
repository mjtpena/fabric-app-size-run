import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type OrderStatus = 'open' | 'closed' | 'ordered' | 'delivered';
export type SizeCode = 'xs' | 's' | 'm' | 'l' | 'xl' | 'xxl' | 'xxxl';

export const limits = {
  orderName: { min: 3, max: 80 },
  supplier: { min: 2, max: 60 },
  personName: { min: 1, max: 100 },
} as const;

export interface GroupOrder {
  id: string;
  name: string;
  supplier: string;
  status: OrderStatus;
  moq: number;
  setupFee: number;
  productionDays: number;
  shippingDays: number;
  eventDate: string;
  closesAt: string;
  bufferPct: number;
  organiserSub: string;
  organiserName: string;
}

export interface PriceBreak {
  id: string;
  orderId: string;
  minQty: number;
  unitPrice: number;
  organiserSub: string;
}

export interface OrderLine {
  id: string;
  orderId: string;
  personSub: string;
  personName: string;
  size: SizeCode;
  qty: number;
  paid: boolean;
  organiserSub: string;
  createdAt: string;
}

export interface Schema {
  Person: Person;
  AppMarker: AppMarker;
  GroupOrder: GroupOrder;
  PriceBreak: PriceBreak;
  OrderLine: OrderLine;
}

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  GroupOrder: {
    name: 'GroupOrder',
    fields: {
      id: 'uuid',
      name: 'text',
      supplier: 'text',
      status: 'set',
      moq: 'int',
      setupFee: 'decimal',
      productionDays: 'int',
      shippingDays: 'int',
      eventDate: 'date',
      closesAt: 'date',
      bufferPct: 'int',
      organiserSub: 'text',
      organiserName: 'text',
    },
  },
  PriceBreak: {
    name: 'PriceBreak',
    fields: {
      id: 'uuid',
      orderId: 'uuid',
      minQty: 'int',
      unitPrice: 'decimal',
      organiserSub: 'text',
    },
  },
  OrderLine: {
    name: 'OrderLine',
    fields: {
      id: 'uuid',
      orderId: 'uuid',
      personSub: 'text',
      personName: 'text',
      size: 'set',
      qty: 'int',
      paid: 'bool',
      organiserSub: 'text',
      createdAt: 'date',
    },
  },
};
