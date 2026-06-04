import React from 'react';
import { Card, Row, Col, Statistic, Badge } from 'antd';
import { ArrowUpOutlined } from '@ant-design/icons';
import { useEventStore } from '../store/useEventStore';

export const StatsBar: React.FC = () => {
  const stats = useEventStore((state) => state.stats);

  const totalEvents = stats?.total_events ?? 0;
  const connectedClients = stats?.connected_clients ?? 0;
  const tablesSeen = stats?.events_by_table ? Object.keys(stats.events_by_table).length : 0;

  const inserts = stats?.events_by_op?.INSERT ?? 0;
  const updates = stats?.events_by_op?.UPDATE ?? 0;
  const deletes = stats?.events_by_op?.DELETE ?? 0;

  return (
    <Row gutter={[16, 16]} className="mb-6">
      <Col xs={24} sm={12} md={6}>
        <Card bordered={false} className="bg-slate-900 border border-slate-800 shadow-glass">
          <Statistic
            title={<span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Total Events</span>}
            value={totalEvents}
            valueStyle={{ color: '#10b981', fontWeight: 800, fontSize: '26px' }}
            prefix={<ArrowUpOutlined />}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card bordered={false} className="bg-slate-900 border border-slate-800 shadow-glass">
          <Statistic
            title={<span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Connected Clients</span>}
            value={connectedClients}
            valueStyle={{ color: '#2c75fc', fontWeight: 800, fontSize: '26px' }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card bordered={false} className="bg-slate-900 border border-slate-800 shadow-glass">
          <Statistic
            title={<span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Tables Seen</span>}
            value={tablesSeen}
            valueStyle={{ color: '#a855f7', fontWeight: 800, fontSize: '26px' }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card bordered={false} className="bg-slate-900 border border-slate-800 shadow-glass min-h-[96px] flex flex-col justify-center">
          <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2">
            Operations Breakdown
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Badge status="success" text={<span className="text-slate-300 font-mono text-xs">INS: {inserts}</span>} />
            <Badge status="processing" text={<span className="text-slate-300 font-mono text-xs">UPD: {updates}</span>} />
            <Badge status="error" text={<span className="text-slate-300 font-mono text-xs">DEL: {deletes}</span>} />
          </div>
        </Card>
      </Col>
    </Row>
  );
};
