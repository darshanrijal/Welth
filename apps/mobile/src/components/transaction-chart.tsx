import { Transaction } from "@repo/server/router";
import { useMemo, useState } from "react";
import {
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

export type DayPoint = {
  date: Date;
  label: string;
  income: number;
  expense: number;
};

const DAY_MS = 86_400_000;
const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const keyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * One point per day, ending on the day of the latest transaction.
 * Covers up to `days` days, but never fewer than `minDays` so the line has shape.
 */
export function buildDailySeries(
  transactions: Transaction[],
  days = 30,
  minDays = 7,
): DayPoint[] {
  if (transactions.length === 0) return [];

  let earliest = Infinity;
  let latest = -Infinity;
  for (const t of transactions) {
    const ms = t.date.getTime();
    if (ms < earliest) earliest = ms;
    if (ms > latest) latest = ms;
  }

  const end = startOfDay(new Date(latest));
  const earliestDay = startOfDay(new Date(earliest));

  let start = addDays(end, -(days - 1));
  if (earliestDay > start) start = earliestDay;
  const span = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
  if (span < minDays) start = addDays(end, -(minDays - 1));

  const buckets = new Map<string, { income: number; expense: number }>();
  for (const t of transactions) {
    const key = keyOf(t.date);
    const b = buckets.get(key) ?? { income: 0, expense: 0 };

    if (t.type === "INCOME") {
      b.income += t.amount;
    } else if (t.type === "EXPENSE") {
      b.expense += t.amount;
    }

    buckets.set(key, b);
  }

  const series: DayPoint[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const b = buckets.get(keyOf(d));
    series.push({
      date: d,
      label: d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      income: b?.income ?? 0,
      expense: b?.expense ?? 0,
    });
  }
  return series;
}

// ───────── chart ─────────

const HEIGHT = 170;
const PAD = { top: 12, bottom: 8, x: 8 };
const INCOME = "#0F9D6E";
const EXPENSE = "#EF4444";
const GRID = "#DCEFE4";

type Pt = { x: number; y: number };

// Smooth line: horizontal control points never overshoot the data.
function smoothPath(points: Pt[]): string {
  if (points.length === 0) return "";
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

type Props = {
  data: DayPoint[];
  formatAmount: (amount: number) => string;
};

export function TransactionsChart({ data, formatAmount }: Props) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  const geo = useMemo(() => {
    if (width === 0 || data.length === 0) return null;

    const innerW = width - PAD.x * 2;
    const innerH = HEIGHT - PAD.top - PAD.bottom;
    const peak = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
    const max = peak * 1.1;
    const step = data.length > 1 ? innerW / (data.length - 1) : 0;

    const x = (i: number) => (data.length > 1 ? PAD.x + i * step : width / 2);
    const y = (v: number) => PAD.top + (1 - v / max) * innerH;

    return {
      peak,
      step,
      income: data.map((d, i) => ({ x: x(i), y: y(d.income) })),
      expense: data.map((d, i) => ({ x: x(i), y: y(d.expense) })),
      grid: [0, 0.5, 1].map((f) => PAD.top + f * innerH),
    };
  }, [data, width]);

  const sel = selected !== null && selected < data.length ? selected : null;

  const onLayout = (e: LayoutChangeEvent) =>
    setWidth(e.nativeEvent.layout.width);

  const onPress = (e: GestureResponderEvent) => {
    if (!geo || data.length === 0) return;
    const raw =
      data.length > 1
        ? Math.round((e.nativeEvent.locationX - PAD.x) / geo.step)
        : 0;
    const i = Math.min(data.length - 1, Math.max(0, raw));
    setSelected((prev) => (prev === i ? null : i));
  };

  if (data.length === 0) {
    return (
      <View className="h-40 items-center justify-center">
        <Text className="text-muted text-sm">No data to chart</Text>
      </View>
    );
  }

  const point = sel !== null ? data[sel] : null;

  return (
    <View>
      {/* Legend */}
      <View className="mb-2 flex-row items-center gap-4">
        <View className="flex-row items-center gap-1.5">
          <View
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: INCOME }}
          />
          <Text className="text-subtle text-xs font-medium">Income</Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <View
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: EXPENSE }}
          />
          <Text className="text-subtle text-xs font-medium">Expense</Text>
        </View>
        <Text className="text-muted ml-auto text-xs">
          Peak {formatAmount(geo?.peak ?? 0)}
        </Text>
      </View>

      {/* Readout */}
      <View className="mb-1 h-5 justify-center">
        {point ? (
          <Text
            className="text-foreground text-xs font-medium"
            numberOfLines={1}
          >
            {point.label} ·{" "}
            <Text className="text-success">+{formatAmount(point.income)}</Text>
            {" · "}
            <Text className="text-error">-{formatAmount(point.expense)}</Text>
          </Text>
        ) : (
          <Text className="text-muted text-xs">
            Tap the chart to inspect a day
          </Text>
        )}
      </View>

      <Pressable
        onPress={onPress}
        onLayout={onLayout}
        accessibilityLabel="Daily income and expense chart"
      >
        <Svg width={width} height={HEIGHT} pointerEvents="none">
          {geo?.grid.map((gy, i) => (
            <Line
              key={i}
              x1={PAD.x}
              x2={width - PAD.x}
              y1={gy}
              y2={gy}
              stroke={GRID}
              strokeWidth={1}
            />
          ))}

          {geo && (
            <>
              <Path
                d={smoothPath(geo.income)}
                stroke={INCOME}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <Path
                d={smoothPath(geo.expense)}
                stroke={EXPENSE}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />

              {sel !== null && (
                <>
                  <Line
                    x1={geo.income[sel].x}
                    x2={geo.income[sel].x}
                    y1={PAD.top}
                    y2={HEIGHT - PAD.bottom}
                    stroke={GRID}
                    strokeWidth={1.5}
                  />
                  <Circle
                    cx={geo.income[sel].x}
                    cy={geo.income[sel].y}
                    r={5}
                    fill="#fff"
                    stroke={INCOME}
                    strokeWidth={2.5}
                  />
                  <Circle
                    cx={geo.expense[sel].x}
                    cy={geo.expense[sel].y}
                    r={5}
                    fill="#fff"
                    stroke={EXPENSE}
                    strokeWidth={2.5}
                  />
                </>
              )}
            </>
          )}
        </Svg>
      </Pressable>

      {/* X-axis labels */}
      <View className="mt-1 flex-row justify-between px-2">
        <Text className="text-muted text-xs">{data[0].label}</Text>
        <Text className="text-muted text-xs">
          {data[data.length - 1].label}
        </Text>
      </View>
    </View>
  );
}
