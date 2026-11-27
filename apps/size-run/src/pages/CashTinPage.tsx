import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
  FilterSelect,
  InlineError,
  PageHeader,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Toolbar,
  Tr,
} from '@x10/shared/ui';

import type { OrderLine, Schema } from '../model';
import { SIZES, SIZE_LABEL } from '../domain/config';
import { computeTierPrice, countBySize, formatMoney } from '../domain/rules';
import { loadOrderSnapshot, toggleLinePaid } from '../domain/store';

export function CashTinPage() {
  const { store, me, isAdmin } = useApp<Schema>();
  const [filter, setFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => loadOrderSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const computed = useMemo(() => {
    const data = state.data;
    if (!data?.activeOrder) return null;
    const order = data.activeOrder;
    const counts = countBySize(data.lines);
    const total = SIZES.reduce((s, k) => s + counts[k], 0);
    const tier = computeTierPrice(total, data.breaks, order.setupFee);
    const paidUnits = data.lines.filter((l) => l.paid).reduce((s, l) => s + l.qty, 0);
    const unpaidUnits = total - paidUnits;
    const isOrganiser = me.sub === order.organiserSub || isAdmin;
    const filtered = data.lines.filter((l) =>
      filter === 'all' ? true : filter === 'paid' ? l.paid : !l.paid,
    );
    return { order, total, tier, paidUnits, unpaidUnits, isOrganiser, filtered };
  }, [state.data, filter, me.sub, isAdmin]);

  const handleToggle = async (line: OrderLine) => {
    if (!computed) return;
    setErr(null);
    try {
      await toggleLinePaid(store, computed.order, line, me.sub);
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not update payment.');
    }
  };

  return (
    <AppShell>
      <PageHeader title="Cash tin" meta="Track participant payments at the current tier price" />
      <DataState state={state} isEmpty={() => !computed}>
        {() =>
          computed ? (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Collected" value={formatMoney(computed.paidUnits * computed.tier.perHead)} />
                <Stat label="Outstanding" value={formatMoney(computed.unpaidUnits * computed.tier.perHead)} />
                <Stat label="Paid units" value={`${computed.paidUnits} / ${computed.total}`} />
                <Stat label="Per head" value={formatMoney(computed.tier.perHead)} />
              </StatStrip>

              <Toolbar>
                <FilterSelect
                  label="Payment status"
                  value={filter}
                  onChange={(v) => setFilter(v as 'all' | 'paid' | 'unpaid')}
                  options={[
                    { value: 'all', label: 'All lines' },
                    { value: 'unpaid', label: 'Unpaid only' },
                    { value: 'paid', label: 'Paid only' },
                  ]}
                />
              </Toolbar>

              <InlineError error={err} />

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Participant</Th>
                      <Th>Size</Th>
                      <Th numeric>Qty</Th>
                      <Th numeric>Amount</Th>
                      <Th>Status</Th>
                      {computed.isOrganiser && <Th>Action</Th>}
                    </Tr>
                  </thead>
                  <tbody>
                    {computed.filtered.map((line) => (
                      <Tr key={line.id}>
                        <Td className="font-medium">{line.personName}</Td>
                        <Td>{SIZE_LABEL[line.size]}</Td>
                        <Td numeric>{line.qty}</Td>
                        <Td numeric>{formatMoney(line.qty * computed.tier.perHead)}</Td>
                        <Td>
                          <Badge tone={line.paid ? 'ok' : 'warn'}>
                            {line.paid ? 'Paid' : 'Unpaid'}
                          </Badge>
                        </Td>
                        {computed.isOrganiser && (
                          <Td>
                            <Button
                              size="sm"
                              variant={line.paid ? 'ghost' : 'secondary'}
                              onClick={() => handleToggle(line)}
                            >
                              {line.paid ? 'Mark unpaid' : 'Mark paid'}
                            </Button>
                          </Td>
                        )}
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </div>
          ) : null
        }
      </DataState>
    </AppShell>
  );
}
