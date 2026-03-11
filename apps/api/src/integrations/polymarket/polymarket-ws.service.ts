import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Subject } from 'rxjs';
import WebSocket from 'ws';

// =============================================================================
// Polymarket CLOB WebSocket types
// =============================================================================

export interface PriceChangeData {
  asset_id: string;
  price: string;
  side: 'BUY' | 'SELL';
  size: string;
  timestamp: string;
}

export interface BookData {
  asset_id: string;
  market: string;
  bids: Array<{ price: string; size: string }>;
  asks: Array<{ price: string; size: string }>;
  timestamp: string;
  hash: string;
}

export interface TickSizeChangeData {
  asset_id: string;
  market: string;
  old_tick_size: string;
  new_tick_size: string;
  timestamp: string;
}

export type WsMessageType =
  | { event_type: 'price_change'; data: PriceChangeData[] }
  | { event_type: 'book'; data: BookData[] }
  | { event_type: 'tick_size_change'; data: TickSizeChangeData[] }
  | { event_type: 'last_trade_price'; data: PriceChangeData[] };

export interface PriceUpdate {
  tokenId: string;
  price: number;
  side: 'BUY' | 'SELL';
  size: number;
  timestamp: string;
}

// =============================================================================
// Service
// =============================================================================

const WS_URL = 'wss://ws-subscriptions-clob.polymarket.com/ws/';
const RECONNECT_DELAY_MS = 5_000;
const PING_INTERVAL_MS = 30_000;

@Injectable()
export class PolymarketWsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PolymarketWsService.name);

  /** Emits whenever a price_change message arrives */
  readonly priceUpdates$ = new Subject<PriceUpdate>();

  private ws: WebSocket | null = null;
  private subscribedTokenIds = new Set<string>();
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  onModuleInit() {
    // this.connect();
  }

  onModuleDestroy() {
    this.destroyed = true;
    this.cleanup();
    this.priceUpdates$.complete();
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Subscribe to price updates for the given CLOB token IDs.
   * Safe to call multiple times — already-subscribed IDs are deduplicated.
   */
  subscribe(tokenIds: string[]): void {
    const newIds = tokenIds.filter((id) => !this.subscribedTokenIds.has(id));
    if (newIds.length === 0) return;

    newIds.forEach((id) => this.subscribedTokenIds.add(id));

    this.sendSubscription(newIds);
  }

  /**
   * Unsubscribe from price updates for the given CLOB token IDs.
   */
  unsubscribe(tokenIds: string[]): void {
    tokenIds.forEach((id) => this.subscribedTokenIds.delete(id));
  }

  // ---------------------------------------------------------------------------
  // Connection management
  // ---------------------------------------------------------------------------

  private connect(): void {
    if (this.destroyed) return;

    this.logger.log(`Connecting to Polymarket WS: ${WS_URL}`);
    this.ws = new WebSocket(WS_URL);

    this.ws.on('open', () => {
      this.logger.log('Polymarket WS connected');
      this.startPing();
      // Re-subscribe to all tracked token IDs on reconnect
      if (this.subscribedTokenIds.size > 0) {
        this.sendSubscription([...this.subscribedTokenIds]);
      }
    });

    this.ws.on('message', (raw: WebSocket.RawData) => {
      this.handleMessage(raw.toString());
    });

    this.ws.on('error', (err) => {
      this.logger.error(`Polymarket WS error: ${err.message}`);
    });

    this.ws.on('close', (code, reason) => {
      this.logger.warn(
        `Polymarket WS closed (${code}): ${reason.toString()}. Reconnecting in ${RECONNECT_DELAY_MS}ms…`,
      );
      this.stopPing();
      this.scheduleReconnect();
    });
  }

  private scheduleReconnect(): void {
    if (this.destroyed) return;
    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, RECONNECT_DELAY_MS);
  }

  private cleanup(): void {
    this.stopPing();
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.ws) {
      this.ws.removeAllListeners();
      this.ws.terminate();
      this.ws = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Ping / keepalive
  // ---------------------------------------------------------------------------

  private startPing(): void {
    this.stopPing();
    this.pingInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.ping();
      }
    }, PING_INTERVAL_MS);
  }

  private stopPing(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Subscription
  // ---------------------------------------------------------------------------

  private sendSubscription(tokenIds: string[]): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.logger.debug('WS not ready — subscription queued until (re)connect');
      return;
    }

    const msg = JSON.stringify({ type: 'Market', assets_ids: tokenIds });
    this.ws.send(msg);
    this.logger.debug(`Subscribed to ${tokenIds.length} token(s)`);
  }

  // ---------------------------------------------------------------------------
  // Message handling
  // ---------------------------------------------------------------------------

  private handleMessage(raw: string): void {
    let messages: WsMessageType[];

    try {
      const parsed = JSON.parse(raw);
      // Polymarket may send a single object or an array
      messages = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      this.logger.warn(`Failed to parse WS message: ${raw.slice(0, 200)}`);
      return;
    }

    for (const msg of messages) {
      if (msg.event_type === 'price_change' || msg.event_type === 'last_trade_price') {
        for (const d of msg.data as PriceChangeData[]) {
          this.priceUpdates$.next({
            tokenId: d.asset_id,
            price: parseFloat(d.price),
            side: d.side,
            size: parseFloat(d.size),
            timestamp: d.timestamp,
          });
        }
      }
    }
  }
}
