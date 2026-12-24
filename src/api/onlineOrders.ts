import { apiClient, getAuthToken } from './client';
import { getFreshFirebaseIdToken } from '../firebase/auth';
import { OnlineOrder, OnlineOrderStatus } from '../types/storefront';

export type { OnlineOrder, OnlineOrderStatus };

export const onlineOrdersApi = {
  createOrder: async (data: any): Promise<OnlineOrder> => {
    return apiClient<OnlineOrder>('/online-orders', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  trackOrder: async (orderNumber: string, phone?: string): Promise<any> => {
    const q = phone ? `?phone=${encodeURIComponent(phone)}` : '';
    return apiClient<any>(`/online-orders/track/${encodeURIComponent(orderNumber)}${q}`);
  },

  getMyOrders: async (): Promise<OnlineOrder[]> => {
    return apiClient<OnlineOrder[]>('/online-orders/my-orders');
  },

  listOrders: async (status?: string): Promise<OnlineOrder[]> => {
    const q = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
    return apiClient<OnlineOrder[]>(`/online-orders${q}`);
  },

  updateStatus: async (id: string, status: OnlineOrderStatus): Promise<OnlineOrder> => {
    return apiClient<OnlineOrder>(`/online-orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  /**
   * Opens a real authenticated SSE stream (Bearer header via fetch — never leaks token in URL).
   * Returns an unsubscribe function. Auto-reconnects on disconnect with exponential backoff.
   */
  subscribeStaffEvents: (handlers: {
    onOrderCreated?: (order: OnlineOrder) => void;
    onOrderUpdated?: (order: OnlineOrder) => void;
    onConnectionChange?: (connected: boolean) => void;
  }): (() => void) => {
    let closed = false;
    let abortCtrl: AbortController | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryMs = 1500;

    const connect = async () => {
      if (closed) return;
      const token = getAuthToken();
      if (!token) return;

      abortCtrl = new AbortController();
      try {
        const headers: Record<string, string> = {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        };
        const fbToken = await getFreshFirebaseIdToken(false).catch(() => null);
        if (fbToken) {
          headers['X-Firebase-Id-Token'] = fbToken;
        }

        const res = await fetch('/api/online-orders/stream', {
          method: 'GET',
          headers,
          signal: abortCtrl.signal,
        });

        if (res.status === 401 || res.status === 403) {
          handlers.onConnectionChange?.(false);
          return;
        }

        if (!res.ok || !res.body) {
          throw new Error(`SSE stream status ${res.status}`);
        }

        retryMs = 1500;
        handlers.onConnectionChange?.(true);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!closed) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() || '';

          for (const chunk of chunks) {
            if (!chunk.trim() || chunk.startsWith(':')) continue;
            let eventName = 'message';
            let dataStr = '';
            for (const line of chunk.split('\n')) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataStr += line.slice(5).trim();
              }
            }
            if (!dataStr) continue;
            try {
              const payload = JSON.parse(dataStr);
              if (eventName === 'order:created' && payload?.order) {
                handlers.onOrderCreated?.(payload.order);
              } else if (eventName === 'order:updated' && payload?.order) {
                handlers.onOrderUpdated?.(payload.order);
              }
            } catch {}
          }
        }
      } catch (err: any) {
        if (!closed && err?.name !== 'AbortError') {
          handlers.onConnectionChange?.(false);
          reconnectTimer = setTimeout(() => {
            retryMs = Math.min(15000, retryMs * 1.6);
            void connect();
          }, retryMs);
        }
      }
    };

    void connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      abortCtrl?.abort();
    };
  },
};
