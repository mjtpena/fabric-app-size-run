/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Alex Rivera', email: 'alex@example.com', isAdmin: true, role: 'Organiser' },
  { sub: 'demo-participant', name: 'Sam Taylor', email: 'sam@example.com', isAdmin: false, role: 'Participant' },
  { sub: 'demo-viewer', name: 'Jordan Lee', email: 'jordan@example.com', isAdmin: false, role: 'Viewer' },
];

export const config: AppConfig<Schema> = {
  appId: 'size-run',
  title: 'Size Run',
  tagline: 'Group merch order & tailor grading planner',
  accent: 'teal',
  logoPaths: [
    'M7 4h10l4 4-3 3-2-1.5V20H8V9.5L6 11 3 8l4-4Z',
    'M9.5 7.5h5v9h-5v-9Z',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Grading nest', end: true },
    { to: '/tape', label: 'Tape' },
    { to: '/cutting', label: 'Cutting table' },
    { to: '/ladder', label: 'Price ladder' },
    { to: '/calendar', label: 'Calendar' },
    { to: '/cash-tin', label: 'Cash tin' },
    { to: '/about', label: 'About' },
  ],
};
