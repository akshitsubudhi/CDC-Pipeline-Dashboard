import { create } from 'zustand';
import { ChangeEvent, Stats } from '../types';

interface EventStoreState {
  events: ChangeEvent[];
  filteredTable: string | null;
  isConnected: boolean;
  stats: Stats | null;
  reconnectCountdown: number | null; // Next reconnection retry countdown in seconds
  addEvent: (event: ChangeEvent) => void;
  setFilter: (table: string | null) => void;
  setConnected: (v: boolean) => void;
  setStats: (stats: Stats) => void;
  setReconnectCountdown: (n: number | null) => void;
  clearFeed: () => void;
}

export const useEventStore = create<EventStoreState>((set) => ({
  events: [],
  filteredTable: null,
  isConnected: false,
  stats: null,
  reconnectCountdown: null,

  addEvent: (event) =>
    set((state) => {
      // Prepend event and keep a maximum of 500 events
      const updatedEvents = [event, ...state.events].slice(0, 500);
      return { events: updatedEvents };
    }),

  setFilter: (table) => set({ filteredTable: table }),

  setConnected: (v) =>
    set((state) => ({
      isConnected: v,
      reconnectCountdown: v ? null : state.reconnectCountdown,
    })),

  setStats: (stats) => set({ stats }),

  setReconnectCountdown: (n) => set({ reconnectCountdown: n }),

  clearFeed: () => set({ events: [] }),
}));

// Selector for filtered change events
export const selectFilteredEvents = (state: EventStoreState) => {
  if (!state.filteredTable) {
    return state.events;
  }
  return state.events.filter((e) => e.table === state.filteredTable);
};
