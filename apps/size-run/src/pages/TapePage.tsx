import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema, SizeCode } from '../model';
import { CHEST_CM, LENGTH_CM, MAX_QTY_PER_PERSON, SIZES, SIZE_LABEL } from '../domain/config';
import { computeSchedule, computeTierPrice, countBySize, formatMoney } from '../domain/rules';
import { loadOrderSnapshot, removeOrderLine, upsertOrderLine } from '../domain/store';

export function TapePage() {
  const { store, me } = useApp<Schema>();
  const [size, setSize] = useState<SizeCode>('m');
  const [qty, setQty] = useState('1');
  const [chestInput, setChestInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => loadOrderSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const computed = useMemo(() => {
    const data = state.data;
    if (!data?.activeOrder) return null;
    const counts = countBySize(data.lines);
    const total = SIZES.reduce((s, k) => s + counts[k], 0);
    const tier = computeTierPrice(total, data.breaks, data.activeOrder.setupFee);
    const schedule = computeSchedule(data.activeOrder, new Date());
    const myLines = data.lines.filter((l) => l.personSub === me.sub);
    return { order: data.activeOrder, lines: data.lines, total, tier, schedule, myLines };
  }, [state.data, me.sub]);

  const suggestedSize = useMemo(() => {
    const cm = Number(chestInput);
    if (!cm || cm < 75 || cm > 150) return null;
    const target = cm + 9;
    return SIZES.reduce((best, s) =>
      Math.abs(CHEST_CM[s] - target) < Math.abs(CHEST_CM[best] - target) ? s : best,
    );
  }, [chestInput]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!computed) return;
    setErr(null);
    setSaving(true);
    try {
      await upsertOrderLine(store, {
        order: computed.order,
        existingLines: computed.lines,
        personSub: me.sub,
        personName: me.displayName,
        size,
        qty: Number(qty),
      });
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not save your sign-up.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lineId: string) => {
    if (!computed) return;
    const line = computed.lines.find((l) => l.id === lineId);
    if (!line) return;
    setErr(null);
    try {
      await removeOrderLine(store, computed.order, line, me.sub);
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not remove line.');
    }
  };

  return (
    <AppShell>
      <PageHeader title="Tape" meta="Size guide and personal sign-up" />
      <DataState state={state} isEmpty={() => !computed}>
        {() =>
          computed ? (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Current per head" value={formatMoney(computed.tier.perHead)} />
                <Stat label="Total sign-ups" value={String(computed.total)} />
                <Stat label="Your lines" value={String(computed.myLines.reduce((s, l) => s + l.qty, 0))} />
                <Stat label="Limit per size" value={`Max ${MAX_QTY_PER_PERSON}`} />
              </StatStrip>

              {computed.schedule.isLocked && (
                <Callout tone="warn" title="Sign-up window closed">
                  Lines are locked at the close date. Contact the organiser for changes.
                </Callout>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Section title="Add or update your size">
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <Field label="Size" htmlFor="tape-size">
                        <Select
                          id="tape-size"
                          value={size}
                          onChange={(e) => setSize(e.target.value as SizeCode)}
                          disabled={computed.schedule.isLocked}
                        >
                          {SIZES.map((s) => (
                            <option key={s} value={s}>
                              {SIZE_LABEL[s]} ({CHEST_CM[s]} cm chest)
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Quantity" htmlFor="tape-qty">
                        <Input
                          id="tape-qty"
                          type="number"
                          min={1}
                          max={MAX_QTY_PER_PERSON}
                          value={qty}
                          onChange={(e) => setQty(e.target.value)}
                          disabled={computed.schedule.isLocked}
                        />
                      </Field>
                    </div>

                    <Field label="Quick chest check (cm, optional)" htmlFor="tape-chest">
                      <div className="flex items-center gap-3">
                        <Input
                          id="tape-chest"
                          type="number"
                          placeholder="e.g. 98"
                          value={chestInput}
                          onChange={(e) => setChestInput(e.target.value)}
                        />
                        {suggestedSize && (
                          <Button type="button" variant="secondary" onClick={() => setSize(suggestedSize)}>
                            Use {SIZE_LABEL[suggestedSize]}
                          </Button>
                        )}
                      </div>
                    </Field>

                    <InlineError error={err} />

                    <div className="flex items-center gap-3">
                      <Button type="submit" disabled={saving || computed.schedule.isLocked}>
                        {saving ? 'Saving…' : 'Save sign-up'}
                      </Button>
                      <span className="text-sm text-muted">
                        Est. {formatMoney(Number(qty || 0) * computed.tier.perHead)}
                      </span>
                    </div>
                  </form>

                  {computed.myLines.length > 0 && (
                    <div className="mt-6">
                      <TableWrap>
                        <Table>
                          <thead>
                            <Tr>
                              <Th>Size</Th>
                              <Th numeric>Qty</Th>
                              <Th>Payment</Th>
                              <Th>Action</Th>
                            </Tr>
                          </thead>
                          <tbody>
                            {computed.myLines.map((line) => (
                              <Tr key={line.id}>
                                <Td className="font-medium">{SIZE_LABEL[line.size]}</Td>
                                <Td numeric>{line.qty}</Td>
                                <Td>
                                  <Badge tone={line.paid ? 'ok' : 'warn'}>
                                    {line.paid ? 'Paid' : 'Unpaid'}
                                  </Badge>
                                </Td>
                                <Td>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={computed.schedule.isLocked}
                                    onClick={() => handleDelete(line.id)}
                                  >
                                    Remove
                                  </Button>
                                </Td>
                              </Tr>
                            ))}
                          </tbody>
                        </Table>
                      </TableWrap>
                    </div>
                  )}
                </Section>

                <Section title="Garment measurements">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Size</Th>
                          <Th numeric>Chest (cm)</Th>
                          <Th numeric>Body length (cm)</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {SIZES.map((s) => (
                          <Tr key={s}>
                            <Td className="font-medium">{SIZE_LABEL[s]}</Td>
                            <Td numeric>{CHEST_CM[s]}</Td>
                            <Td numeric>{LENGTH_CM[s]}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </div>
            </div>
          ) : null
        }
      </DataState>
    </AppShell>
  );
}
