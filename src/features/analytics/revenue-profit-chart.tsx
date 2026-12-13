"use client";

import { BarChart3, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBdt } from "@/lib/utils";
import type { FinancialAnalyticsResponse } from "@/types/api";

interface RevenueProfitChartProps {
  series: FinancialAnalyticsResponse["dailySeries"];
}

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  return `${monthNames[monthIdx] ?? parts[1]} ${day}`;
}

function formatAxisBdt(value: number): string {
  if (value === 0) return "৳0";
  if (value >= 1_000_000) return `৳${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `৳${Math.round(value / 1_000)}k`;
  return `৳${Math.round(value)}`;
}

interface Point {
  x: number;
  y: number;
}

/**
 * Generates a smooth monotone-clamped cubic Bezier SVG path so curves
 * never dip artificially below baseline yMax or overshoot peaks.
 */
function buildSmoothCurvePath(pts: Point[], yMin: number, yMax: number): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;

  const clampY = (y: number) => Math.max(yMin, Math.min(yMax, y));
  let path = `M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? pts[i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    path += ` C ${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }

  return path;
}

export function RevenueProfitChart({ series }: RevenueProfitChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [chartMode, setChartMode] = useState<"AREA" | "BARS">("AREA");
  const [showRevenue, setShowRevenue] = useState(true);
  const [showProfit, setShowProfit] = useState(true);

  const parsed = useMemo(
    () =>
      series.map((item) => {
        const rev = Math.max(0, Number(item.revenue) || 0);
        const profit = Number(item.profit) || 0;
        const marginPct = rev > 0 ? Math.round((profit / rev) * 100) : 0;
        return {
          ...item,
          rev,
          profit,
          marginPct,
          label: formatShortDate(item.date),
        };
      }),
    [series],
  );

  if (parsed.length === 0) {
    return null;
  }

  const totalRev = parsed.reduce((sum, d) => sum + d.rev, 0);
  const totalProfit = parsed.reduce((sum, d) => sum + d.profit, 0);
  const totalOrders = parsed.reduce((sum, d) => sum + d.orders, 0);
  const avgDailyRev = parsed.length > 0 ? totalRev / parsed.length : 0;
  const overallMargin =
    totalRev > 0 ? Math.round((totalProfit / totalRev) * 100) : 0;

  const peakDay = parsed.reduce((best, cur) =>
    cur.rev > best.rev ? cur : best,
  );

  const rawMax = Math.max(
    1,
    ...parsed.map((d) =>
      Math.max(showRevenue ? d.rev : 0, showProfit ? Math.max(0, d.profit) : 0),
    ),
  );
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const maxValue = Math.ceil(rawMax / magnitude) * magnitude;

  const hoveredDay =
    hoveredIdx !== null && hoveredIdx < parsed.length
      ? parsed[hoveredIdx]
      : null;

  const chartWidth = 840;
  const chartHeight = 265;
  const leftAxisWidth = 56;
  const paddingRight = 18;
  const paddingTop = 20;
  const paddingBottom = 30;
  const plotHeight = chartHeight - paddingTop - paddingBottom;
  const plotWidth = chartWidth - leftAxisWidth - paddingRight;
  const slotWidth = plotWidth / parsed.length;
  const barWidth = Math.min(18, Math.max(5, slotWidth * 0.34));
  const gap = Math.max(2, barWidth * 0.22);

  const gridRatios = [0, 0.25, 0.5, 0.75, 1];
  const labelInterval = parsed.length > 10 ? Math.ceil(parsed.length / 7) : 1;
  const baseLineY = paddingTop + plotHeight;

  const revPoints: Point[] = parsed.map((d, i) => ({
    x: leftAxisWidth + i * slotWidth + slotWidth / 2,
    y: paddingTop + plotHeight - (d.rev / maxValue) * plotHeight,
  }));
  const profitPoints: Point[] = parsed.map((d, i) => ({
    x: leftAxisWidth + i * slotWidth + slotWidth / 2,
    y:
      paddingTop +
      plotHeight -
      (Math.max(0, d.profit) / maxValue) * plotHeight,
  }));

  const revCurvePath = buildSmoothCurvePath(revPoints, paddingTop, baseLineY);
  const profitCurvePath = buildSmoothCurvePath(
    profitPoints,
    paddingTop,
    baseLineY,
  );
  const revAreaPath =
    revPoints.length > 0
      ? `${revCurvePath} L ${revPoints[revPoints.length - 1].x.toFixed(2)},${baseLineY.toFixed(2)} L ${revPoints[0].x.toFixed(2)},${baseLineY.toFixed(2)} Z`
      : "";
  const profitAreaPath =
    profitPoints.length > 0
      ? `${profitCurvePath} L ${profitPoints[profitPoints.length - 1].x.toFixed(2)},${baseLineY.toFixed(2)} L ${profitPoints[0].x.toFixed(2)},${baseLineY.toFixed(2)} Z`
      : "";

  const activePointX =
    hoveredIdx !== null ? (revPoints[hoveredIdx]?.x ?? leftAxisWidth) : null;
  const tooltipLeftPct =
    activePointX !== null ? (activePointX / chartWidth) * 100 : 50;
  const alignTooltipRight = tooltipLeftPct > 72;

  return (
    <Card className="overflow-hidden border-border/90 shadow-[0_6px_28px_-14px_rgba(12,14,20,0.1)]">
      <CardHeader className="flex flex-col gap-3 border-b border-border/70 bg-surface pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">
                Revenue &amp; Gross Profit Trend
              </CardTitle>
              <Badge variant="default" className="font-mono text-[11px]">
                Peak {peakDay.label}: {formatBdt(peakDay.rev)}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Daily sales velocity vs realized product profit ({parsed.length} days · {totalOrders} orders)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() =>
              setShowRevenue((prev) => (prev && !showProfit ? true : !prev))
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold transition-all cursor-pointer ${
              showRevenue
                ? "border-brand/35 bg-brand-soft/60 text-foreground"
                : "border-border bg-surface text-muted-foreground opacity-55"
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-brand" />
            Revenue
          </button>

          <button
            type="button"
            onClick={() =>
              setShowProfit((prev) => (prev && !showRevenue ? true : !prev))
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold transition-all cursor-pointer ${
              showProfit
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-border bg-surface text-muted-foreground opacity-55"
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Gross Profit
          </button>

          <div className="flex rounded-xl border border-border bg-surface-subtle p-0.5">
            <button
              type="button"
              onClick={() => setChartMode("AREA")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                chartMode === "AREA"
                  ? "bg-carbon text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Area
            </button>
            <button
              type="button"
              onClick={() => setChartMode("BARS")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                chartMode === "BARS"
                  ? "bg-carbon text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Bars
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {/* Clean Inline KPI Strip */}
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/70 bg-surface-subtle/70 px-4 py-3 sm:grid-cols-4">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Window Revenue
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold text-foreground sm:text-base">
              {formatBdt(totalRev)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Gross Profit
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold text-emerald-700 sm:text-base">
              {formatBdt(totalProfit)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Avg Daily Sales
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold text-foreground sm:text-base">
              {formatBdt(avgDailyRev)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Gross Margin
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold text-brand sm:text-base">
              {overallMargin}%
            </p>
          </div>
        </div>

        {/* High-Precision Responsive Chart Canvas */}
        <div className="relative w-full">
          {hoveredDay && activePointX !== null && (
            <div
              style={{
                left: `${tooltipLeftPct}%`,
                transform: alignTooltipRight
                  ? "translateX(-104%)"
                  : tooltipLeftPct < 24
                    ? "translateX(6%)"
                    : "translateX(-50%)",
              }}
              className="pointer-events-none absolute top-2 z-20 min-w-[168px] rounded-xl border border-white/10 bg-carbon/95 px-3.5 py-2.5 text-xs text-white shadow-2xl backdrop-blur-md transition-all duration-100"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-1.5">
                <span className="font-mono font-semibold text-white">
                  {hoveredDay.label}
                </span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                  {hoveredDay.orders} ord
                </span>
              </div>
              <div className="mt-1.5 space-y-1 font-mono text-[11px]">
                <div className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <span className="h-2 w-2 rounded-full bg-brand" />
                    Revenue
                  </span>
                  <span className="font-bold text-white">
                    {formatBdt(hoveredDay.rev)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Profit
                  </span>
                  <span className="font-bold text-emerald-400">
                    {formatBdt(hoveredDay.profit)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 pt-0.5 text-[10px] text-zinc-400">
                  <span>Margin</span>
                  <span className="text-amber-300">{hoveredDay.marginPct}%</span>
                </div>
              </div>
            </div>
          )}

          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="h-auto w-full select-none overflow-visible"
            role="img"
            aria-label="Daily Revenue vs Gross Product Profit Chart"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fa5100" stopOpacity="0.26" />
                <stop offset="65%" stopColor="#fa5100" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#fa5100" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
                <stop offset="70%" stopColor="#10b981" stopOpacity="0.05" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="spotlightBeam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0c0e14" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#0c0e14" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal gridlines + Y-Axis */}
            {gridRatios.map((ratio) => {
              const y = paddingTop + plotHeight * (1 - ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={leftAxisWidth}
                    x2={chartWidth - paddingRight}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeDasharray={ratio === 0 ? undefined : "3 4"}
                    className="text-border"
                    strokeWidth={ratio === 0 ? 1.2 : 0.85}
                  />
                  <text
                    x={leftAxisWidth - 10}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize={10.5}
                    className="fill-muted-foreground font-mono"
                  >
                    {formatAxisBdt(maxValue * ratio)}
                  </text>
                </g>
              );
            })}

            {/* Hover Spotlight Beam & Dashed Crosshair */}
            {hoveredIdx !== null && revPoints[hoveredIdx] && (
              <g>
                <rect
                  x={leftAxisWidth + hoveredIdx * slotWidth}
                  y={paddingTop}
                  width={slotWidth}
                  height={plotHeight}
                  rx={6}
                  fill="url(#spotlightBeam)"
                />
                <line
                  x1={revPoints[hoveredIdx].x}
                  x2={revPoints[hoveredIdx].x}
                  y1={paddingTop}
                  y2={baseLineY}
                  stroke="#0c0e14"
                  strokeOpacity={0.22}
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                />
              </g>
            )}

            {/* AREA / CURVE MODE */}
            {chartMode === "AREA" ? (
              <g>
                {showRevenue && (
                  <>
                    <path d={revAreaPath} fill="url(#revGrad)" />
                    <path
                      d={revCurvePath}
                      fill="none"
                      stroke="#fa5100"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {showProfit && (
                  <>
                    <path d={profitAreaPath} fill="url(#profitGrad)" />
                    <path
                      d={profitCurvePath}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth={2.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {parsed.map((d, i) => {
                  const isHovered = hoveredIdx === i;
                  const rx = revPoints[i].x;
                  const ry = revPoints[i].y;
                  const py = profitPoints[i].y;

                  return (
                    <g key={d.date}>
                      {showRevenue && (d.rev > 0 || isHovered) && (
                        <circle
                          cx={rx}
                          cy={ry}
                          r={isHovered ? 5.5 : 2.8}
                          fill="#ffffff"
                          stroke="#fa5100"
                          strokeWidth={isHovered ? 3 : 2}
                        />
                      )}
                      {showProfit && (d.profit > 0 || isHovered) && (
                        <circle
                          cx={rx}
                          cy={py}
                          r={isHovered ? 5.5 : 2.8}
                          fill="#ffffff"
                          stroke="#10b981"
                          strokeWidth={isHovered ? 3 : 2}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            ) : (
              /* GROUPED PILL BARS MODE */
              <g>
                {parsed.map((d, i) => {
                  const center = leftAxisWidth + i * slotWidth + slotWidth / 2;
                  const revHeight = Math.max(
                    d.rev > 0 ? 4 : 0,
                    (d.rev / maxValue) * plotHeight,
                  );
                  const profitHeight = Math.max(
                    d.profit > 0 ? 4 : 0,
                    (Math.max(0, d.profit) / maxValue) * plotHeight,
                  );
                  const isHovered = hoveredIdx === i;

                  const revX = showProfit
                    ? center - barWidth - gap / 2
                    : center - barWidth / 2;
                  const profitX = showRevenue
                    ? center + gap / 2
                    : center - barWidth / 2;

                  return (
                    <g key={d.date}>
                      {showRevenue && (
                        <rect
                          x={revX}
                          y={baseLineY - revHeight}
                          width={barWidth}
                          height={revHeight}
                          rx={4}
                          fill="#fa5100"
                          opacity={hoveredIdx !== null && !isHovered ? 0.38 : 0.92}
                        />
                      )}
                      {showProfit && (
                        <rect
                          x={profitX}
                          y={baseLineY - profitHeight}
                          width={barWidth}
                          height={profitHeight}
                          rx={4}
                          fill="#10b981"
                          opacity={hoveredIdx !== null && !isHovered ? 0.38 : 0.92}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* X-Axis Labels + Full-Height Interactive Hover Columns */}
            {parsed.map((d, i) => {
              const showLabel =
                i % labelInterval === 0 || i === parsed.length - 1;
              const slotX = leftAxisWidth + i * slotWidth;
              const center = slotX + slotWidth / 2;
              const isHovered = hoveredIdx === i;

              return (
                <g key={`hit-${d.date}`}>
                  {showLabel && (
                    <text
                      x={center}
                      y={chartHeight - 8}
                      textAnchor="middle"
                      fontSize={10.5}
                      className={
                        isHovered
                          ? "fill-foreground font-mono font-semibold"
                          : "fill-muted-foreground font-mono"
                      }
                    >
                      {d.label}
                    </text>
                  )}
                  <rect
                    x={slotX}
                    y={paddingTop}
                    width={slotWidth}
                    height={plotHeight + paddingBottom}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoveredIdx(i)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </CardContent>
    </Card>
  );
}
