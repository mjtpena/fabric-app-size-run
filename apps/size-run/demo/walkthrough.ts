import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Size Run — Group Merch Order',
  scenes: [
    {
      name: 'Grading nest',
      say: [
        'Forty-three people in a chat thread asking for winter sweaters always ends with six extra XLs and a missed supplier deadline.',
        'Size Run replaces the spreadsheet with a tailor’s grading nest: seven concentric sweater outlines scaled to real chest widths.',
        'Each outline fills from the hem with one stitch mark per sign-up, next to a dashed reference curve.',
        'On the right, the price ladder shows thirty sign-ups at thirty-four dollars per head, and eighteen more units drops it to twenty-seven eighty-eight.',
      ],
      act: async (page) => {
        await page.goto('/#/');
        await page.getByTestId('grading-nest-svg').waitFor();
      },
    },
    {
      name: 'Unusual mix lens',
      say: [
        'Switch to the reference-curve lens and click the Today alert.',
        'Pearson’s chi-square test flags XL immediately: thirteen requested where five were expected.',
      ],
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /vs Reference/ }).click();
        await page.getByRole('button', { name: /Unusual size mix: XL/ }).click();
      },
    },
    {
      name: 'View as participant',
      say: [
        'Flip View As to Participant and your own size outline highlights right on the drafting mat.',
      ],
      act: async (page) => {
        await page.getByRole('radio', { name: 'Participant' }).click();
      },
    },
    {
      name: 'Cutting table & spares',
      say: [
        'On the Cutting table, a five-percent buffer adds two spare sweaters, apportioned to L and M by largest remainder.',
        'If the run is still below the supplier’s minimum order quantity, Place order stays locked until the shortfall is closed.',
        'One click exports the exact supplier CSV.',
      ],
      act: async (page) => {
        await page.goto('/#/cutting');
        await page.getByRole('heading', { name: 'Cutting table' }).waitFor();
      },
    },
    {
      name: 'Backward calendar',
      say: [
        'Finally, the Calendar counts backwards from your event date across shipping, production, and two business days of slack.',
        'Set a close date after that last-order cut-off and Size Run warns you in red before anyone gets left out.',
      ],
      act: async (page) => {
        await page.goto('/#/calendar');
        await page.getByLabel('Event date').fill('2026-12-18');
        await page.getByLabel('Sign-up closes').fill('2026-12-04');
      },
    },
  ],
};
