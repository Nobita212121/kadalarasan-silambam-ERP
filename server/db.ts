import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const DB_PATH = path.join(DATA_DIR, 'kadalarasan_academy.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUPS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA journal_mode = DELETE;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS academy_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    academy_name TEXT NOT NULL,
    master_name TEXT NOT NULL,
    contact_number TEXT NOT NULL,
    default_monthly_fee INTEGER NOT NULL DEFAULT 1000,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    mobile TEXT NOT NULL,
    parent_contact TEXT NOT NULL,
    joining_date TEXT NOT NULL,
    address TEXT NOT NULL,
    batch TEXT NOT NULL DEFAULT 'Evening',
    monthly_fee INTEGER,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Present', 'Absent', 'Leave')),
    remarks TEXT NOT NULL DEFAULT '',
    marked_by TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (student_id, date)
  );

  CREATE TABLE IF NOT EXISTS fee_monthly_overrides (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    billing_month TEXT NOT NULL,
    expected_amount INTEGER NOT NULL CHECK (expected_amount >= 0),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (student_id, billing_month)
  );

  CREATE TABLE IF NOT EXISTS fee_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    receipt_no TEXT NOT NULL UNIQUE,
    student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
    billing_month TEXT NOT NULL,
    amount_paid INTEGER NOT NULL CHECK (amount_paid > 0),
    payment_date TEXT NOT NULL,
    payment_method TEXT NOT NULL CHECK (payment_method IN ('Cash', 'UPI', 'Bank Transfer', 'Card')),
    notes TEXT NOT NULL DEFAULT '',
    recorded_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS backups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL UNIQUE,
    backup_type TEXT NOT NULL DEFAULT 'JSON Snapshot',
    record_count INTEGER NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
  CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id);
  CREATE INDEX IF NOT EXISTS idx_payments_month ON fee_payments(billing_month);
  CREATE INDEX IF NOT EXISTS idx_payments_student ON fee_payments(student_id);
