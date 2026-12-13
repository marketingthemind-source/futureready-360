import type { PGlite, Transaction } from '@electric-sql/pglite';
import { SCHEMA } from './schema';

export type Role = 'owner' | 'employer_admin' | 'employee' | 'adviser' | 'educator' | 'anon';
export interface Ctx { uid: string | null; role: Role; employerId: string | null; }
export type Q = <T = any>(sql: string, params?: unknown[]) => Promise<T[]>;

/**
 * Database access layer.
 * - `as(ctx, fn)`: runs fn in a transaction as the unprivileged `app_user` role, with the caller's
 *   identity set as transaction-local settings. Row-level security decides what is visible.
 * - `system(fn)`: privileged access, used ONLY by authentication (sessions, password checks),
 *   registration and seeding. Never used to read employee-private tables in request handlers.
 */
export class Db {
  private chain: Promise<unknown> = Promise.resolve();
  onWrite: (() => void) | null = null;
  constructor(public pg: PGlite) {}

  async init() { await this.pg.exec(SCHEMA); }

  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.catch(() => undefined);
    return run;
  }

  as<T>(ctx: Ctx, fn: (q: Q) => Promise<T>, opts: { write?: boolean } = {}): Promise<T> {
    return this.serial(async () => {
      const r = await this.pg.transaction(async (tx: Transaction) => {
        await tx.query('set local role app_user');
        await tx.query(`select set_config('app.uid', $1, true), set_config('app.role', $2, true), set_config('app.employer', $3, true)`,
          [ctx.uid ?? '', ctx.role, ctx.employerId ?? '']);
        const q: Q = async (sql, params) => (await tx.query(sql, params as any[])).rows as any[];
        return fn(q);
      });
      if (opts.write) this.onWrite?.();
      return r;
    });
  }

  system<T>(fn: (q: Q) => Promise<T>, opts: { write?: boolean } = {}): Promise<T> {
    return this.serial(async () => {
      const r = await this.pg.transaction(async (tx: Transaction) => {
        const q: Q = async (sql, params) => (await tx.query(sql, params as any[])).rows as any[];
        return fn(q);
      });
      if (opts.write) this.onWrite?.();
      return r;
    });
  }

  /** Logical export of every table, used by the browser preview to persist between visits. */
  async exportAll(): Promise<Record<string, unknown[]>> {
    return this.system(async q => {
      const out: Record<string, unknown[]> = {};
      for (const t of TABLE_ORDER) out[t] = (await q<any>(`select coalesce(json_agg(row_to_json(x)), '[]'::json) as j from ${t} x`))[0].j;
      return out;
    });
  }
  async importAll(data: Record<string, unknown[]>) {
    await this.system(async q => {
      for (const t of TABLE_ORDER) {
        const rows = data[t];
        if (!rows || !rows.length) continue;
        await q(`insert into ${t} select * from json_populate_recordset(null::${t}, $1::json) on conflict do nothing`, [JSON.stringify(rows)]);
      }
      await q(`select setval('audit_log_id_seq', coalesce((select max(id) from audit_log), 0) + 1)`);
    });
  }
}

export const TABLE_ORDER = ['plans', 'employers', 'users', 'sessions', 'employer_admins', 'employments', 'announcements', 'invoices',
  'demo_requests', 'audit_log', 'courses', 'lessons', 'reg_params', 'adviser_orgs', 'advisers', 'fin_profiles', 'budget_items',
  'transactions', 'goals', 'debts', 'super_accounts', 'snapshots', 'learning_progress', 'pulse_responses', 'consents',
  'adviser_requests', 'data_requests'];
