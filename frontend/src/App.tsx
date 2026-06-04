import React from 'react';
import { ConfigProvider, theme, Button } from 'antd';
import { useWebSocket } from './hooks/useWebSocket';
import { useEventStore } from './store/useEventStore';
import { StatsBar } from './components/StatsBar';
import { TableFilter } from './components/TableFilter';
import { ThroughputChart } from './components/ThroughputChart';
import { EventFeed } from './components/EventFeed';
import { ThunderboltOutlined, TeamOutlined, DeleteOutlined } from '@ant-design/icons';

function App() {
  // Initialize WebSocket connection and API polling
  useWebSocket();

  const isConnected = useEventStore((state) => state.isConnected);
  const stats = useEventStore((state) => state.stats);
  const reconnectCountdown = useEventStore((state) => state.reconnectCountdown);
  const clearFeed = useEventStore((state) => state.clearFeed);

  const clientCount = stats?.connected_clients ?? 0;

  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: '#2c75fc',
          colorBgBase: '#0f1117', // Full-page dark layout #0f1117
          colorBorder: '#1e293b',
        },
      }}
    >
      <div className="min-h-screen bg-[#0f1117] text-slate-100 pb-12 font-sans antialiased">
        {/* Top Navigation Header */}
        <header className="border-b border-slate-800 bg-[#0f1117]/80 backdrop-blur-md sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-primary-500/10 p-2 rounded-xl border border-primary-500/20 text-primary-400">
                <ThunderboltOutlined className="text-lg animate-pulse" />
              </div>
              <div>
                <h1 className="text-md font-extrabold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
                  PostgreSQL CDC Dashboard
                </h1>
                <p className="text-[9px] text-slate-500 font-semibold tracking-wider uppercase">
                  Logical WAL Stream Reader
                </p>
              </div>
            </div>

            {/* Connection, Clients and Clear Summary */}
            <div className="flex items-center gap-6">
              {/* Show countdown timer during WS reconnect delays */}
              {!isConnected && reconnectCountdown !== null && (
                <span className="text-xs font-semibold text-amber-500 animate-pulse">
                  Retrying in {reconnectCountdown}s...
                </span>
              )}

              <div className="flex items-center gap-2">
                <div className="relative flex h-2.5 w-2.5">
                  {isConnected ? (
                    <>
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                    </>
                  ) : (
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                  )}
                </div>
                <span className="text-xs font-semibold text-slate-300">
                  {isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs font-medium text-slate-400">
                <TeamOutlined className="text-primary-500" />
                <span>{clientCount} clients</span>
              </div>

              {/* Clear Feed Action Button */}
              <Button
                type="text"
                danger
                onClick={clearFeed}
                icon={<DeleteOutlined />}
                className="text-xs font-semibold hover:bg-rose-500/10 border border-slate-800 hover:border-rose-500/50 flex items-center"
              >
                Clear Feed
              </Button>
            </div>
          </div>
        </header>

        {/* Dashboard Content Container */}
        <main className="max-w-7xl mx-auto px-6 mt-8 space-y-6">
          {/* Stats Summary cards */}
          <StatsBar />

          {/* Core Dashboard Row (60% / 40% width layout split) */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-3">
              <ThroughputChart />
            </div>
            <div className="lg:col-span-2">
              <TableFilter />
            </div>
          </div>

          {/* Timeline Table Container */}
          <div className="w-full">
            <EventFeed />
          </div>
        </main>
      </div>
    </ConfigProvider>
  );
}

export default App;
