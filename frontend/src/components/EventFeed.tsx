import React, { useEffect, useState } from 'react';
import { Table, Tag, Tooltip, Switch, Badge } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEventStore, selectFilteredEvents } from '../store/useEventStore';
import { ChangeEvent } from '../types';
import { TerminalOutlined, PauseOutlined, CaretRightOutlined } from '@ant-design/icons';

// Utility helper to format relative timestamps
const formatRelativeTime = (timestamp: string, now: number) => {
  const diffSec = Math.floor((now - new Date(timestamp).getTime()) / 1000);
  if (diffSec < 1) {
    return 'just now';
  }
  if (diffSec < 60) {
    return `${diffSec}s ago`;
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
};

export const EventFeed: React.FC = () => {
  const filteredEvents = useEventStore(selectFilteredEvents);
  const [now, setNow] = useState(Date.now());
  const [isPaused, setIsPaused] = useState(false);
  const [displayedEvents, setDisplayedEvents] = useState<ChangeEvent[]>([]);

  // Synchronize local table data with store only if not paused
  useEffect(() => {
    if (!isPaused) {
      setDisplayedEvents(filteredEvents);
    }
  }, [filteredEvents, isPaused]);

  // Force re-renders every 1s to update the relative timestamps
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Compute number of new events buffered in the store while paused
  const bufferedCount = isPaused
    ? Math.max(0, filteredEvents.length - displayedEvents.length)
    : 0;

  const columns: ColumnsType<ChangeEvent> = [
    {
      title: 'Operation',
      dataIndex: 'operation',
      key: 'operation',
      width: 120,
      render: (op: ChangeEvent['operation']) => {
        let color = 'default';
        if (op === 'INSERT') {
          color = 'emerald';
        } else if (op === 'UPDATE') {
          color = 'blue';
        } else if (op === 'DELETE') {
          color = 'rose';
        }

        const colorMap: Record<string, string> = {
          emerald: 'success',
          blue: 'processing',
          rose: 'error',
        };

        return (
          <Tag color={colorMap[color] || 'default'} className="font-bold text-xs uppercase tracking-wide px-2 py-0.5">
            {op}
          </Tag>
        );
      },
    },
    {
      title: 'Table',
      dataIndex: 'table',
      key: 'table',
      width: 150,
      render: (text: string) => <span className="font-semibold text-slate-200">{text}</span>,
    },
    {
      title: 'Data Payload',
      dataIndex: 'data',
      key: 'data',
      render: (data: Record<string, string>, record: ChangeEvent) => {
        const fullJson = JSON.stringify({ data, oldData: record.oldData }, null, 2);
        const singleLineJson = JSON.stringify(data);
        const truncated = singleLineJson.length > 80 ? `${singleLineJson.slice(0, 80)}...` : singleLineJson;

        return (
          <Tooltip title={<pre className="font-mono text-xs max-h-60 overflow-y-auto text-slate-100">{fullJson}</pre>} overlayClassName="max-w-md">
            <span className="font-mono text-xs text-slate-400 cursor-help select-all">
              {truncated}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: 'Timestamp',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 140,
      render: (timestamp: string) => (
        <span className="text-slate-400 font-medium text-xs font-mono">
          {formatRelativeTime(timestamp, now)}
        </span>
      ),
    },
    {
      title: 'LSN',
      dataIndex: 'lsn',
      key: 'lsn',
      width: 150,
      render: (lsn: string) => (
        <span className="font-mono text-xs text-slate-500 uppercase">
          {lsn}
        </span>
      ),
    },
  ];

  return (
    <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-glass flex flex-col h-[520px]">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-2 text-slate-200">
          <TerminalOutlined className="text-primary-500" />
          <span className="font-bold text-sm tracking-wide">Live WAL Event Timeline</span>
        </div>

        {/* Pause/Resume Switch and buffered badge */}
        <div className="flex items-center gap-4">
          {isPaused && bufferedCount > 0 && (
            <Badge
              count={`${bufferedCount} buffered`}
              style={{ backgroundColor: '#eab308', color: '#0f172a', fontWeight: 'bold' }}
            />
          )}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">Pause stream</span>
            <Switch
              checked={isPaused}
              onChange={(checked) => setIsPaused(checked)}
              checkedChildren={<PauseOutlined />}
              unCheckedChildren={<CaretRightOutlined />}
              className="bg-slate-700"
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden ant-dark-table-container">
        <Table<ChangeEvent>
          columns={columns}
          dataSource={displayedEvents}
          rowKey="id"
          virtual
          scroll={{ y: 360 }}
          pagination={{
            pageSize: 50,
            showSizeChanger: false,
            size: 'small',
            className: 'text-slate-500 mt-4',
          }}
          rowClassName={(record) => {
            const ageMs = Date.now() - new Date(record.timestamp).getTime();
            return ageMs < 2000 ? 'animate-flash' : '';
          }}
          className="bg-transparent"
        />
      </div>
    </div>
  );
};
