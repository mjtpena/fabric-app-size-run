import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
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
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { SLACK_BUSINESS_DAYS } from '../domain/config';
import { computeSchedule, formatShortDate } from '../domain/rules';
import { loadOrderSnapshot, updateOrderSettings } from '../domain/store';

export function CalendarPage() {
  const { store, me, isAdmin } = useApp<Schema>();
  const [eventDate, setEventDate] = useState<string | null>(null);
  const [closesAt, setClosesAt] = useState<string | null>(null);
  const [productionDays, setProductionDays] = useState<string | null>(null);
  const [shippingDays, setShippingDays] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => loadOrderSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const computed = useMemo(() => {
    const data = state.data;
    if (!data?.activeOrder) return null;
    const base = data.activeOrder;
    const previewOrder = {
      ...base,
      eventDate: eventDate ? `${eventDate}T00:00:00.000Z` : base.eventDate,
      closesAt: closesAt ? `${closesAt}T00:00:00.000Z` : base.closesAt,
      productionDays: productionDays !== null ? Number(productionDays) : base.productionDays,
      shippingDays: shippingDays !== null ? Number(shippingDays) : base.shippingDays,
    };
    const schedule = computeSchedule(previewOrder, new Date());
    const isOrganiser = me.sub === base.organiserSub || isAdmin;
    return { base, previewOrder, schedule, isOrganiser };
  }, [state.data, eventDate, closesAt, productionDays, shippingDays, me.sub, isAdmin]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!computed) return;
    setErr(null);
    setSaving(true);
    try {
      await updateOrderSettings(store, computed.base, me.sub, {
        eventDate: computed.previewOrder.eventDate,
        closesAt: computed.previewOrder.closesAt,
        productionDays: computed.previewOrder.productionDays,
        shippingDays: computed.previewOrder.shippingDays,
      });
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not update schedule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <PageHeader title="Calendar" meta="Backward lead-time planner from event date" />
      <DataState state={state} isEmpty={() => !computed}>
        {() =>
          computed ? (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Last order date" value={formatShortDate(computed.schedule.lastOrderDate)} />
                <Stat label="Sign-up closes" value={formatShortDate(computed.previewOrder.closesAt)} />
                <Stat label="Event date" value={formatShortDate(computed.previewOrder.eventDate)} />
                <Stat label="Lead time" value={`${computed.schedule.totalLeadBusinessDays} business days`} />
              </StatStrip>

              {computed.schedule.closesAfterLastOrder && (
                <Callout tone="bad" title="Close date is past the last safe order date">
                  Sign-ups close on {formatShortDate(computed.previewOrder.closesAt)}, which is after{' '}
                  {formatShortDate(computed.schedule.lastOrderDate)}. Move the close date earlier or reduce lead time.
                </Callout>
              )}

              <Section title="Backward calculation">
                <form onSubmit={handleSave} className="space-y-4 max-w-xl">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Event date" htmlFor="cal-event">
                      <Input
                        id="cal-event"
                        type="date"
                        value={eventDate ?? computed.base.eventDate.slice(0, 10)}
                        onChange={(e) => setEventDate(e.target.value)}
                      />
                    </Field>
                    <Field label="Sign-up closes" htmlFor="cal-closes">
                      <Input
                        id="cal-closes"
                        type="date"
                        value={closesAt ?? computed.base.closesAt.slice(0, 10)}
                        onChange={(e) => setClosesAt(e.target.value)}
                      />
                    </Field>
                    <Field label="Production (business days)" htmlFor="cal-prod">
                      <Input
                        id="cal-prod"
                        type="number"
                        min={1}
                        max={30}
                        value={productionDays ?? String(computed.base.productionDays)}
                        onChange={(e) => setProductionDays(e.target.value)}
                      />
                    </Field>
                    <Field label="Shipping (business days)" htmlFor="cal-ship">
                      <Input
                        id="cal-ship"
                        type="number"
                        min={1}
                        max={20}
                        value={shippingDays ?? String(computed.base.shippingDays)}
                        onChange={(e) => setShippingDays(e.target.value)}
                      />
                    </Field>
                  </div>

                  <p className="text-sm text-muted">
                    Includes {SLACK_BUSINESS_DAYS} fixed business days of slack before the event.
                  </p>

                  <InlineError error={err} />

                  {computed.isOrganiser && (
                    <Button type="submit" disabled={saving}>
                      {saving ? 'Saving…' : 'Save schedule'}
                    </Button>
                  )}
                </form>
              </Section>
            </div>
          ) : null
        }
      </DataState>
    </AppShell>
  );
}
