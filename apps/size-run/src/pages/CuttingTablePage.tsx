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
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { REFERENCE_CURVE, SIZES, SIZE_LABEL } from '../domain/config';
import {
  allocateSpares,
  analyzeSizeMix,
  buildOrderSheetCsv,
  checkMoq,
  computeTierPrice,
  countBySize,
  formatMoney,
} from '../domain/rules';
import { loadOrderSnapshot, placeGroupOrder, updateOrderSettings } from '../domain/store';

export function CuttingTablePage() {
  const { store, me, isAdmin } = useApp<Schema>();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bufferDraft, setBufferDraft] = useState<string | null>(null);

  const load = useCallback(() => loadOrderSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const computed = useMemo(() => {
    const data = state.data;
    if (!data?.activeOrder) return null;
    const order = data.activeOrder;
    const counts = countBySize(data.lines);
    const total = SIZES.reduce((s, k) => s + counts[k], 0);
    const tier = computeTierPrice(total, data.breaks, order.setupFee);
    const moq = checkMoq(order, total, new Date());
    const mix = analyzeSizeMix(counts);
    const spares = allocateSpares(total, order.bufferPct);
    const csv = buildOrderSheetCsv(order, counts, spares, tier);
    const isOrganiser = me.sub === order.organiserSub || isAdmin;
    return { order, lines: data.lines, counts, total, tier, moq, mix, spares, csv, isOrganiser };
  }, [state.data, me.sub, isAdmin]);

  const handleDownloadCsv = () => {
    if (!computed) return;
    const blob = new Blob([computed.csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${computed.order.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-order-sheet.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePlaceOrder = async () => {
    if (!computed) return;
    setErr(null);
    setBusy(true);
    try {
      await placeGroupOrder(store, computed.order, computed.lines, me.sub);
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not place order.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBuffer = async () => {
    if (!computed || bufferDraft === null) return;
    setErr(null);
    setBusy(true);
    try {
      await updateOrderSettings(store, computed.order, me.sub, { bufferPct: Number(bufferDraft) });
      setBufferDraft(null);
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not update buffer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Cutting table"
        meta="Organiser totals, spare allocation, and supplier CSV"
        actions={
          computed && (
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={handleDownloadCsv}>
                Download CSV
              </Button>
              {computed.isOrganiser && (
                <Button
                  onClick={handlePlaceOrder}
                  disabled={busy || !computed.moq.canPlace || computed.order.status === 'ordered'}
                >
                  {computed.order.status === 'ordered' ? 'Order placed' : 'Place order'}
                </Button>
              )}
            </div>
          )
        }
      />
      <DataState state={state} isEmpty={() => !computed}>
        {() =>
          computed ? (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Sign-ups" value={String(computed.total)} />
                <Stat label="Spares" value={`${computed.spares.totalSpares} (${computed.order.bufferPct}%)`} />
                <Stat label="Total to order" value={String(computed.total + computed.spares.totalSpares)} />
                <Stat
                  label="Supplier total"
                  value={formatMoney((computed.total + computed.spares.totalSpares) * computed.tier.unitPrice + computed.order.setupFee)}
                />
              </StatStrip>

              {!computed.moq.met && (
                <Callout tone="bad" title={`${computed.moq.shortfall} units short of MOQ (${computed.order.moq})`}>
                  Place order is disabled until at least {computed.order.moq} units are signed up.
                </Callout>
              )}

              {computed.mix.unusual && (
                <Callout
                  tone="warn"
                  title={`Unusual size mix detected (χ² = ${computed.mix.chiSquare.toFixed(1)})`}
                >
                  Flagged sizes: {computed.mix.flaggedSizes.map((d) => `${d.label} (${d.observed} vs ${d.expected.toFixed(1)})`).join(', ')}.
                </Callout>
              )}

              <InlineError error={err} />

              {computed.isOrganiser && (
                <Section title="Spare buffer">
                  <div className="flex flex-wrap items-end gap-3">
                    <Field label="Buffer (%)" htmlFor="buffer-pct">
                      <Input
                        id="buffer-pct"
                        type="number"
                        min={0}
                        max={25}
                        value={bufferDraft ?? String(computed.order.bufferPct)}
                        onChange={(e) => setBufferDraft(e.target.value)}
                        className="w-28"
                      />
                    </Field>
                    <Button variant="secondary" disabled={busy || bufferDraft === null} onClick={handleSaveBuffer}>
                      Apply buffer
                    </Button>
                  </div>
                </Section>
              )}

              <Section title="Order sheet by size">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Size</Th>
                        <Th numeric>Sign-ups</Th>
                        <Th numeric>Ref curve</Th>
                        <Th numeric>Spares</Th>
                        <Th numeric>Order Qty</Th>
                        <Th numeric>Line Cost</Th>
                        <Th>Mix check</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {SIZES.map((s) => {
                        const dev = computed.mix.deviations.find((d) => d.size === s)!;
                        const sp = computed.spares.bySize[s];
                        const orderQty = computed.counts[s] + sp;
                        return (
                          <Tr key={s}>
                            <Td className="font-medium">{SIZE_LABEL[s]}</Td>
                            <Td numeric>{computed.counts[s]}</Td>
                            <Td numeric>{dev.expected.toFixed(1)} ({REFERENCE_CURVE[s]}%)</Td>
                            <Td numeric>{sp}</Td>
                            <Td numeric className="font-semibold">{orderQty}</Td>
                            <Td numeric>{formatMoney(orderQty * computed.tier.unitPrice)}</Td>
                            <Td>
                              {dev.flagged ? (
                                <Badge tone="warn">Flagged ({dev.diff > 0 ? '+' : ''}{dev.diff.toFixed(1)})</Badge>
                              ) : (
                                <Badge tone="neutral">Normal</Badge>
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
