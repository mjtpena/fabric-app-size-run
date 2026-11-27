import { useMemo } from 'react';
import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import type { GroupOrder, OrderLine, SizeCode } from '../model';
import { CHEST_CM, SIZES, SIZE_LABEL } from '../domain/config';
import {
  formatMoney,
  formatShortDate,
  isLateJoiner,
  type MoqStatus,
  type ScheduleAnalysis,
  type SizeMixAnalysis,
  type TierPriceResult,
} from '../domain/rules';

export type NestLens = 'count' | 'deviation' | 'cost' | 'paid' | 'late';

interface GradingNestSvgProps {
  order: GroupOrder;
  lines: OrderLine[];
  counts: Record<SizeCode, number>;
  mix: SizeMixAnalysis;
  tier: TierPriceResult;
  moq: MoqStatus;
  schedule: ScheduleAnalysis;
  lens: NestLens;
  viewAs: 'organiser' | 'participant';
  currentUserSub: string;
  focusedSize: SizeCode | null;
  focusedPanel: 'ladder' | 'calendar' | null;
  onSelectSize: (size: SizeCode | null) => void;
}

function sweaterPath(cx: number, cy: number, chestCm: number): string {
  const scale = chestCm / 136;
  const bodyW = 148 * scale;
  const bodyH = 228 * scale;
  const sleeveW = 58 * scale;
  const sleeveH = 112 * scale;
  const neckW = 36 * scale;
  const neckD = 16 * scale;

  const top = cy - bodyH / 2;
  const bot = cy + bodyH / 2;
  const left = cx - bodyW / 2;
  const right = cx + bodyW / 2;
  const shY = top + 20 * scale;
  const armY = top + 64 * scale;

  return [
    `M ${cx - neckW} ${top}`,
    `Q ${cx} ${top + neckD * 2} ${cx + neckW} ${top}`,
    `L ${right - 6 * scale} ${shY}`,
    `L ${right + sleeveW} ${shY + sleeveH}`,
    `L ${right + sleeveW - 22 * scale} ${shY + sleeveH + 14 * scale}`,
    `L ${right} ${armY + 20 * scale}`,
    `L ${right} ${bot}`,
    `L ${left} ${bot}`,
    `L ${left} ${armY + 20 * scale}`,
    `L ${left - sleeveW + 22 * scale} ${shY + sleeveH + 14 * scale}`,
    `L ${left - sleeveW} ${shY + sleeveH}`,
    `L ${left + 6 * scale} ${shY}`,
    'Z',
  ].join(' ');
}