`);

export interface StudentRow {
  id: number;
  student_id: string;
  name: string;
  mobile: string;
  parent_contact: string;
  joining_date: string;
  address: string;
  batch: string;
  monthly_fee: number | null;
  status: 'active' | 'inactive';
  created_at: string;
  updated_at: string;
}

export interface AcademySettingsRow {
  id: number;
  academy_name: string;
  master_name: string;
  contact_number: string;
  default_monthly_fee: number;
  updated_at: string;
}

export function getAcademySettings(): AcademySettingsRow {
  const row = db
    .prepare('SELECT id, academy_name, master_name, contact_number, default_monthly_fee, updated_at FROM academy_settings WHERE id = 1')
    .get() as unknown as AcademySettingsRow | undefined;
  if (!row) {
    db.prepare(
      `INSERT INTO academy_settings (id, academy_name, master_name, contact_number, default_monthly_fee)
       VALUES (1, ?, ?, ?, ?)`
    ).run(
      'Kadalarasan Silambam Sports & Martial Arts Academy',
      'Moorthi',
      '9840161381',
      1000
    );
    return getAcademySettings();
  }
  return row;
}

export function seedInitialData(): void {
  getAcademySettings();

  db.exec(`
    CREATE TABLE IF NOT EXISTS seed_flags (
      key TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const adminCount = (db.prepare('SELECT COUNT(*) as cnt FROM admins').get() as { cnt: number }).cnt;
  if (adminCount === 0) {
    const initialAdminUser = process.env.ADMIN_USERNAME?.trim() || 'moorthi';
    const initialAdminPass = process.env.ADMIN_PASSWORD?.trim() || 'Kadalarasan@2026';
    db.prepare('INSERT INTO admins (username, full_name, password_hash) VALUES (?, ?, ?)').run(
      initialAdminUser,
      'Master Moorthi',
      hashPassword(initialAdminPass)
    );
  }

  const secondAdminSeeded = db
    .prepare('SELECT key FROM seed_flags WHERE key = ?')
    .get('second_admin_purushoth_v1');
  if (!secondAdminSeeded) {
    const secondAdminUser = process.env.SECOND_ADMIN_USERNAME?.trim() || 'purushoth';
    const secondAdminPass = process.env.SECOND_ADMIN_PASSWORD?.trim() || 'purushoth2107';
    const existingOld = db
      .prepare('SELECT id FROM admins WHERE username = ?')
      .get('admin2') as { id: number } | undefined;
    const existingPurushoth = db
      .prepare('SELECT id FROM admins WHERE username = ?')
      .get(secondAdminUser) as { id: number } | undefined;

    if (existingOld && !existingPurushoth) {
      db.prepare('UPDATE admins SET username = ?, full_name = ?, password_hash = ? WHERE id = ?').run(
        secondAdminUser,
        'Purushoth',
        hashPassword(secondAdminPass),
        existingOld.id
      );
    } else if (!existingPurushoth) {
      db.prepare('INSERT INTO admins (username, full_name, password_hash) VALUES (?, ?, ?)').run(
        secondAdminUser,
        'Purushoth',
        hashPassword(secondAdminPass)
      );
    } else {
      db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(
        hashPassword(secondAdminPass),
        existingPurushoth.id
      );
    }
    db.prepare('INSERT OR IGNORE INTO seed_flags (key) VALUES (?)').run('second_admin_v1');
    db.prepare('INSERT OR IGNORE INTO seed_flags (key) VALUES (?)').run('second_admin_purushoth_v1');
  }

  const clearedStudents = db
    .prepare('SELECT key FROM seed_flags WHERE key = ?')
    .get('clear_sample_students_v1');
  if (!clearedStudents) {
    db.exec('BEGIN');
    try {
      db.exec('DELETE FROM fee_payments;');
      db.exec('DELETE FROM fee_monthly_overrides;');
      db.exec('DELETE FROM attendance;');
      db.exec('DELETE FROM students;');
      db.prepare('INSERT OR IGNORE INTO seed_flags (key) VALUES (?)').run('clear_sample_students_v1');
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

export function generateNextStudentId(): string {
  const year = new Date().getFullYear();
  const prefix = `KSS-${year}-`;
  const rows = db
    .prepare('SELECT student_id FROM students WHERE student_id LIKE ? ORDER BY student_id DESC')
    .all(`${prefix}%`) as Array<{ student_id: string }>;

  let maxNum = 0;
  for (const r of rows) {
    const part = r.student_id.slice(prefix.length);
    const n = Number.parseInt(part, 10);
    if (!Number.isNaN(n) && n > maxNum) {
      maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function generateNextReceiptNo(paymentDate: string): string {
  const ymCompact = paymentDate.slice(0, 7).replace('-', '');
  const prefix = `RCP-${ymCompact}-`;
  const rows = db
    .prepare('SELECT receipt_no FROM fee_payments WHERE receipt_no LIKE ?')
    .all(`${prefix}%`) as Array<{ receipt_no: string }>;

  let maxNum = 0;
  for (const r of rows) {
    const part = r.receipt_no.slice(prefix.length);
    const n = Number.parseInt(part, 10);
    if (!Number.isNaN(n) && n > maxNum) {
      maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

export interface StudentMonthlyFeeSummary {
  student_id: string;
  name: string;
  mobile: string;
  batch: string;
  status: 'active' | 'inactive';
  joining_date: string;
  billing_month: string;
  expected_fee: number;
  amount_paid: number;
  pending_balance: number;
  fee_status: 'Paid' | 'Unpaid';
  last_payment_date: string | null;
  last_receipt_no: string | null;
}

export function getMonthlyFeeSummary(billingMonth: string, includeInactive = false): StudentMonthlyFeeSummary[] {
  const settings = getAcademySettings();
  const students = db
    .prepare(
      `SELECT id, student_id, name, mobile, parent_contact, joining_date, address, batch, monthly_fee, status
       FROM students
       WHERE (? = 1 OR status = 'active')
         AND substr(joining_date, 1, 7) <= ?
       ORDER BY student_id ASC`
    )
    .all(includeInactive ? 1 : 0, billingMonth) as unknown as StudentRow[];

  const overrides = db
    .prepare('SELECT student_id, expected_amount FROM fee_monthly_overrides WHERE billing_month = ?')
    .all(billingMonth) as Array<{ student_id: string; expected_amount: number }>;
  const overrideMap = new Map<string, number>();
  for (const o of overrides) {
    overrideMap.set(o.student_id, o.expected_amount);
  }

  const payments = db
    .prepare(
      `SELECT student_id, SUM(amount_paid) as total_paid, MAX(payment_date) as last_date, MAX(receipt_no) as last_receipt
       FROM fee_payments
       WHERE billing_month = ?
       GROUP BY student_id`
    )
    .all(billingMonth) as Array<{
      student_id: string;
      total_paid: number;
      last_date: string | null;
      last_receipt: string | null;
    }>;

  const paymentMap = new Map<string, { total_paid: number; last_date: string | null; last_receipt: string | null }>();
  for (const p of payments) {
    paymentMap.set(p.student_id, {
      total_paid: Number(p.total_paid || 0),
      last_date: p.last_date,
      last_receipt: p.last_receipt,
    });
  }

  return students.map((s) => {
    const expectedFee = overrideMap.get(s.student_id) ?? s.monthly_fee ?? settings.default_monthly_fee;
    const paidInfo = paymentMap.get(s.student_id);
    const amountPaid = paidInfo ? paidInfo.total_paid : 0;
    const pendingBalance = Math.max(0, expectedFee - amountPaid);
    const feeStatus: 'Paid' | 'Unpaid' = amountPaid >= expectedFee ? 'Paid' : 'Unpaid';

    return {
      student_id: s.student_id,
      name: s.name,
      mobile: s.mobile,
      batch: s.batch,
      status: s.status,
      joining_date: s.joining_date,
      billing_month: billingMonth,
      expected_fee: expectedFee,
      amount_paid: amountPaid,
      pending_balance: pendingBalance,
      fee_status: feeStatus,
      last_payment_date: paidInfo?.last_date ?? null,
      last_receipt_no: paidInfo?.last_receipt ?? null,
    };
  });
}

export function createBackupSnapshot(createdBy: string): {
  id: number;
  filename: string;
  record_count: number;
  created_at: string;
} {
  const settings = db.prepare('SELECT * FROM academy_settings').all();
  const students = db.prepare('SELECT * FROM students').all();
  const attendance = db.prepare('SELECT * FROM attendance').all();
  const feeOverrides = db.prepare('SELECT * FROM fee_monthly_overrides').all();
  const feePayments = db.prepare('SELECT * FROM fee_payments').all();

  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    exportedBy: createdBy,
    academy: 'Kadalarasan Silambam Sports & Martial Arts Academy',
    data: {
      academy_settings: settings,
      students,
      attendance,
      fee_monthly_overrides: feeOverrides,
      fee_payments: feePayments,
    },
  };

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const suffix = crypto.randomBytes(2).toString('hex');
  const filename = `kadalarasan-backup-${stamp}-${suffix}.json`;
  const resolvedPath = path.resolve(BACKUPS_DIR, filename);
  if (!resolvedPath.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Invalid backup target path');
  }

  fs.writeFileSync(resolvedPath, JSON.stringify(payload, null, 2), 'utf8');
  const recordCount = students.length + attendance.length + feePayments.length;

  const result = db
    .prepare('INSERT INTO backups (filename, backup_type, record_count, created_by) VALUES (?, ?, ?, ?)')
    .run(filename, 'JSON Snapshot', recordCount, createdBy);

  return {
    id: Number(result.lastInsertRowid),
    filename,
    record_count: recordCount,
    created_at: new Date().toISOString(),
  };
}
