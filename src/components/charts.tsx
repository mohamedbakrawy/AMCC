import { useMemo } from 'react';

interface BarChartProps {
  data: Array<{ label: string; value: number; color?: string }>;
  height?: number;
  unit?: string;
}

export function BarChart({ data, height = 200, unit = '' }: BarChartProps) {
  const maxVal = useMemo(() => Math.max(...data.map((d) => d.value), 1), [data]);

  return (
    <div className="w-full" style={{ height }}>
      <div className="flex items-end justify-around h-full gap-2 px-2">
        {data.map((d, i) => {
          const barHeight = (d.value / maxVal) * (height - 40);
          return (
            <div key={i} className="flex flex-col items-center flex-1 min-w-0 h-full justify-end">
              <span className="text-xs font-semibold text-slate-600 mb-1 truncate w-full text-center">
                {d.value.toLocaleString('ar-EG')}
                {unit}
              </span>
              <div
                className="w-full max-w-[60px] rounded-t-md transition-all duration-500 hover:opacity-80"
                style={{
                  height: `${barHeight}px`,
                  backgroundColor: d.color ?? '#3b76e6',
                  minHeight: d.value > 0 ? '4px' : '0',
                }}
              />
              <span className="text-xs text-slate-500 mt-1 truncate w-full text-center" title={d.label}>
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ComparisonChartProps {
  data: Array<{ label: string; values: Array<{ name: string; value: number; color: string }> }>;
  height?: number;
}

export function GroupedBarChart({ data, height = 200 }: ComparisonChartProps) {
  const allValues = data.flatMap((d) => d.values.map((v) => v.value));
  const maxVal = Math.max(...allValues, 1);

  return (
    <div className="w-full overflow-x-auto">
      <div className="flex items-end justify-around gap-4 px-2" style={{ height, minWidth: data.length * 120 }}>
        {data.map((d, i) => (
          <div key={i} className="flex flex-col items-center h-full justify-end">
            <div className="flex items-end gap-1 h-full">
              {d.values.map((v, j) => {
                const barHeight = (v.value / maxVal) * (height - 50);
                return (
                  <div key={j} className="flex flex-col items-center">
                    <span className="text-[10px] font-semibold text-slate-600 mb-0.5">
                      {v.value.toLocaleString('ar-EG')}
                    </span>
                    <div
                      className="w-8 rounded-t-md transition-all duration-500"
                      style={{ height: `${barHeight}px`, backgroundColor: v.color, minHeight: v.value > 0 ? '4px' : '0' }}
                    />
                  </div>
                );
              })}
            </div>
            <span className="text-xs text-slate-500 mt-1 font-semibold">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DonutChart({
  data,
  size = 160,
}: {
  data: Array<{ label: string; value: number; color: string }>;
  size?: number;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const radius = size / 2 - 20;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-6 flex-wrap justify-center">
      <svg width={size} height={size} className="transform -rotate-90">
        {total === 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={20}
          />
        ) : (
          data.map((d, i) => {
            const dash = (d.value / total) * circumference;
            const circle = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={d.color}
                strokeWidth={20}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
              />
            );
            offset += dash;
            return circle;
          })
        )}
      </svg>
      <div className="space-y-2">
        {data.map((d, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
            <span className="text-slate-600 font-medium">{d.label}</span>
            <span className="text-slate-400">({d.value.toLocaleString('ar-EG')})</span>
          </div>
        ))}
      </div>
    </div>
  );
}