export function GradingNestSvg({
  order,
  lines,
  counts,
  mix,
  tier,
  moq,
  schedule,
  lens,
  viewAs,
  currentUserSub,
  focusedSize,
  focusedPanel,
  onSelectSize,
}: GradingNestSvgProps) {
  const reducedMotion = useReducedMotion();
  const t = useThemeColors();
  const C = {
    bg: t.world.ground,
    surface: t.surface,
    border: t.line,
    line: t.line,
    fg: t.text,
    muted: t.muted,
    accent: t.accent[8] ?? '#0d9488',
    accentText: t.accent[10] ?? t.accent[8] ?? '#0f766e',
    warn: t.warn,
    bad: t.bad,
  };

  const statsBySize = useMemo(() => {
    const out: Record<SizeCode, { paid: number; late: number; mine: number }> = {
      xs: { paid: 0, late: 0, mine: 0 },
      s: { paid: 0, late: 0, mine: 0 },
      m: { paid: 0, late: 0, mine: 0 },
      l: { paid: 0, late: 0, mine: 0 },
      xl: { paid: 0, late: 0, mine: 0 },
      xxl: { paid: 0, late: 0, mine: 0 },
      xxxl: { paid: 0, late: 0, mine: 0 },
    };
    for (const line of lines) {
      if (line.paid) out[line.size].paid += line.qty;
      if (isLateJoiner(line, order.closesAt)) out[line.size].late += line.qty;
      if (line.personSub === currentUserSub) out[line.size].mine += line.qty;
    }
    return out;
  }, [lines, order.closesAt, currentUserSub]);

  const maxCount = Math.max(1, ...SIZES.map((s) => counts[s]), ...mix.deviations.map((d) => Math.ceil(d.expected)));
  const cx = 310;
  const cy = 238;

  const ladderX = 635;
  const ladderTop = 68;
  const ladderBot = 336;
  const maxBreakQty = Math.max(48, ...tier.sortedBreaks.map((b) => b.minQty), tier.total + 4);
  const yForQty = (qty: number) => {
    const ratio = Math.min(1, Math.max(0, qty / maxBreakQty));
    return ladderBot - ratio * (ladderBot - ladderTop);
  };

  return (
    <div className="w-full h-full flex items-center justify-center p-2 sm:p-4 select-none">
      <svg
        viewBox="0 0 880 510"
        className="w-full h-full max-h-[calc(100vh-120px)] max-w-[1040px]"
        role="img"
        aria-label={`Tailor grading nest for ${order.name}, ${tier.total} sign-ups at ${formatMoney(tier.perHead)} per head`}
        data-testid="grading-nest-svg"
      >
        <defs>
          <pattern id="tailor-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke={C.line} strokeWidth="0.7" />
          </pattern>
          <pattern id="knit-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="8" stroke={C.accent} strokeWidth="1.2" strokeOpacity="0.22" />
          </pattern>
          {SIZES.map((s) => (
            <clipPath id={`clip-${s}`} key={s}>
              <path d={sweaterPath(cx, cy, CHEST_CM[s])} />
            </clipPath>
          ))}
        </defs>

        <rect x="16" y="16" width="848" height="478" rx="16" fill={C.surface} stroke={C.line} strokeWidth="1" />
        <rect x="16" y="16" width="848" height="478" rx="16" fill="url(#tailor-grid)" />

        <text x="38" y="44" fill={C.muted} fontSize="11" fontWeight="600" letterSpacing="0.08em">
          GRADING NEST · CHEST 92–136 CM
        </text>
        <text x="635" y="44" fill={C.muted} fontSize="11" fontWeight="600" letterSpacing="0.08em">
          PRICE BREAK LADDER
        </text>

        {[...SIZES].reverse().map((size) => {
          const chest = CHEST_CM[size];
          const dev = mix.deviations.find((d) => d.size === size)!;
          const count = counts[size];
          const st = statsBySize[size];
          const isFocused = focusedSize === size;
          const isMine = viewAs === 'participant' && st.mine > 0;

          let metric = count;
          if (lens === 'paid') metric = st.paid;
          else if (lens === 'late') metric = st.late;

          const scale = chest / 136;
          const bodyH = 228 * scale;
          const bot = cy + bodyH / 2;
          const fillH = Math.min(bodyH * 0.86, (metric / maxCount) * bodyH * 0.82);
          const expectedH = Math.min(bodyH * 0.86, (dev.expected / maxCount) * bodyH * 0.82);

          let stroke = C.border;
          let strokeWidth = 1.25;
          let fillTint = C.accent;
          let fillOpacity = 0.08;

          if (lens === 'deviation' && dev.flagged) {
            stroke = C.warn;
            strokeWidth = 2.4;
            fillTint = C.warn;
            fillOpacity = 0.16;
          } else if (lens === 'paid') {
            const paidRatio = count > 0 ? st.paid / count : 1;
            stroke = paidRatio < 1 ? C.warn : C.accent;
            strokeWidth = paidRatio < 1 ? 1.8 : 1.5;
            fillTint = paidRatio < 1 ? C.warn : C.accent;
            fillOpacity = 0.13;
          } else if (lens === 'late' && st.late > 0) {
            stroke = C.accent;
            strokeWidth = 2;
            fillOpacity = 0.16;
          } else if (isMine) {
            stroke = C.accent;
            strokeWidth = 2.4;
            fillOpacity = 0.18;
          } else if (dev.flagged) {
            stroke = C.warn;
            strokeWidth = 1.9;
          }

          if (isFocused) {
            stroke = C.accent;
            strokeWidth = 2.8;
            fillOpacity = 0.22;
          }

          const pathD = sweaterPath(cx, cy, chest);
          const sizeIdx = SIZES.indexOf(size);
          const shAnchorX = cx + (148 * scale) / 2 - 4;
          const shAnchorY = cy - bodyH / 2 + 20 * scale;
          const labelX = cx + 162;
          const labelY = 98 + (6 - sizeIdx) * 26;

          const markCount = Math.min(count, 18);
          const marksPerRow = Math.max(3, Math.floor((110 * scale) / 10));

          return (
            <g
              key={size}
              className="cursor-pointer"
              onClick={() => onSelectSize(isFocused ? null : size)}
              data-testid={`nest-size-${size}`}
            >
              <path
                d={pathD}
                fill={C.surface}
                fillOpacity={0.35}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={size === 'xs' || size === 'm' || size === 'xl' ? 'none' : '5 3'}
                style={{ transition: reducedMotion ? 'none' : 'stroke-width 180ms ease, stroke 180ms ease' }}
              />

              <g clipPath={`url(#clip-${size})`}>
                {fillH > 0 && (
                  <>
                    <rect x={cx - 160} y={bot - fillH} width="320" height={fillH} fill={fillTint} fillOpacity={fillOpacity} />
                    <rect x={cx - 160} y={bot - fillH} width="320" height={fillH} fill="url(#knit-hatch)" />
                  </>
                )}
                {expectedH > 0 && (
                  <line
                    x1={cx - 140}
                    y1={bot - expectedH}
                    x2={cx + 140}
                    y2={bot - expectedH}
                    stroke={C.muted}
                    strokeWidth="1.1"
                    strokeDasharray="3 3"
                    strokeOpacity="0.75"
                  />
                )}
                {Array.from({ length: markCount }).map((_, idx) => {
                  const row = Math.floor(idx / marksPerRow);
                  const col = idx % marksPerRow;
                  const rowWidth = Math.min(markCount - row * marksPerRow, marksPerRow) * 9;
                  const mx = cx - rowWidth / 2 + col * 9 + 2;
                  const my = bot - 10 - row * 9;
                  const isPaidMark = idx < st.paid;
                  return (
                    <rect
                      key={idx}
                      x={mx}
                      y={my}
                      width="5"
                      height="5"
                      rx="1"
                      fill={
                        lens === 'paid' && !isPaidMark
                          ? C.warn
                          : dev.flagged && lens === 'deviation'
                            ? C.warn
                            : C.accent
                      }
                      fillOpacity={isFocused || isMine ? 0.95 : 0.72}
                    />
                  );
                })}
              </g>

              <line
                x1={shAnchorX}
                y1={shAnchorY}
                x2={labelX - 4}
                y2={labelY - 3}
                stroke={dev.flagged ? C.warn : C.border}
                strokeWidth={isFocused ? 1.4 : 0.8}
                strokeDasharray="2 2"
              />
              <g transform={`translate(${labelX}, ${labelY})`}>
                <rect
                  x="-2"
                  y="-11"
                  width={isMine ? 66 : 54}
                  height="17"
                  rx="4"
                  fill={isFocused || isMine ? C.accent : C.bg}
                  stroke={dev.flagged ? C.warn : C.border}
                  strokeWidth="1"
                />
                <text
                  x="5"
                  y="1"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                  fill={isFocused || isMine ? '#ffffff' : C.fg}
                >
                  {SIZE_LABEL[size]} · {count}
                  {isMine ? ' ★' : ''}
                </text>
              </g>
            </g>
          );
        })}

        {focusedSize && (() => {
          const dev = mix.deviations.find((d) => d.size === focusedSize)!;
          const st = statsBySize[focusedSize];
          return (
            <g transform="translate(36, 62)">
              <rect
                x="0"
                y="0"
                width="176"
                height="86"
                rx="10"
                fill={C.bg}
                stroke={dev.flagged ? C.warn : C.accent}
                strokeWidth="1.2"
              />
              <text x="12" y="20" fill={C.fg} fontSize="12" fontWeight="700">
                Size {SIZE_LABEL[focusedSize]} · {CHEST_CM[focusedSize]} cm
              </text>
              <text x="12" y="38" fill={C.muted} fontSize="10.5">
                Signed up: {counts[focusedSize]} (ref {dev.expected.toFixed(1)})
              </text>
              <text x="12" y="54" fill={C.muted} fontSize="10.5">
                Paid: {st.paid}/{counts[focusedSize]} · Late: {st.late}
              </text>
              <text x="12" y="72" fill={dev.flagged ? C.warn : C.accentText} fontSize="10.5" fontWeight="600">
                {dev.flagged ? `Unusual mix (${dev.diff > 0 ? '+' : ''}${dev.diff.toFixed(1)})` : 'Within reference curve'}
              </text>
            </g>
          );
        })()}

        <g transform={`translate(${ladderX}, 0)`} data-testid="price-ladder-svg">
          <rect
            x="-14"
            y="54"
            width="224"
            height="340"
            rx="12"
            fill={C.bg}
            fillOpacity="0.82"
            stroke={focusedPanel === 'ladder' ? C.accent : C.line}
            strokeWidth={focusedPanel === 'ladder' ? 2 : 1}
          />
          <line x1="26" y1={ladderTop} x2="26" y2={ladderBot} stroke={C.border} strokeWidth="3" strokeLinecap="round" />
          <line x1="58" y1={ladderTop} x2="58" y2={ladderBot} stroke={C.border} strokeWidth="3" strokeLinecap="round" />
          <line x1="42" y1={ladderBot} x2="42" y2={yForQty(tier.total)} stroke={C.accent} strokeWidth="6" strokeLinecap="round" />

          {(() => {
            const moqY = yForQty(order.moq);
            return (
              <g>
                <line x1="18" y1={moqY} x2="66" y2={moqY} stroke={moq.met ? C.accent : C.warn} strokeWidth="1.5" strokeDasharray="3 2" />
                <text x="76" y={moqY - 12} fill={moq.met ? C.muted : C.warn} fontSize="9.5" fontWeight="600">
                  MOQ {order.moq} {moq.met ? '✓' : `(-${moq.shortfall})`}
                </text>
              </g>
            );
          })()}

          {tier.sortedBreaks.map((b) => {
            const y = yForQty(b.minQty);
            const reached = tier.total >= b.minQty;
            const perHeadAtRung = b.unitPrice + order.setupFee / b.minQty;
            return (
              <g key={b.id}>
                <line x1="22" y1={y} x2="62" y2={y} stroke={reached ? C.accent : C.muted} strokeWidth="3" strokeLinecap="round" />
                <text
                  x="76"
                  y={y + 3}
                  fill={reached ? C.fg : C.muted}
                  fontSize="11"
                  fontWeight={reached ? '700' : '500'}
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {b.minQty}+ · {formatMoney(perHeadAtRung)}
                </text>
                <text x="76" y={y + 15} fill={C.muted} fontSize="9.5">
                  {formatMoney(b.unitPrice)} unit + setup
                </text>
              </g>
            );
          })}

          {(() => {
            const curY = yForQty(tier.total);
            return (
              <g transform={`translate(0, ${curY})`}>
                <circle cx="42" cy="0" r="9" fill={C.accent} stroke={C.bg} strokeWidth="2.5" />
                <text x="42" y="3.5" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="700" fontFamily="ui-monospace, SFMono-Regular, monospace">
                  {tier.total}
                </text>
              </g>
            );
          })()}

          <text x="0" y="362" fill={C.fg} fontSize="11.5" fontWeight="700" fontFamily="ui-monospace, SFMono-Regular, monospace">
            Now: {formatMoney(tier.perHead)} / head
          </text>
          <text x="0" y="378" fill={C.accentText} fontSize="10" fontWeight="600">
            {tier.nextBreak
              ? `+${tier.nextBreak.unitsNeeded} units → ${formatMoney(tier.nextBreak.nextPerHead)} (save ${formatMoney(tier.nextBreak.savingPerHead)})`
              : 'Top price tier unlocked'}
          </text>
        </g>

        <g transform="translate(36, 412)" data-testid="countdown-strip-svg">
          <rect
            x="0"
            y="0"
            width="808"
            height="64"
            rx="12"
            fill={C.bg}
            stroke={schedule.closesAfterLastOrder ? C.bad : focusedPanel === 'calendar' ? C.accent : C.line}
            strokeWidth={schedule.closesAfterLastOrder || focusedPanel === 'calendar' ? 1.8 : 1}
          />
          <text x="16" y="23" fill={C.muted} fontSize="10" fontWeight="600" letterSpacing="0.06em">
            BACKWARD ORDER CLOCK · {order.productionDays}D PROD + {order.shippingDays}D SHIP + 2D SLACK
          </text>
          <text x="16" y="46" fill={C.fg} fontSize="13" fontWeight="700" fontFamily="ui-monospace, SFMono-Regular, monospace">
            Last order: {formatShortDate(schedule.lastOrderDate)}
          </text>
          <text x="240" y="46" fill={schedule.closesAfterLastOrder ? C.bad : C.muted} fontSize="12" fontWeight="600">
            Closes: {formatShortDate(order.closesAt)}
            {schedule.closesAfterLastOrder ? ' · PAST LAST ORDER DATE' : ''}
          </text>
          <text x="612" y="46" fill={C.fg} fontSize="12" fontWeight="600" fontFamily="ui-monospace, SFMono-Regular, monospace">
            Event: {formatShortDate(order.eventDate)}
          </text>
          <text x="792" y="23" textAnchor="end" fill={schedule.daysToLastOrder <= 3 ? C.warn : C.accentText} fontSize="11" fontWeight="700" fontFamily="ui-monospace, SFMono-Regular, monospace">
            {schedule.daysToLastOrder >= 0 ? `${schedule.daysToLastOrder}d to order` : `${Math.abs(schedule.daysToLastOrder)}d overdue`}
          </text>
        </g>
      </svg>
    </div>
  );
}
