import React from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { useEventStore } from '../store/useEventStore';
import { LineChartOutlined } from '@ant-design/icons';
import { ChangeEvent } from '../types';

export const ThroughputChart: React.FC = () => {
  const events = useEventStore((state) => state.events);

  // Group events into 10-second intervals for the last 10 minutes (60 total slots)
  const chartData = React.useMemo(() => {
    const now = Date.now();
    const windowSizeMs = 10000; // 10 seconds
    const totalWindows = 60;   // 10 minutes total

    const data = [];
    for (let i = totalWindows - 1; i >= 0; i--) {
      const windowStart = now - (i + 1) * windowSizeMs;
      const windowEnd = now - i * windowSizeMs;
      
      const timeStr = new Date(windowEnd).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      let inserts = 0;
      let updates = 0;
      let deletes = 0;

      events.forEach((event: ChangeEvent) => {
        const eventTime = new Date(event.timestamp).getTime();
        if (eventTime >= windowStart && eventTime < windowEnd) {
          if (event.operation === 'INSERT') {
            inserts++;
          } else if (event.operation === 'UPDATE') {
            updates++;
          } else if (event.operation === 'DELETE') {
            deletes++;
          }
        }
      });

      data.push({
        time: timeStr,
        INSERT: inserts,
        UPDATE: updates,
        DELETE: deletes,
      });
    }
    return data;
  }, [events]);

  return (
    <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-glass">
      <div className="flex items-center gap-2 mb-6 text-slate-200">
        <LineChartOutlined className="text-primary-500" />
        <span className="font-bold text-sm tracking-wide">Stream Throughput (10s buckets)</span>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
            <XAxis
              dataKey="time"
              stroke="#64748b"
              fontSize={10}
              tickLine={false}
              axisLine={false}
              interval={9} // Display labels every 10 ticks (100 seconds)
            />
            <YAxis
              stroke="#64748b"
              fontSize={10}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#151d30',
                border: '1px solid #1e293b',
                borderRadius: '12px',
                color: '#f8fafc',
                fontSize: '12px',
              }}
              labelStyle={{ color: '#94a3b8', fontWeight: 'bold' }}
            />
            <Legend verticalAlign="top" height={36} iconType="circle" />
            <Line
              type="monotone"
              dataKey="INSERT"
              stroke="#10b981" // Emerald Green
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              animationDuration={300}
            />
            <Line
              type="monotone"
              dataKey="UPDATE"
              stroke="#3b82f6" // Sky Blue
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              animationDuration={300}
            />
            <Line
              type="monotone"
              dataKey="DELETE"
              stroke="#ef4444" // Rose Red
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              animationDuration={300}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
