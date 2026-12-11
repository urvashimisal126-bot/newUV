import React, { useState } from 'react';
import { useOperations } from '../../context/OperationsContext';

type TimelineMode = 'both' | 'bars' | 'line';

export function TimelineChart() {
  const { timeline, filters, setFilterPatch } = useOperations();
  const [mode, setMode] = useState<TimelineMode>('both');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (timeline.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        No daily timeline data matches the active filters.
      </div>
    );
  }

  const W = 680;
  const H = 280;
  const padL = 44;
  const padR = 16;
  const padT = 20;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxTotal = Math.max(...timeline.map((d) => d.total), 1);
  const slotW = plotW / timeline.length;
  const barW = Math.min(44, Math.max(12, slotW * 0.56));

  const linePoints = timeline
    .map((d, i) => {
      const x = padL + slotW * i + slotW / 2;
      const y = padT + plotH - (d.total / maxTotal) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const hovered = hoverIdx !== null ? timeline[hoverIdx] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          {(
            [
              { id: 'both', label: 'Bars + Line' },
              { id: 'bars', label: 'Bars' },
              { id: 'line', label: 'Line' },
            ] as { id: TimelineMode; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === m.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {hovered ? (
            <span>
              {hovered.label}: <strong>{hovered.total.toLocaleString()}</strong> total ·{' '}
              {hovered.open.toLocaleString()} open · {hovered.closed.toLocaleString()} closed
            </span>
          ) : (
            <span>Hover or click any day bar to filter</span>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[440px] h-auto select-none"
          role="img"
          aria-label="Daily 311 request volume timeline"
        >
          {/* Y-axis gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            const val = Math.round(maxTotal * t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="currentColor"
                  strokeDasharray="2 3"
                  className="text-slate-200 dark:text-slate-700"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {(mode === 'both' || mode === 'bars') &&
            timeline.map((d, i) => {
              const x = padL + slotW * i + (slotW - barW) / 2;
              const barH = Math.max(2, (d.total / maxTotal) * plotH);
              const y = padT + plotH - barH;
              const openH = d.total > 0 ? (d.open / d.total) * barH : 0;
              const isSelected = filters.day === d.dayKey;

              return (
                <g
                  key={d.dayKey}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  onClick={() =>
                    setFilterPatch({ day: isSelected ? 'ALL' : d.dayKey })
                  }
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={3}
                    className={
                      isSelected
                        ? 'fill-teal-700 dark:fill-teal-300'
                        : 'fill-teal-600/80 hover:fill-teal-600 dark:fill-teal-500/75 dark:hover:fill-teal-400'
                    }
                  />
                  {openH > 2 && (
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={openH}
                      rx={2}
                      className="fill-amber-500/80 dark:fill-amber-400/80 pointer-events-none"
                    />
                  )}
                  <text
                    x={x + barW / 2}
                    y={y - 6}
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-300 text-[10px] font-mono tabular-nums"
                  >
                    {d.total}
                  </text>
                </g>
              );
            })}

          {/* Line overlay */}
          {(mode === 'both' || mode === 'line') && (
            <>
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-slate-900 dark:text-slate-100 pointer-events-none"
                points={linePoints}
              />
              {timeline.map((d, i) => {
                const cx = padL + slotW * i + slotW / 2;
                const cy = padT + plotH - (d.total / maxTotal) * plotH;
                return (
                  <circle
                    key={`pt-${d.dayKey}`}
                    cx={cx}
                    cy={cy}
                    r={4}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                    onClick={() =>
                      setFilterPatch({ day: filters.day === d.dayKey ? 'ALL' : d.dayKey })
                    }
                    className="fill-white dark:fill-slate-900 stroke-slate-900 dark:stroke-slate-100 stroke-2 cursor-pointer"
                  />
                );
              })}
            </>
          )}

          {/* X labels */}
          {timeline.map((d, i) => {
            const cx = padL + slotW * i + slotW / 2;
            return (
              <text
                key={`lbl-${d.dayKey}`}
                x={cx}
                y={H - 12}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
              >
                {d.label}
              </text>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-teal-600 dark:bg-teal-400" />
          Closed / Total
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 dark:bg-amber-400" />
          Still Open
        </span>
      </div>
    </div>
  );
}
