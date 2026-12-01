import { reuseRequestRead, retryTransientRead } from '../RequestReadCache';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { Pool } from 'pg';
import type { RequestHandler } from 'express';

/** Every repository shares this facade; requests keep their original pool until completion. */
export class SwitchablePool {
  private scopes = new AsyncLocalStorage<Pool>();
  private requests = 0;
  switching = false;
  readonly facade: Pool;
  constructor(public current: Pool) {
    this.facade = new Proxy(current, { get: (_target, property) => {
      const pool = this.scopes.getStore() || this.current;
      if (property === 'query') return (sql: any, params?: any) => reuseRequestRead(sql, params, () => retryTransientRead(sql, () => pool.query(sql, params)));
      const value = (pool as any)[property];
      return typeof value === 'function' ? value.bind(pool) : value;
    } });
  }
  middleware: RequestHandler = (_req, res, next) => {
    if (this.switching) { res.status(503).json({ success: false, message: 'Database change in progress. Please retry shortly.' }); return; }
    this.requests++;
    let finished = false;
    const complete = () => { if (!finished) { finished = true; this.requests--; } };
    res.once('finish', complete); res.once('close', complete);
    this.scopes.run(this.current, next);
  };
  async background<T>(work: () => Promise<T>): Promise<T | undefined> {
    if (this.switching) return undefined;
    this.requests++;
    try { return await this.scopes.run(this.current, work); }
    finally { this.requests--; }
  }
  async drain(timeout = 15000) {
    this.switching = true;
    const end = Date.now() + timeout;
    while (this.requests) {
      if (Date.now() >= end) { this.switching = false; throw new Error('Current requests have not finished. Try the database change again shortly.'); }
      await new Promise(resolve => setTimeout(resolve, 25));
    }
  }
  replace(next: Pool) {
    const previous = this.current;
    this.current = next;
    // Finish late audit callbacks and checked-out clients on their original database.
    setTimeout(() => { void previous.end().catch(() => {}); }, 60000).unref();
  }
}
