import { formatMoney } from "@/lib/format";
import { Text, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

export type PieSlice = {
  key: string;
  label: string;
  amount: number;
  color: string;
};

type ExpensePieChartProps = {
  slices: PieSlice[];
  currency: string;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  centerLabel?: string;
};

/**
 * A donut chart built from stroked circles. Each slice is a dash on its own
 * circle, rotated so the slices stack instead of overlapping.
 */
export function ExpensePieChart({
  slices,
  currency,
  size = 168,
  strokeWidth = 22,
  trackColor = "#EEF7F1",
  centerLabel = "Spent",
}: ExpensePieChartProps) {
  const total = slices.reduce((sum, slice) => sum + slice.amount, 0);
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = slices.length > 1 ? 4 : 0;

  let offset = 0;

  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size}>
        <G rotation={-90} originX={center} originY={center}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={trackColor}
            strokeWidth={strokeWidth}
            fill="none"
          />

          {total > 0
            ? slices.map((slice) => {
                const arc = (slice.amount / total) * circumference;
                const visibleArc = Math.max(arc - gap, 0.5);
                const dashOffset = -offset;

                offset += arc;

                return (
                  <Circle
                    key={slice.key}
                    cx={center}
                    cy={center}
                    r={radius}
                    stroke={slice.color}
                    strokeWidth={strokeWidth}
                    fill="none"
                    strokeDasharray={[visibleArc, circumference - visibleArc]}
                    strokeDashoffset={dashOffset}
                  />
                );
              })
            : null}
        </G>
      </Svg>

      <View
        className="absolute items-center justify-center"
        style={{ maxWidth: size - strokeWidth * 2 }}
      >
        <Text className="text-muted text-[10px] font-semibold tracking-widest uppercase">
          {centerLabel}
        </Text>
        <Text
          className="text-foreground mt-0.5 text-base font-bold tabular-nums"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {formatMoney(total, currency)}
        </Text>
      </View>
    </View>
  );
}
