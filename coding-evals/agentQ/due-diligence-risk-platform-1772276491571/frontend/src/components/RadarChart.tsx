import {
  Radar,
  RadarChart as RechartsRadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";

// ═══════════════════════════════════════════════════════════════════════════════
// REUSABLE RADAR CHART COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

interface RadarChartProps {
  /** Array of data points. Each must have a `subject` key and a numeric value key. */
  data: Array<{ subject: string; [key: string]: any }>;
  /** The key in data objects to use for the radar values. Defaults to "A". */
  dataKey?: string;
  /** Max value for the radial axis. Defaults to 10. */
  maxValue?: number;
  /** Height of the chart container in pixels. Defaults to 280. */
  height?: number;
  /** Stroke color for the radar area. Defaults to recharts blue. */
  strokeColor?: string;
  /** Fill color for the radar area. Defaults to recharts blue. */
  fillColor?: string;
  /** Fill opacity. Defaults to 0.2. */
  fillOpacity?: number;
  /** Stroke width. Defaults to 2. */
  strokeWidth?: number;
  /** Theme: "dark" or "light". Adjusts grid/axis colors. Defaults to "dark". */
  theme?: "dark" | "light";
  /** Radar name for tooltip. Defaults to "Score". */
  radarName?: string;
}

export default function RadarChart({
  data,
  dataKey = "A",
  maxValue = 10,
  height = 280,
  strokeColor = "rgba(59,130,246,0.8)",
  fillColor = "rgba(59,130,246,0.2)",
  fillOpacity = 0.6,
  strokeWidth = 2,
  theme = "dark",
  radarName = "Score",
}: RadarChartProps) {
  if (!data || data.length < 3) {
    return (
      <div
        className="flex items-center justify-center text-sm"
        style={{ height }}
      >
        <span className={theme === "dark" ? "text-slate-500" : "text-gray-500"}>
          Insufficient data for radar chart
        </span>
      </div>
    );
  }

  const gridStroke =
    theme === "dark" ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.08)";
  const angleTick =
    theme === "dark"
      ? { fill: "#94a3b8", fontSize: 11 }
      : { fill: "#6b7280", fontSize: 11 };
  const radiusTick =
    theme === "dark"
      ? { fill: "#475569", fontSize: 9 }
      : { fill: "#9ca3af", fontSize: 10 };

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsRadarChart cx="50%" cy="50%" outerRadius="75%" data={data}>
        <PolarGrid stroke={gridStroke} />
        <PolarAngleAxis dataKey="subject" tick={angleTick} />
        <PolarRadiusAxis
          angle={30}
          domain={[0, maxValue]}
          tick={radiusTick}
          tickCount={6}
        />
        <Radar
          name={radarName}
          dataKey={dataKey}
          stroke={strokeColor}
          fill={fillColor}
          fillOpacity={fillOpacity}
          strokeWidth={strokeWidth}
        />
      </RechartsRadarChart>
    </ResponsiveContainer>
  );
}
