import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  DataState,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  useHotkeys,
  type TodayItem,
} from '@x10/shared/ui';

import type { Schema, SizeCode } from '../model';
import { REFERENCE_CURVE, SIZES, SIZE_LABEL } from '../domain/config';
import {
  allocateSpares,
  analyzeSizeMix,
  checkMoq,
  computeSchedule,
  computeTierPrice,
  countBySize,
  formatMoney,
  formatShortDate,
} from '../domain/rules';
import { loadOrderSnapshot } from '../domain/store';
import { GradingNestSvg, type NestLens } from '../components/GradingNestSvg';

const LENSES: Array<{ value: NestLens; label: string; key: string }> = [
  { value: 'count', label: 'Head-count', key: '1' },
  { value: 'deviation', label: 'vs Reference', key: '2' },
  { value: 'cost', label: 'Cost/head', key: '3' },
  { value: 'paid', label: 'Paid', key: '4' },
  { value: 'late', label: 'Late joiners', key: '5' },
];

export function HomePage() {
  const { store, me, isAdmin } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<NestLens>('count');
  const [viewAs, setViewAs] = useState<'organiser' | 'participant'>(
    isAdmin ? 'organiser' : 'participant',
  );
  const [focusedSize, setFocusedSize] = useState<SizeCode | null>(null);
  const [focusedPanel, setFocusedPanel] = useState<'ladder' | 'calendar' | null>(null);
  const [activeTodayId, setActiveTodayId] = useState<string | null>(null);

  const load = useCallback(() => loadOrderSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  useHotkeys({
    '1': () => setLens('count'),
    '2': () => setLens('deviation'),
    '3': () => setLens('cost'),
    '4': () => setLens('paid'),
    '5': () => setLens('late'),
    v: () => setViewAs((prev) => (prev === 'organiser' ? 'participant' : 'organiser')),
    l: () => setView((prev) => (prev === 'stage' ? 'list' : 'stage')),
  });

  const computed = useMemo(() => {
    const data = state.data;
    if (!data?.activeOrder) return null;
    const now = new Date();
    const order = data.activeOrder;
    const counts = countBySize(data.lines);
    const total = SIZES.reduce((sum, s) => sum + counts[s], 0);
    const tier = computeTierPrice(total, data.breaks, order.setupFee);
    const moq = checkMoq(order, total, now);
    const mix = analyzeSizeMix(counts);
    const spares = allocateSpares(total, order.bufferPct);
    const schedule = computeSchedule(order, now);
    const unpaidLines = data.lines.filter((l) => !l.paid);
    return { order, lines: data.lines, counts, total, tier, moq, mix, spares, schedule, unpaidLines };
  }, [state.data]);

  const todayItems: TodayItem[] = useMemo(() => {
    if (!computed) return [];
    const items: TodayItem[] = [];
    if (!computed.moq.met) {
      items.push({
        id: 'moq',
        severity: 'bad',
        title: `${computed.moq.shortfall} units short of MOQ`,
        meta: `${computed.total} of ${computed.order.moq} minimum required.`,
      });
    }
    if (computed.tier.nextBreak) {
      items.push({
        id: 'next-break',
        severity: 'info',
        title: `${computed.tier.nextBreak.unitsNeeded} more units save ${formatMoney(computed.tier.nextBreak.savingPerHead)}/head`,
        meta: `Next rung at ${computed.tier.nextBreak.minQty} units drops price to ${formatMoney(computed.tier.nextBreak.nextPerHead)}.`,
      });
    }
    items.push({
      id: 'last-order',
      severity: computed.schedule.closesAfterLastOrder ? 'bad' : 'info',
      title: `Last order ${formatShortDate(computed.schedule.lastOrderDate)}`,
      meta: computed.schedule.closesAfterLastOrder
        ? `Close date (${formatShortDate(computed.order.closesAt)}) is after the last safe order date.`
        : `${computed.schedule.daysToLastOrder} days before supplier cut-off.`,
    });
    if (computed.mix.unusual && computed.mix.flaggedSizes[0]) {
      const top = computed.mix.flaggedSizes[0];
      items.push({
        id: `mix-${top.size}`,
        severity: 'warn',
        title: `Unusual size mix: ${top.label} (${top.observed} vs ${top.expected.toFixed(1)})`,
        meta: `χ² = ${computed.mix.chiSquare.toFixed(1)} (threshold 12.59).`,
      });
    }
    if (computed.unpaidLines.length > 0) {
      items.push({
        id: 'unpaid',
        severity: 'warn',
        title: `${computed.unpaidLines.length} unpaid sign-up lines`,
        meta: `${formatMoney(computed.unpaidLines.reduce((s, l) => s + l.qty * computed.tier.perHead, 0))} still to collect.`,
      });
    }
    return items.slice(0, 5);
  }, [computed]);

  const handleTodaySelect = (item: TodayItem) => {
    setActiveTodayId(item.id);
    if (item.id === 'next-break' || item.id === 'moq') {
      setFocusedPanel('ladder');
      setFocusedSize(null);
      setLens('cost');
    } else if (item.id === 'last-order') {
      setFocusedPanel('calendar');
      setFocusedSize(null);
    } else if (item.id.startsWith('mix-')) {
      const sz = item.id.replace('mix-', '') as SizeCode;
      setFocusedSize(sz);
      setFocusedPanel(null);
      setLens('deviation');
    } else if (item.id === 'unpaid') {
      setFocusedPanel(null);
      setFocusedSize(null);
      setLens('paid');
    }
  };

  const resetFocus = () => {
    setFocusedSize(null);
    setFocusedPanel(null);
    setActiveTodayId(null);
  };

  return (
    <AppShell immersive>
      <DataState state={state} isEmpty={() => !computed}>
        {() =>
          computed ? (
            <StagePage
              label="Grading nest"
              view={view}
              title={computed.order.name}
              meta={`${computed.total} units · ${formatMoney(computed.tier.perHead)}/head · ${computed.order.supplier}`}
              breadcrumb={
                focusedSize
                  ? [
                      { label: 'Grading nest', onClick: resetFocus },
                      { label: `Size ${SIZE_LABEL[focusedSize]}` },
                    ]
                  : [{ label: 'Grading nest', onClick: resetFocus }]
              }
              topRight={
                <ViewToggle
                  value={view}
                  onChange={setView}
                  stageLabel="Nest"
                  listLabel="List"
                  glass={view === 'stage'}
                />
              }
              lenses={<LensBar lenses={LENSES} value={lens} onChange={(v) => setLens(v as NestLens)} />}
              legend={
                <Legend
                  title="Grading key"
                  collapsible
                  items={[
                    { label: 'Signed-up units (stitch marks)', color: 'var(--accent-9)' },
                    { label: 'Reference curve ghost line', color: 'var(--fg-muted)' },
                    { label: 'Unusual mix / unpaid flag', color: 'var(--warn-solid)' },
                  ]}
                />
              }
              bottomRight={
                <ViewAsSwitch
                  options={[
                    { value: 'organiser', label: 'Organiser' },
                    { value: 'participant', label: 'Participant' },
                  ]}
                  value={viewAs}
                  onChange={(v) => setViewAs(v as 'organiser' | 'participant')}
                />
              }
              side={
                <TodayPanel
                  bare
                  items={todayItems}
                  activeId={activeTodayId ?? undefined}
                  onSelect={handleTodaySelect}
                />
              }
              sideCount={todayItems.length}
              stage={
                <div className="w-full h-full lg:w-[calc(100%-var(--side-w,0px))] flex items-center justify-center">
                  <GradingNestSvg
                    order={computed.order}
                    lines={computed.lines}
                    counts={computed.counts}
                    mix={computed.mix}
                    tier={computed.tier}
                    moq={computed.moq}
                    schedule={computed.schedule}
                    lens={lens}
                    viewAs={viewAs}
                    currentUserSub={me.sub}
                    focusedSize={focusedSize}
                    focusedPanel={focusedPanel}
                    onSelectSize={(s) => {
                      setFocusedSize(s);
                      setFocusedPanel(null);
                    }}
                  />
                </div>
              }
              list={
                <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Size</Th>
                          <Th numeric>Sign-ups</Th>
                          <Th numeric>Reference</Th>
                          <Th numeric>Spares ({computed.order.bufferPct}%)</Th>
                          <Th numeric>Order Qty</Th>
                          <Th>Status</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {SIZES.map((s) => {
                          const dev = computed.mix.deviations.find((d) => d.size === s)!;
                          const sp = computed.spares.bySize[s];
                          return (
                            <Tr key={s}>
                              <Td className="font-medium">{SIZE_LABEL[s]}</Td>
                              <Td numeric>{computed.counts[s]}</Td>
                              <Td numeric>{dev.expected.toFixed(1)} ({REFERENCE_CURVE[s]}%)</Td>
                              <Td numeric>{sp}</Td>
                              <Td numeric>{computed.counts[s] + sp}</Td>
                              <Td>
                                {dev.flagged ? (
                                  <Badge tone="warn">Unusual ({dev.diff > 0 ? '+' : ''}{dev.diff.toFixed(1)})</Badge>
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

                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Participant</Th>
                          <Th>Size</Th>
                          <Th numeric>Qty</Th>
                          <Th numeric>Line Total</Th>
                          <Th>Payment</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {computed.lines.map((line) => (
                          <Tr key={line.id}>
                            <Td>{line.personName}</Td>
                            <Td>{SIZE_LABEL[line.size]}</Td>
                            <Td numeric>{line.qty}</Td>
                            <Td numeric>{formatMoney(line.qty * computed.tier.perHead)}</Td>
                            <Td>
                              <Badge tone={line.paid ? 'ok' : 'warn'}>
                                {line.paid ? 'Paid' : 'Unpaid'}
                              </Badge>
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </div>
              }
            />
          ) : null
        }
      </DataState>
    </AppShell>
  );
}
