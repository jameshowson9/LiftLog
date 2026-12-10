import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  bestEstimatedOneRepMax,
  convert,
  estimatedOneRepMax,
  formatDay,
  formatNumber,
  formatShortDay,
  parseDay,
  showWeight,
  topSet,
} from "../format";
import type { Entry, Unit } from "../types";
import { Segmented } from "./Segmented";

type Metric = "top" | "e1rm";

interface Point {
  date: string;
  t: number;
  value: number;
  detail: string;
}

const HEIGHT = 240;
const M = { top: 16, right: 20, bottom: 32, left: 52 };

function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) {
    const pad = Math.max(Math.abs(min) * 0.1, 5);
    min -= pad;
    max += pad;
  }
  const rawStep = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const start = Math.max(0, Math.floor(min / step) * step);
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

/** Line chart of the heaviest set (or estimated 1RM) per session over time. */
export function ProgressChart({ entries, unit }: { entries: Entry[]; unit: Unit }) {
  const [metric, setMetric] = useState<Metric>("top");
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(640);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(280, Math.floor(entry.contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // One point per day: the best value logged that day.
  const points = useMemo<Point[]>(() => {
    const byDay = new Map<string, Point>();
    for (const e of entries) {
      const top = topSet(e.sets);
      const raw = metric === "top" ? top.weight : bestEstimatedOneRepMax(e.sets);
      const value = convert(raw, e.unit, unit);
      const source =
        metric === "top"
          ? top
          : e.sets.reduce((a, b) => (estimatedOneRepMax(b) > estimatedOneRepMax(a) ? b : a));
      const detail = `${metric === "top" ? "Top set" : "From"} ${showWeight(source.weight, e.unit, unit)} ${unit} × ${source.reps}`;
      const existing = byDay.get(e.performedOn);
      if (!existing || value > existing.value) {
        byDay.set(e.performedOn, { date: e.performedOn, t: parseDay(e.performedOn).getTime(), value, detail });
      }
    }
    return [...byDay.values()].sort((a, b) => a.t - b.t);
  }, [entries, metric, unit]);

  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;

  const innerW = width - M.left - M.right;
  const innerH = HEIGHT - M.top - M.bottom;
  const ticks = niceTicks(Math.min(...points.map((p) => p.value)), Math.max(...points.map((p) => p.value)));
  const yMin = ticks[0]!;
  const yMax = ticks[ticks.length - 1]!;
  const x = (t: number) => (last.t === first.t ? M.left + innerW / 2 : M.left + ((t - first.t) / (last.t - first.t)) * innerW);
  const y = (v: number) => M.top + innerH - ((v - yMin) / (yMax - yMin || 1)) * innerH;

  // Date labels: first, last, and a few in between that don't collide.
  const xLabels: Point[] = [];
  const maxLabels = Math.max(2, Math.floor(innerW / 90));
  const stride = Math.max(1, Math.ceil(points.length / maxLabels));
  points.forEach((p, i) => {
    if (i % stride === 0 || i === points.length - 1) {
      const prev = xLabels[xLabels.length - 1];
      if (prev && x(p.t) - x(prev.t) < 70) {
        if (i === points.length - 1) xLabels[xLabels.length - 1] = p; // keep the latest date
        return;
      }
      xLabels.push(p);
    }
  });

  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const activePoint = active !== null ? points[active] : undefined;

  function nearestIndex(clientX: number, svg: SVGSVGElement): number {
    const px = clientX - svg.getBoundingClientRect().left;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.t) - px) < Math.abs(x(points[best]!.t) - px)) best = i;
    });
    return best;
  }

  function handleKey(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const current = active ?? points.length - 1;
    const next = e.key === "ArrowLeft" ? Math.max(0, current - 1) : Math.min(points.length - 1, current + 1);
    setActive(next);
  }

  const metricName = metric === "top" ? "Heaviest set" : "Estimated one-rep max";
  const summary =
    points.length === 1
      ? `${metricName}: ${formatNumber(first.value)} ${unit} on ${formatDay(first.date)}.`
      : `${metricName} per session, from ${formatNumber(first.value)} ${unit} on ${formatDay(first.date)} to ${formatNumber(last.value)} ${unit} on ${formatDay(last.date)}.`;

  return (
    <div className="chart">
      <div className="chart-head">
        <p className="chart-caption">
          {metric === "top"
            ? `Heaviest set each session, in ${unit}.`
            : `Estimated one-rep max each session (Epley formula), in ${unit}.`}
        </p>
        <Segmented<Metric>
          legend="Chart shows"
          hideLegend
          size="small"
          options={[
            { value: "top", label: "Heaviest set" },
            { value: "e1rm", label: "Est. 1RM" },
          ]}
          value={metric}
          onChange={setMetric}
        />
      </div>

      <div className="chart-plot" ref={wrapRef}>
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`${summary} Use the left and right arrow keys to read each session.`}
          tabIndex={0}
          onKeyDown={handleKey}
          onFocus={() => setActive(points.length - 1)}
          onBlur={() => setActive(null)}
          onPointerMove={(e: PointerEvent<SVGSVGElement>) => setActive(nearestIndex(e.clientX, e.currentTarget))}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line className="chart-grid" x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} />
              <text className="chart-tick" x={M.left - 10} y={y(t)} dy="0.32em" textAnchor="end">
                {formatNumber(t)}
              </text>
            </g>
          ))}
          {xLabels.map((p, i) => (
            <text
              key={p.date}
              className="chart-tick"
              x={x(p.t)}
              y={HEIGHT - 8}
              textAnchor={points.length === 1 ? "middle" : i === 0 ? "start" : p === last ? "end" : "middle"}
            >
              {formatShortDay(p.date)}
            </text>
          ))}

          {activePoint && (
            <line
              className="chart-crosshair"
              x1={x(activePoint.t)}
              x2={x(activePoint.t)}
              y1={M.top}
              y2={M.top + innerH}
            />
          )}
          {points.length > 1 && <path className="chart-line" d={path} />}
          {points.map((p, i) => (
            <circle
              key={p.date}
              className="chart-dot"
              cx={x(p.t)}
              cy={y(p.value)}
              r={i === active ? 6 : 4}
            />
          ))}
        </svg>

        {activePoint && (
          <div
            className="chart-tooltip"
            style={{
              left: Math.min(Math.max(x(activePoint.t), 90), width - 90),
              top: y(activePoint.value),
            }}
            aria-hidden="true"
          >
            <span className="chart-tooltip-date">{formatDay(activePoint.date)}</span>
            <strong>
              {formatNumber(activePoint.value)} {unit}
            </strong>
            <span>{activePoint.detail}</span>
          </div>
        )}
      </div>
      {points.length === 1 && <p className="hint">Log another session to see a trend line.</p>}
    </div>
  );
}
