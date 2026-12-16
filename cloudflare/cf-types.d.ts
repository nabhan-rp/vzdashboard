export interface CfFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface CfD1PreparedStatement {
  bind(...values: unknown[]): CfD1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<{ success: boolean }>;
}

export interface CfD1Database {
  prepare(query: string): CfD1PreparedStatement;
}

export interface CfKVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface CfR2ObjectBody {
  body: ReadableStream | null;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface CfR2Bucket {
  get(key: string): Promise<CfR2ObjectBody | null>;
  put(
    key: string,
    value: ReadableStream | ArrayBuffer | Uint8Array | string,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
    }
  ): Promise<unknown>;
  delete(key: string): Promise<void>;
}

export interface CfExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface CfEmailAddress {
  email: string;
  name?: string;
}

export interface CfEmailAttachment {
  filename: string;
  content: string | ArrayBuffer | ArrayBufferView;
  contentType: string;
  disposition?: 'attachment' | 'inline';
}

export interface CfSendEmailPayload {
  to: string | CfEmailAddress | Array<string | CfEmailAddress>;
  from: string | CfEmailAddress;
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string | CfEmailAddress;
  headers?: Record<string, string>;
  attachments?: CfEmailAttachment[];
}

export interface CfSendEmail {
  send(message: CfSendEmailPayload): Promise<{ messageId?: string } | void>;
}

export interface CfScheduledController {
  cron: string;
  scheduledTime: number;
}
