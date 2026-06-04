import React from 'react';
import { Select, Tag } from 'antd';
import { useEventStore } from '../store/useEventStore';
import { FilterOutlined } from '@ant-design/icons';

export const TableFilter: React.FC = () => {
  const { events, stats, filteredTable, setFilter } = useEventStore();

  // Extract distinct table names seen in events or system statistics
  const uniqueTables = React.useMemo(() => {
    const tableSet = new Set<string>();
    events.forEach((e) => tableSet.add(e.table));
    if (stats?.events_by_table) {
      Object.keys(stats.events_by_table).forEach((t) => tableSet.add(t));
    }
    return Array.from(tableSet).sort();
  }, [events, stats]);

  const handleChange = (value: string | undefined) => {
    setFilter(value ? value : null);
  };

  return (
    <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-glass flex flex-col justify-between h-[156px]">
      <div>
        <div className="flex items-center gap-2 mb-3 text-slate-200">
          <FilterOutlined className="text-primary-500" />
          <span className="font-bold text-sm tracking-wide">Filter Live Stream</span>
        </div>
        <Select
          className="w-full"
          placeholder="All tables"
          value={filteredTable || undefined}
          onChange={handleChange}
          allowClear
          options={[
            { value: '', label: 'All tables' },
            ...uniqueTables.map((t) => ({ value: t, label: t })),
          ]}
        />
      </div>

      {filteredTable && (
        <div className="mt-3 flex items-center gap-2">
          <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
            Active:
          </span>
          <Tag
            color="blue"
            closable
            onClose={() => setFilter(null)}
            className="text-xs font-semibold px-2 py-0.5 rounded border border-blue-500/30 bg-blue-500/10 text-blue-400"
          >
            {filteredTable}
          </Tag>
        </div>
      )}
    </div>
  );
};
