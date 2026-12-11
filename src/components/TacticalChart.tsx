import React, { useMemo, useState } from "react";

export interface ChartSeriesItem {
  id: string;
  label: string;
  color: string;
  unit?: string;
  points: { time: string; value: number | null }[];
}

interface TacticalChartProps {
  series: ChartSeriesItem[];
  height?: number;
  maxFixed?: number;
  emptyLabel?: string;
}

export const TacticalChart: React.FC<TacticalChartProps> = ({
  series,
  height = 148,
  maxFixed,
  emptyLabel = "NO TELEMETRY DATA",
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const normalized = useMemo(() => {
    const validSeries = series.filter((s) => s.points.some((p) => p.value !== null));
    if (validSeries.length === 0) return null;

    const maxLen = Math.max(...validSeries.map((s) => s.points.length));
    if (maxLen < 2) return null;

    let maxVal = maxFixed ?? 0;
    if (!maxFixed) {
      for (const s of validSeries) {
        for (const p of s.points) {
          if (p.value !== null && p.value > maxVal) maxVal = p.value;
        }
      }
      maxVal = maxVal <= 0 ? 10 : maxVal * 1.15;
    }

    return { validSeries, maxLen, maxVal };
  }, [series, maxFixed]);

  if (!normalized) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center border border-white/10 bg-black/50 font-mono-num text-[11px] uppercase tracking-widest text-white/30"
      >
        {emptyLabel}
      </div>
    );
  }

  const { validSeries, maxLen, maxVal } = normalized;
  const W = 520;
  const H = height;
  const padL = 34;
  const padR = 10;
  const padT = 10;
  const padB = 20;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xAt = (idx: number, len: number) =>
    padL + (len <= 1 ? 0 : (idx / (len - 1)) * innerW);
  const yAt = (val: number) =>
    padT + innerH - Math.max(0, Math.min(1, val / maxVal)) * innerH;

  const gridTicks = [0, 0.5, 1];
  const baseSeries = validSeries[0];
  const hoverTime =
    hoverIdx !== null && baseSeries.points[hoverIdx]
      ? new Date(baseSeries.points[hoverIdx].time).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : null;

  return (
    <div className="relative border border-white/10 bg-black/55 p-2.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num">
        <div className="flex flex-wrap items-center gap-3">
          {validSeries.map((s) => {
            const pt =
              hoverIdx !== null
                ? s.points[Math.min(hoverIdx, s.points.length - 1)]
                : [...s.points].reverse().find((p) => p.value !== null);
            return (
              <span key={s.id} className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-3" style={{ backgroundColor: s.color }} />
                <span className="text-white/55">{s.label}</span>
                <span className="font-semibold text-white">
                  {pt?.value !== null && pt?.value !== undefined
                    ? `${pt.value.toFixed(1)}${s.unit ?? ""}`
                    : "--"}
                </span>
              </span>
            );
          })}
        </div>
        {hoverTime && <span className="text-white/80">{hoverTime}</span>}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full select-none overflow-visible"
        style={{ height }}
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * W;
          const clamped = Math.max(padL, Math.min(W - padR, relX));
          const ratio = (clamped - padL) / innerW;
          setHoverIdx(Math.round(ratio * (maxLen - 1)));
        }}
      >
        {gridTicks.map((t) => {
          const y = padT + innerH * (1 - t);
          const v = maxVal * t;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="rgba(255,255,255,0.08)"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fill="rgba(255,255,255,0.38)"
                fontSize="9"
                fontFamily="var(--font-mono)"
              >
                {v >= 100 ? Math.round(v) : v.toFixed(0)}
              </text>
            </g>
          );
        })}

        {validSeries.map((s) => {
          const segments: string[] = [];
          let current = "";
          s.points.forEach((p, idx) => {
            if (p.value === null) {
              if (current) {
                segments.push(current);
                current = "";
              }
              return;
            }
            const x = xAt(idx, s.points.length);
            const y = yAt(p.value);
            current += current
              ? ` L ${x.toFixed(1)} ${y.toFixed(1)}`
              : `M ${x.toFixed(1)} ${y.toFixed(1)}`;
          });
          if (current) segments.push(current);

          return (
            <g key={s.id}>
              {segments.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={1.6}
                  strokeLinejoin="miter"
                />
              ))}
            </g>
          );
        })}

        {hoverIdx !== null && (
          <g>
            <line
              x1={xAt(hoverIdx, maxLen)}
              y1={padT}
              x2={xAt(hoverIdx, maxLen)}
              y2={H - padB}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth={1}
              strokeDasharray="2 2"
            />
            {validSeries.map((s) => {
              const idx = Math.min(hoverIdx, s.points.length - 1);
              const pt = s.points[idx];
              if (!pt || pt.value === null) return null;
              return (
                <circle
                  key={s.id}
                  cx={xAt(idx, s.points.length)}
                  cy={yAt(pt.value)}
                  r={2.8}
                  fill={s.color}
                  stroke="#08090b"
                  strokeWidth={1.2}
                />
              );
            })}
          </g>
        )}

        <text
          x={padL}
          y={H - 4}
          fill="rgba(255,255,255,0.35)"
          fontSize="9"
          fontFamily="var(--font-mono)"
        >
          {new Date(baseSeries.points[0].time).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </text>
        <text
          x={W - padR}
          y={H - 4}
          textAnchor="end"
          fill="rgba(255,255,255,0.35)"
          fontSize="9"
          fontFamily="var(--font-mono)"
        >
          {new Date(baseSeries.points[baseSeries.points.length - 1].time).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </text>
      </svg>
    </div>
  );
};
