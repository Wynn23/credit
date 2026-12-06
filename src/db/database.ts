import { Capacitor } from '@capacitor/core';
import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
} from '@capacitor-community/sqlite';
import { defineCustomElements as jeepSqlite } from 'jeep-sqlite/loader';
import type {
  AppSettings,
  BackupPayload,
  CreditRecord,
  Customer,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
} from '../types/models';

const DB_NAME = 'credit_manager_db';

export const DEFAULT_SETTINGS: AppSettings = {
  reminderDaysBefore: 3,
  reminderHour: 9,
  notificationsEnabled: true,
};

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS credits (
  id TEXT PRIMARY KEY NOT NULL,
  customer_id TEXT NOT NULL,
  item_name TEXT NOT NULL,
  item_category TEXT NOT NULL DEFAULT 'Lainnya',
  item_price REAL NOT NULL,
  margin_amount REAL NOT NULL DEFAULT 0,
  total_price REAL NOT NULL,
  down_payment REAL NOT NULL DEFAULT 0,
  principal_amount REAL NOT NULL,
  payment_type TEXT NOT NULL DEFAULT 'fixed',
  tenor_months INTEGER NOT NULL DEFAULT 1,
  installment_amount REAL NOT NULL DEFAULT 0,
  start_date TEXT NOT NULL,
  first_due_date TEXT NOT NULL,
  due_day INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY NOT NULL,
  credit_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  amount REAL NOT NULL,
  payment_date TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'Tunai',
  installment_number INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (credit_id) REFERENCES credits(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_credits_customer ON credits(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_credit ON payments(credit_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
`;

class CreditDatabaseService {
  private sqlite = new SQLiteConnection(CapacitorSQLite);
  private db: SQLiteDBConnection | null = null;
  private initPromise: Promise<SQLiteDBConnection> | null = null;
  private isWeb = !Capacitor.isNativePlatform();

  async init(): Promise<SQLiteDBConnection> {
    if (this.db) {
      return this.db;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = Promise.race([
      this.openAndMigrate(),
      new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                'Waktu tunggu inisialisasi SQLite habis. Periksa aset sql-wasm.wasm atau muat ulang halaman.',
              ),
            ),
          12000,
        ),
      ),
    ]);
    try {
      this.db = await this.initPromise;
      return this.db;
    } catch (err) {
      this.initPromise = null;
      throw err;
    }
  }

  private async openAndMigrate(): Promise<SQLiteDBConnection> {
    if (this.isWeb) {
      await jeepSqlite(window);
      await customElements.whenDefined('jeep-sqlite');
      type JeepEl = HTMLElement & {
        isStoreOpen?: () => Promise<boolean>;
        componentOnReady?: () => Promise<unknown>;
      };
      let jeepEl = document.querySelector('jeep-sqlite') as unknown as JeepEl | null;
      if (!jeepEl) {
        jeepEl = document.createElement('jeep-sqlite') as unknown as JeepEl;
        jeepEl.setAttribute('autoSave', 'true');
        jeepEl.setAttribute('wasmPath', '/assets');
        document.body.appendChild(jeepEl);
      }
      if (typeof jeepEl.componentOnReady === 'function') {
        await jeepEl.componentOnReady();
      }
      for (let i = 0; i < 60; i++) {
        if (typeof jeepEl.isStoreOpen === 'function' && (await jeepEl.isStoreOpen())) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      await this.sqlite.initWebStore();
    }

    const ret = await this.sqlite.checkConnectionsConsistency();
    const isConn = (await this.sqlite.isConnection(DB_NAME, false)).result;

    let db: SQLiteDBConnection;
    if (ret.result && isConn) {
      db = await this.sqlite.retrieveConnection(DB_NAME, false);
    } else {
      db = await this.sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
    }

    const openRes = await db.isDBOpen();
    if (!openRes.result) {
      await db.open();
    }

    await db.execute(SCHEMA_SQL);
    await this.persistIfWeb();
    return db;
  }

  private async persistIfWeb(): Promise<void> {
    if (this.isWeb) {
      await this.sqlite.saveToStore(DB_NAME);
    }
  }

  async loadAll(): Promise<{
    customers: Customer[];
    credits: CreditRecord[];
    payments: PaymentRecord[];
    settings: AppSettings;
  }> {
    const db = await this.init();

    const custRes = await db.query(
      'SELECT id, name, phone, address, notes, created_at, updated_at FROM customers ORDER BY name COLLATE NOCASE ASC',
    );
    const customers: Customer[] = (custRes.values ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name),
      phone: String(row.phone ?? ''),
      address: String(row.address ?? ''),
      notes: String(row.notes ?? ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));

    const credRes = await db.query(
      `SELECT id, customer_id, item_name, item_category, item_price, margin_amount, total_price,
              down_payment, principal_amount, payment_type, tenor_months, installment_amount,
              start_date, first_due_date, due_day, notes, created_at, updated_at
       FROM credits
       ORDER BY created_at DESC`,
    );
    const credits: CreditRecord[] = (credRes.values ?? []).map((row) => ({
      id: String(row.id),
      customerId: String(row.customer_id),
      itemName: String(row.item_name),
      itemCategory: String(row.item_category ?? 'Lainnya'),
      itemPrice: Number(row.item_price ?? 0),
      marginAmount: Number(row.margin_amount ?? 0),
      totalPrice: Number(row.total_price ?? 0),
      downPayment: Number(row.down_payment ?? 0),
      principalAmount: Number(row.principal_amount ?? 0),
      paymentType: (row.payment_type === 'flexible' ? 'flexible' : 'fixed') as PaymentType,
      tenorMonths: Number(row.tenor_months ?? 1),
      installmentAmount: Number(row.installment_amount ?? 0),
      startDate: String(row.start_date),
      firstDueDate: String(row.first_due_date),
      dueDay: Number(row.due_day ?? 1),
      notes: String(row.notes ?? ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));

    const payRes = await db.query(
      `SELECT id, credit_id, customer_id, amount, payment_date, payment_method,
              installment_number, notes, created_at
       FROM payments
       ORDER BY payment_date DESC, created_at DESC`,
    );
    const payments: PaymentRecord[] = (payRes.values ?? []).map((row) => ({
      id: String(row.id),
      creditId: String(row.credit_id),
      customerId: String(row.customer_id),
      amount: Number(row.amount ?? 0),
      paymentDate: String(row.payment_date),
      paymentMethod: (row.payment_method ?? 'Tunai') as PaymentMethod,
      installmentNumber:
        row.installment_number === null || row.installment_number === undefined
          ? null
          : Number(row.installment_number),
      notes: String(row.notes ?? ''),
      createdAt: String(row.created_at),
    }));

    const settingsRes = await db.query('SELECT key, value FROM app_settings');
    const settings: AppSettings = { ...DEFAULT_SETTINGS };
    for (const row of settingsRes.values ?? []) {
      const k = String(row.key);
      const v = String(row.value);
      if (k === 'reminderDaysBefore') settings.reminderDaysBefore = Math.max(0, Number(v) || 3);
      if (k === 'reminderHour') settings.reminderHour = Math.min(23, Math.max(0, Number(v) || 9));
      if (k === 'notificationsEnabled') settings.notificationsEnabled = v !== 'false';
    }

    return { customers, credits, payments, settings };
  }

  async upsertCustomer(customer: Customer): Promise<void> {
    const db = await this.init();
    await db.run(
      `INSERT INTO customers (id, name, phone, address, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         phone = excluded.phone,
         address = excluded.address,
         notes = excluded.notes,
         updated_at = excluded.updated_at`,
      [
        customer.id,
        customer.name,
        customer.phone,
        customer.address,
        customer.notes,
        customer.createdAt,
        customer.updatedAt,
      ],
    );
    await this.persistIfWeb();
  }

  async deleteCustomer(customerId: string): Promise<void> {
    const db = await this.init();
    await db.run('DELETE FROM payments WHERE customer_id = ?', [customerId]);
    await db.run('DELETE FROM credits WHERE customer_id = ?', [customerId]);
    await db.run('DELETE FROM customers WHERE id = ?', [customerId]);
    await this.persistIfWeb();
  }

  async upsertCredit(credit: CreditRecord): Promise<void> {
    const db = await this.init();
    await db.run(
      `INSERT INTO credits (
         id, customer_id, item_name, item_category, item_price, margin_amount,
         total_price, down_payment, principal_amount, payment_type, tenor_months,
         installment_amount, start_date, first_due_date, due_day, notes, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         customer_id = excluded.customer_id,
         item_name = excluded.item_name,
         item_category = excluded.item_category,
         item_price = excluded.item_price,
         margin_amount = excluded.margin_amount,
         total_price = excluded.total_price,
         down_payment = excluded.down_payment,
         principal_amount = excluded.principal_amount,
         payment_type = excluded.payment_type,
         tenor_months = excluded.tenor_months,
         installment_amount = excluded.installment_amount,
         start_date = excluded.start_date,
         first_due_date = excluded.first_due_date,
         due_day = excluded.due_day,
         notes = excluded.notes,
         updated_at = excluded.updated_at`,
      [
        credit.id,
        credit.customerId,
        credit.itemName,
        credit.itemCategory,
        credit.itemPrice,
        credit.marginAmount,
        credit.totalPrice,
        credit.downPayment,
        credit.principalAmount,
        credit.paymentType,
        credit.tenorMonths,
        credit.installmentAmount,
        credit.startDate,
        credit.firstDueDate,
        credit.dueDay,
        credit.notes,
        credit.createdAt,
        credit.updatedAt,
      ],
    );
    await this.persistIfWeb();
  }

  async deleteCredit(creditId: string): Promise<void> {
    const db = await this.init();
    await db.run('DELETE FROM payments WHERE credit_id = ?', [creditId]);
    await db.run('DELETE FROM credits WHERE id = ?', [creditId]);
    await this.persistIfWeb();
  }

  async insertPayment(payment: PaymentRecord): Promise<void> {
    const db = await this.init();
    await db.run(
      `INSERT INTO payments (
         id, credit_id, customer_id, amount, payment_date, payment_method,
         installment_number, notes, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        payment.id,
        payment.creditId,
        payment.customerId,
        payment.amount,
        payment.paymentDate,
        payment.paymentMethod,
        payment.installmentNumber,
        payment.notes,
        payment.createdAt,
      ],
    );
    await this.persistIfWeb();
  }

  async deletePayment(paymentId: string): Promise<void> {
    const db = await this.init();
    await db.run('DELETE FROM payments WHERE id = ?', [paymentId]);
    await this.persistIfWeb();
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const db = await this.init();
    const entries: Array<[string, string]> = [
      ['reminderDaysBefore', String(settings.reminderDaysBefore)],
      ['reminderHour', String(settings.reminderHour)],
      ['notificationsEnabled', String(settings.notificationsEnabled)],
    ];
    for (const [k, v] of entries) {
      await db.run(
        `INSERT INTO app_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [k, v],
      );
    }
    await this.persistIfWeb();
  }

  async exportBackup(): Promise<BackupPayload> {
    const data = await this.loadAll();
    return {
      app: 'Credit Manager',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      ...data,
    };
  }

  async restoreBackup(payload: BackupPayload): Promise<void> {
    const db = await this.init();
    if (
      !payload ||
      payload.app !== 'Credit Manager' ||
      !Array.isArray(payload.customers) ||
      !Array.isArray(payload.credits) ||
      !Array.isArray(payload.payments)
    ) {
      throw new Error('Format file backup tidak valid untuk Credit Manager.');
    }

    const statements: Array<{ statement: string; values?: unknown[] }> = [
      { statement: 'DELETE FROM payments' },
      { statement: 'DELETE FROM credits' },
      { statement: 'DELETE FROM customers' },
      { statement: 'DELETE FROM app_settings' },
    ];

    for (const c of payload.customers) {
      statements.push({
        statement:
          'INSERT INTO customers (id, name, phone, address, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        values: [
          c.id,
          c.name,
          c.phone ?? '',
          c.address ?? '',
          c.notes ?? '',
          c.createdAt,
          c.updatedAt ?? c.createdAt,
        ],
      });
    }

    for (const cr of payload.credits) {
      statements.push({
        statement: `INSERT INTO credits (
          id, customer_id, item_name, item_category, item_price, margin_amount,
          total_price, down_payment, principal_amount, payment_type, tenor_months,
          installment_amount, start_date, first_due_date, due_day, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        values: [
          cr.id,
          cr.customerId,
          cr.itemName,
          cr.itemCategory ?? 'Lainnya',
          Number(cr.itemPrice ?? 0),
          Number(cr.marginAmount ?? 0),
          Number(cr.totalPrice ?? 0),
          Number(cr.downPayment ?? 0),
          Number(cr.principalAmount ?? 0),
          cr.paymentType === 'flexible' ? 'flexible' : 'fixed',
          Number(cr.tenorMonths ?? 1),
          Number(cr.installmentAmount ?? 0),
          cr.startDate,
          cr.firstDueDate,
          Number(cr.dueDay ?? 1),
          cr.notes ?? '',
          cr.createdAt,
          cr.updatedAt ?? cr.createdAt,
        ],
      });
    }

    for (const p of payload.payments) {
      statements.push({
        statement: `INSERT INTO payments (
          id, credit_id, customer_id, amount, payment_date, payment_method,
          installment_number, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        values: [
          p.id,
          p.creditId,
          p.customerId,
          Number(p.amount ?? 0),
          p.paymentDate,
          p.paymentMethod ?? 'Tunai',
          p.installmentNumber ?? null,
          p.notes ?? '',
          p.createdAt,
        ],
      });
    }

    const s = payload.settings ?? DEFAULT_SETTINGS;
    statements.push(
      {
        statement: 'INSERT INTO app_settings (key, value) VALUES (?, ?)',
        values: ['reminderDaysBefore', String(s.reminderDaysBefore ?? 3)],
      },
      {
        statement: 'INSERT INTO app_settings (key, value) VALUES (?, ?)',
        values: ['reminderHour', String(s.reminderHour ?? 9)],
      },
      {
        statement: 'INSERT INTO app_settings (key, value) VALUES (?, ?)',
        values: ['notificationsEnabled', String(s.notificationsEnabled ?? true)],
      },
    );

    await db.executeSet(statements, true);
    await this.persistIfWeb();
  }

  async clearAll(): Promise<void> {
    const db = await this.init();
    await db.executeSet(
      [
        { statement: 'DELETE FROM payments' },
        { statement: 'DELETE FROM credits' },
        { statement: 'DELETE FROM customers' },
      ],
      true,
    );
    await this.persistIfWeb();
  }
}

export const dbService = new CreditDatabaseService();
