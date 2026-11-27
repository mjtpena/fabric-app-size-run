import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  DataState,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { SIZES } from '../domain/config';
import { computeTierPrice, countBySize, formatMoney } from '../domain/rules';
import { loadOrderSnapshot } from '../domain/store';

export function PriceLadderPage() {
  const { store } = useApp<Schema>();
  const [whatIfQty, setWhatIfQty] = useState<number | null>(null);

  const load = useCallback(() => loadOrderSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const computed = useMemo(() => {
    const data = state.data;
    if (!data?.activeOrder) return null;
    const counts = countBySize(data.lines);
    const actualTotal = SIZES.reduce((s, k) => s + counts[k], 0);
    const simTotal = whatIfQty ?? actualTotal;
    const actualTier = computeTierPrice(actualTotal, data.breaks, data.activeOrder.setupFee);
    const simTier = computeTierPrice(simTotal, data.breaks, data.activeOrder.setupFee);
    return { order: data.activeOrder, actualTotal, simTotal, actualTier, simTier };
  }, [state.data, whatIfQty]);

  return (
    <AppShell>
      <PageHeader title="Price ladder" meta="Tier pricing and set-up fee amortisation" />
      <DataState state={state} isEmpty={() => !computed}>
        {() =>
          computed ? (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Current per head" value={formatMoney(computed.actualTier.perHead)} />
                <Stat label="Unit price" value={formatMoney(computed.actualTier.unitPrice)} />
                <Stat label="Set-up fee" value={formatMoney(computed.order.setupFee)} />
                <Stat
                  label="Next break saving"
                  value={
                    computed.actualTier.nextBreak
                      ? `${computed.actualTier.nextBreak.unitsNeeded} more saves ${formatMoney(computed.actualTier.nextBreak.savingPerHead)}`
                      : 'Top tier'
                  }
                />
              </StatStrip>

              <Section title="What-if head-count">
                <div className="space-y-3 max-w-xl">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="ladder-slider" className="font-medium">
                      Simulated units: <span className="font-mono">{computed.simTotal}</span>
                    </label>
                    <span className="font-mono font-semibold text-accent-11">
                      {formatMoney(computed.simTier.perHead)} / head
                    </span>
                  </div>
                  <input
                    id="ladder-slider"
                    type="range"
                    min={12}
                    max={64}
                    value={computed.simTotal}
                    onChange={(e) => setWhatIfQty(Number(e.target.value))}
                    className="w-full accent-[var(--accent-9)]"
                  />
                </div>
              </Section>

              <Section title="Supplier price breaks">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th numeric>Min Qty</Th>
                        <Th numeric>Unit Price</Th>
                        <Th numeric>Setup / head</Th>
                        <Th numeric>Per head at rung</Th>
                        <Th>Status</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {computed.actualTier.sortedBreaks.map((b) => {
                        const active = computed.actualTier.activeBreak?.id === b.id;
                        const reached = computed.actualTotal >= b.minQty;
                        const setupShare = computed.order.setupFee / b.minQty;
                        return (
                          <Tr key={b.id}>
                            <Td numeric className="font-medium">{b.minQty}</Td>
                            <Td numeric>{formatMoney(b.unitPrice)}</Td>
                            <Td numeric>{formatMoney(setupShare)}</Td>
                            <Td numeric className="font-semibold">{formatMoney(b.unitPrice + setupShare)}</Td>
                            <Td>
                              {active ? (
                                <Badge tone="brand">Active tier</Badge>
                              ) : reached ? (
                                <Badge tone="ok">Passed</Badge>
                              ) : (
                                <Badge tone="neutral">+{b.minQty - computed.actualTotal} needed</Badge>
                              )}
                            </Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </div>
          ) : null
        }
      </DataState>
    </AppShell>
  );
}
