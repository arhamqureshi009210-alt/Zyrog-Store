import { Response } from 'express';

/**
 * Server-Sent Events (SSE) Real-Time Event Hub
 * Broadcasts live online order arrivals, status changes, catalog edits,
 * website appearance updates, and inventory adjustments to connected clients.
 */

export type RealtimeChannel = 'staff' | 'public';

interface ConnectedClient {
  id: string;
  res: Response;
  channel: RealtimeChannel;
  userId?: string;
}

class RealtimeHub {
  private clients = new Map<string, ConnectedClient>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.startHeartbeat();
  }

  private startHeartbeat() {
    if (this.heartbeatTimer) return;
    this.heartbeatTimer = setInterval(() => {
      for (const [id, client] of this.clients.entries()) {
        try {
          client.res.write(': heartbeat\n\n');
        } catch {
          this.clients.delete(id);
        }
      }
    }, 25000);
    if (typeof this.heartbeatTimer.unref === 'function') {
      this.heartbeatTimer.unref();
    }
  }

  public addClient(res: Response, channel: RealtimeChannel, userId?: string): string {
    const id = `sse-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    this.clients.set(id, { id, res, channel, userId });

    this.sendToClient(res, 'connected', {
      clientId: id,
      channel,
      timestamp: new Date().toISOString(),
    });

    res.on('close', () => {
      this.clients.delete(id);
    });

    return id;
  }

  private sendToClient(res: Response, event: string, data: unknown) {
    try {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch {
      // Client disconnected
    }
  }

  /**
   * Broadcast strictly to authenticated Staff/Admin POS streams (may include full order PII).
   */
  public broadcastStaff(event: string, data: unknown) {
    for (const [id, client] of this.clients.entries()) {
      if (client.channel === 'staff') {
        try {
          this.sendToClient(client.res, event, data);
        } catch {
          this.clients.delete(id);
        }
      }
    }
  }

  /**
   * Broadcast non-PII public events (catalog updates, website config updates, sanitized order status).
   */
  public broadcastPublic(event: string, data: unknown) {
    for (const [id, client] of this.clients.entries()) {
      try {
        this.sendToClient(client.res, event, data);
      } catch {
        this.clients.delete(id);
      }
    }
  }

  public getStats() {
    let staff = 0;
    let pub = 0;
    for (const c of this.clients.values()) {
      if (c.channel === 'staff') staff++;
      else pub++;
    }
    return { staff, public: pub, total: this.clients.size };
  }
}

export const realtimeHub = new RealtimeHub();
