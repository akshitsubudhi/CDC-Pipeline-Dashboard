export interface ChangeEvent {
  id: string;
  table: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  data: Record<string, string>;
  oldData?: Record<string, string>; // Optional previous state details
  timestamp: string;
  lsn: string;
}

export interface TableStats {
  name: string;
  count: number;
}

export interface Stats {
  total_events: number;
  events_by_table: Record<string, number>;
  events_by_op: Record<string, number>;
  connected_clients: number;
}
