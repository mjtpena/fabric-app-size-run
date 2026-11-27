import { AppMarker } from './AppMarker.js';
import { GroupOrder } from './GroupOrder.js';
import { OrderLine } from './OrderLine.js';
import { Person } from './Person.js';
import { PriceBreak } from './PriceBreak.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  GroupOrder: GroupOrder;
  PriceBreak: PriceBreak;
  OrderLine: OrderLine;
};

export const schema = [Person, AppMarker, GroupOrder, PriceBreak, OrderLine];
