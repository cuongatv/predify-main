import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Logger, OnModuleDestroy } from '@nestjs/common';
import { Server, WebSocket } from 'ws';
import { Subscription } from 'rxjs';
import { PolymarketWsService, PriceUpdate } from '../integrations/polymarket/polymarket-ws.service';

interface SubscribePayload {
  tokenIds: string[];
}

// =============================================================================
// Gateway
// =============================================================================

/**
 * WebSocket gateway that proxies real-time Polymarket price updates to
 * frontend clients.
 *
 * Client connection: ws://localhost:3333/markets
 *
 * Protocol:
 *   → { event: 'subscribe',   data: { tokenIds: string[] } }
 *   → { event: 'unsubscribe', data: { tokenIds: string[] } }
 *   ← { event: 'price_update', data: PriceUpdate }
 */
@WebSocketGateway({ path: '/markets' })
export class MarketsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(MarketsGateway.name);

  /** tokenId → set of connected clients interested in that token */
  private readonly tokenClients = new Map<string, Set<WebSocket>>();

  /** client → subscribed token IDs */
  private readonly clientTokens = new Map<WebSocket, Set<string>>();

  private priceSubscription: Subscription | null = null;

  constructor(private readonly polymarketWs: PolymarketWsService) {}

  afterInit() {
    this.logger.log('MarketsGateway initialised at ws://<host>/markets');

    this.priceSubscription = this.polymarketWs.priceUpdates$.subscribe(
      (update: PriceUpdate) => this.broadcastPriceUpdate(update),
    );
  }

  onModuleDestroy() {
    this.priceSubscription?.unsubscribe();
  }

  handleConnection(client: WebSocket) {
    this.clientTokens.set(client, new Set());
    this.logger.debug(
      `Client connected (total: ${this.clientTokens.size})`,
    );
  }

  handleDisconnect(client: WebSocket) {
    const tokens = this.clientTokens.get(client);
    if (tokens) {
      for (const tokenId of tokens) {
        this.removeClientFromToken(tokenId, client);
      }
      this.clientTokens.delete(client);
    }
    this.logger.debug(
      `Client disconnected (total: ${this.clientTokens.size})`,
    );
  }

  // ---------------------------------------------------------------------------
  // Client messages
  // ---------------------------------------------------------------------------

  @SubscribeMessage('subscribe')
  handleSubscribe(client: WebSocket, payload: SubscribePayload) {
    const tokenIds = this.validateTokenIds(payload?.tokenIds);
    if (!tokenIds) {
      throw new WsException('tokenIds must be a non-empty string array');
    }

    const clientSet = this.clientTokens.get(client)!;
    const newIds: string[] = [];

    for (const id of tokenIds) {
      if (!clientSet.has(id)) {
        clientSet.add(id);
        if (!this.tokenClients.has(id)) {
          this.tokenClients.set(id, new Set());
          newIds.push(id); // New subscription for Polymarket WS
        }
        this.tokenClients.get(id)!.add(client);
      }
    }

    if (newIds.length > 0) {
      this.polymarketWs.subscribe(newIds);
    }

    this.logger.debug(`Client subscribed to ${tokenIds.length} token(s)`);
    return { event: 'subscribed', data: { tokenIds } };
  }

  @SubscribeMessage('unsubscribe')
  handleUnsubscribe(client: WebSocket, payload: SubscribePayload) {
    const tokenIds = this.validateTokenIds(payload?.tokenIds);
    if (!tokenIds) {
      throw new WsException('tokenIds must be a non-empty string array');
    }

    const clientSet = this.clientTokens.get(client)!;

    for (const id of tokenIds) {
      clientSet.delete(id);
      this.removeClientFromToken(id, client);
    }

    this.logger.debug(`Client unsubscribed from ${tokenIds.length} token(s)`);
    return { event: 'unsubscribed', data: { tokenIds } };
  }

  // ---------------------------------------------------------------------------
  // Broadcasting
  // ---------------------------------------------------------------------------

  private broadcastPriceUpdate(update: PriceUpdate): void {
    const clients = this.tokenClients.get(update.tokenId);
    if (!clients || clients.size === 0) return;

    const msg = JSON.stringify({ event: 'price_update', data: update });

    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private removeClientFromToken(tokenId: string, client: WebSocket): void {
    const set = this.tokenClients.get(tokenId);
    if (!set) return;
    set.delete(client);
    if (set.size === 0) {
      this.tokenClients.delete(tokenId);
      this.polymarketWs.unsubscribe([tokenId]);
    }
  }

  private validateTokenIds(
    value: unknown,
  ): string[] | null {
    if (
      !Array.isArray(value) ||
      value.length === 0 ||
      !value.every((v) => typeof v === 'string')
    ) {
      return null;
    }
    return value as string[];
  }
}
