import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  CHI_CRITICAL,
  MAX_QTY_PER_PERSON,
  MIN_FOR_CHI,
  REFERENCE_CURVE,
  SIZES,
  SIZE_LABEL,
  SLACK_BUSINESS_DAYS,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <PageHeader title="About Size Run" meta="Group merch order & tailor grading planner" />
      <div className="space-y-6 max-w-3xl">
        <Section title="What it does">
          <p className="text-sm text-fg leading-relaxed">
            Size Run collects group sweater sizes, computes the live per-head price across supplier price breaks
            including amortised set-up fees, flags statistically unusual size mixes before you over-order,
            allocates spare buffer units by largest-remainder apportionment, and calculates the last safe order
            date backwards from your event.
          </p>
        </Section>

        <Section title="Rules & thresholds">
          <TableWrap>
            <Table>
              <thead>
                <Tr>
                  <Th>Rule</Th>
                  <Th>Formula / threshold</Th>
                </Tr>
              </thead>
              <tbody>
                <Tr>
                  <Td className="font-medium">Tier price</Td>
                  <Td>Highest break with minQty ≤ total; per head = unitPrice + setupFee / total.</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Minimum order (MOQ)</Td>
                  <Td>Orders below MOQ cannot be placed; orders still below MOQ at closesAt lapse to closed.</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Size mix (Pearson χ²)</Td>
                  <Td>df = 6, critical χ² ≥ {CHI_CRITICAL} (p &lt; 0.05) with at least {MIN_FOR_CHI} units.</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Spare units</Td>
                  <Td>ceil(total × bufferPct / 100), distributed via largest-remainder on the reference curve.</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Backward order clock</Td>
                  <Td>eventDate − (shippingDays + productionDays + {SLACK_BUSINESS_DAYS} business days slack).</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Line cap</Td>
                  <Td>One line per person per size, at most {MAX_QTY_PER_PERSON} units, locked at closesAt.</Td>
                </Tr>
              </tbody>
            </Table>
          </TableWrap>
        </Section>

        <Section title="Reference size curve">
          <div className="flex flex-wrap gap-3 text-sm font-mono">
            {SIZES.map((s) => (
              <span key={s} className="px-2.5 py-1 rounded-md bg-surface border border-border">
                {SIZE_LABEL[s]}: {REFERENCE_CURVE[s]}%
              </span>
            ))}
          </div>
        </Section>

        <Callout tone="info" title="Planning aid">
          Size Run supports group ordering and budgeting workflows; confirm final supplier lead times,
          garment tolerances, and tax/shipping terms directly with your vendor.
        </Callout>
      </div>
    </AppShell>
  );
}
