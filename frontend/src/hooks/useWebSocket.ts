import { useEffect, useRef } from 'react';
import { useEventStore } from '../store/useEventStore';

export const useWebSocket = () => {
  const addEvent = useEventStore((state) => state.addEvent);
  const setConnected = useEventStore((state) => state.setConnected);
  const setStats = useEventStore((state) => state.setStats);
  const setReconnectCountdown = useEventStore((state) => state.setReconnectCountdown);

  // Track current backoff delay in milliseconds
  const reconnectDelayRef = useRef<number>(1000); // Starts at 1s

  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimeout: number | undefined;
    let countdownInterval: number | undefined;
    let pollInterval: number | undefined;

    // Load URL options from environment variables with local fallbacks
    const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws';
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';

    const connect = () => {
      console.log(`Connecting to CDC WebSocket: ${wsUrl}...`);
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        console.log('CDC WebSocket connection established.');
        setConnected(true);
        reconnectDelayRef.current = 1000; // Reset backoff delay on successful connection
        setReconnectCountdown(null);
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed && parsed.id && parsed.table && parsed.operation) {
            addEvent(parsed);
          }
        } catch (err) {
          console.error('Error parsing logical replication event:', err);
        }
      };

      socket.onclose = () => {
        console.warn('WebSocket connection closed.');
        setConnected(false);

        const delay = reconnectDelayRef.current;
        // Exponentially double the backoff, capped at 30 seconds
        reconnectDelayRef.current = Math.min(delay * 2, 30000);

        // Start countdown timer for retry
        let remainingSeconds = Math.ceil(delay / 1000);
        setReconnectCountdown(remainingSeconds);

        clearInterval(countdownInterval);
        countdownInterval = window.setInterval(() => {
          remainingSeconds--;
          if (remainingSeconds <= 0) {
            clearInterval(countdownInterval);
            setReconnectCountdown(null);
          } else {
            setReconnectCountdown(remainingSeconds);
          }
        }, 1000);

        reconnectTimeout = window.setTimeout(connect, delay);
      };

      socket.onerror = (err) => {
        console.error('WebSocket connection error:', err);
        if (socket) {
          socket.close();
        }
      };
    };

    connect();

    // Poll GET /api/stats every 5s
    const fetchStats = async () => {
      try {
        const res = await fetch(`${apiUrl}/api/stats`);
        if (res.ok) {
          const data = await res.json();
          setStats(data);
        }
      } catch (err) {
        console.error('Failed to poll statistics from API:', err);
      }
    };

    fetchStats();
    pollInterval = window.setInterval(fetchStats, 5000);

    return () => {
      if (socket) {
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
      }
      clearTimeout(reconnectTimeout);
      clearInterval(countdownInterval);
      clearInterval(pollInterval);
      setReconnectCountdown(null);
    };
  }, [addEvent, setConnected, setStats, setReconnectCountdown]);
};
