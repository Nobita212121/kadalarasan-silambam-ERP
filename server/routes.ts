import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireStudent,
  signAuthToken,
  verifyPassword,
} from './auth.ts';
import {
  BACKUPS_DIR,
  createBackupSnapshot,
  db,
  generateNextReceiptNo,
  generateNextStudentId,
  getAcademySettings,
  getMonthlyFeeSummary,
  type StudentRow,
} from './db.ts';

function isValidYMD(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function isValidYM(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m] = value.split('-').map(Number);
  return Number.isInteger(y) && y >= 1900 && y <= 2100 && Number.isInteger(m) && m >= 1 && m <= 12;
}

function currentYM(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function currentYMD(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function shiftMonth(ym: string, offset: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

function listMonthsBetween(startYM: string, endYM: string): string[] {
  const months: string[] = [];
  let cursor = startYM;
  let guard = 0;
  while (cursor <= endYM && guard < 120) {
    months.push(cursor);
    cursor = shiftMonth(cursor, 1);
    guard += 1;
  }
  return months;
}

function isEnvManagedAdmin(username: string): boolean {
  const envAdminUser = process.env.ADMIN_USERNAME?.trim();
  const envAdminPass = process.env.ADMIN_PASSWORD?.trim();
  return Boolean(envAdminUser && envAdminPass && username.toLowerCase() === envAdminUser.toLowerCase());
}

function verifyActiveAdmin(req: AuthenticatedRequest, res: express.Response, next: express.NextFunction): void {
  requireAdmin(req, res, () => {
    const username = req.user?.username;
    if (!username) {
      res.status(401).json({ error: 'Invalid session. Please sign in again.' });
      return;
    }
    if (isEnvManagedAdmin(username)) {
      next();
      return;
    }
    const admin = db.prepare('SELECT id FROM admins WHERE username = ?').get(username) as { id: number } | undefined;
    if (!admin) {
      res.status(401).json({ error: 'Administrator account no longer active. Please sign in again.' });
      return;
    }
    next();
  });
}

function verifyActiveStudent(req: AuthenticatedRequest, res: express.Response, next: express.NextFunction): void {
  requireStudent(req, res, () => {
    const studentId = req.user?.studentId;
    if (!studentId) {
      res.status(401).json({ error: 'Invalid session. Please sign in again.' });
      return;
    }
    const student = db
      .prepare('SELECT status FROM students WHERE student_id = ?')
      .get(studentId) as { status: 'active' | 'inactive' } | undefined;
    if (!student) {
      res.status(401).json({ error: 'Student account not found. Please sign in again.' });
      return;
    }
    if (student.status !== 'active') {
      res.status(401).json({ error: 'Student account is inactive. Please contact Master Moorthi (9840161381).' });
      return;
    }
    next();
  });
}

export function registerRoutes(app: express.Express): void {
  const api = express.Router();

  // Public academy metadata for login screen
  api.get('/public/academy', (_req, res) => {
    const settings = getAcademySettings();
    res.json({
      academyName: settings.academy_name,
      masterName: settings.master_name,
      contactNumber: settings.contact_number,
      defaultMonthlyFee: settings.default_monthly_fee,
    });
  });

  // ==========================================
  // AUTHENTICATION PORTALS (INDEPENDENT)
  // ==========================================
  api.post('/auth/admin/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const cleanUsername = username.trim();
    const envAdminUser = process.env.ADMIN_USERNAME?.trim();
    const envAdminPass = process.env.ADMIN_PASSWORD?.trim();

    if (envAdminUser && envAdminPass && cleanUsername.toLowerCase() === envAdminUser.toLowerCase()) {
      if (password === envAdminPass) {
        const token = signAuthToken({
          id: 1,
          role: 'admin',
          username: envAdminUser,
          fullName: 'Master Moorthi',
        });
        res.json({
          token,
          user: { id: 1, role: 'admin', username: envAdminUser, fullName: 'Master Moorthi' },
        });
        return;
      }
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const admin = db
      .prepare('SELECT id, username, full_name, password_hash FROM admins WHERE username = ?')
      .get(cleanUsername) as { id: number; username: string; full_name: string; password_hash: string } | undefined;

    if (!admin || !verifyPassword(password, admin.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator username or password.' });
      return;
    }

    const token = signAuthToken({
      id: admin.id,
      role: 'admin',
      username: admin.username,
      fullName: admin.full_name,
    });

    res.json({
      token,
      user: {
        id: admin.id,
        role: 'admin',
        username: admin.username,
        fullName: admin.full_name,
      },
    });
  });

  api.post('/auth/student/login', (req, res) => {
    const { studentId, password } = req.body ?? {};
    if (typeof studentId !== 'string' || typeof password !== 'string' || !studentId.trim() || !password) {
      res.status(400).json({ error: 'Student ID and password are required.' });
      return;
    }

    const cleanId = studentId.trim().toUpperCase();
    const student = db
      .prepare(
        `SELECT id, student_id, name, status, password_hash
         FROM students
         WHERE UPPER(student_id) = ?`
      )
      .get(cleanId) as
      | { id: number; student_id: string; name: string; status: 'active' | 'inactive'; password_hash: string }
      | undefined;

    if (!student || !verifyPassword(password, student.password_hash)) {
      res.status(401).json({ error: 'Invalid Student ID or password.' });
      return;
    }

    if (student.status !== 'active') {
      res.status(403).json({
        error: 'Your student account is currently inactive. Please contact Master Moorthi (9840161381).',
      });
      return;
    }

    const token = signAuthToken({
      id: student.id,
      role: 'student',
      username: student.student_id,
      fullName: student.name,
      studentId: student.student_id,
    });

    res.json({
      token,
      user: {
        id: student.id,
        role: 'student',
        username: student.student_id,
        fullName: student.name,
        studentId: student.student_id,
      },
    });
  });

  api.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user, academy: getAcademySettings() });
  });

  // ==========================================
  // ADMIN ROUTES
  // ==========================================
  api.get('/admin/dashboard', requireAuth, verifyActiveAdmin, (req, res) => {
    const month = isValidYM(req.query.month) ? req.query.month : currentYM();
    const date = isValidYMD(req.query.date) ? req.query.date : currentYMD();

    const counts = db
      .prepare(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
          SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) as inactive
         FROM students`
      )
      .get() as { total: number; active: number; inactive: number };

    const todayAttendance = db
      .prepare(
        `SELECT a.status, COUNT(*) as cnt
         FROM attendance a
         JOIN students s ON s.student_id = a.student_id
         WHERE a.date = ? AND s.status = 'active'
         GROUP BY a.status`
      )
      .all(date) as Array<{ status: string; cnt: number }>;

    let presentToday = 0;
    let absentToday = 0;
    let leaveToday = 0;
    for (const row of todayAttendance) {
      if (row.status === 'Present') presentToday = row.cnt;
      if (row.status === 'Absent') absentToday = row.cnt;
      if (row.status === 'Leave') leaveToday = row.cnt;
    }
    const unmarkedToday = Math.max(0, (counts.active || 0) - (presentToday + absentToday + leaveToday));

    const monthFeeRows = getMonthlyFeeSummary(month, false);
    const monthlyExpected = monthFeeRows.reduce((sum, r) => sum + r.expected_fee, 0);
    const monthlyCollected = monthFeeRows.reduce((sum, r) => sum + r.amount_paid, 0);
    const monthlyPending = monthFeeRows.reduce((sum, r) => sum + r.pending_balance, 0);

    // 6-month trend ending at selected month
    const monthlyCollectionSeries = [];
    for (let i = 5; i >= 0; i--) {
      const m = shiftMonth(month, -i);
      const summary = getMonthlyFeeSummary(m, false);
      const expected = summary.reduce((s, r) => s + r.expected_fee, 0);
      const collected = summary.reduce((s, r) => s + r.amount_paid, 0);
      const pending = summary.reduce((s, r) => s + r.pending_balance, 0);
      monthlyCollectionSeries.push({
        month: m,
        label: formatMonthLabel(m),
        expected,
        collected,
        pending,
      });
    }

    // Monthly attendance stats for selected month (active students)
    const monthAttendance = db
      .prepare(
        `SELECT a.status, COUNT(*) as cnt
         FROM attendance a
         JOIN students s ON s.student_id = a.student_id
         WHERE substr(a.date, 1, 7) = ? AND s.status = 'active'
         GROUP BY a.status`
      )
      .all(month) as Array<{ status: string; cnt: number }>;

    let monthPresent = 0;
    let monthAbsent = 0;
    let monthLeave = 0;
    for (const r of monthAttendance) {
      if (r.status === 'Present') monthPresent = r.cnt;
      if (r.status === 'Absent') monthAbsent = r.cnt;
      if (r.status === 'Leave') monthLeave = r.cnt;
    }
    const monthTotalMarked = monthPresent + monthAbsent + monthLeave;
    const monthAttendanceRate =
      monthTotalMarked > 0 ? Math.round((monthPresent / monthTotalMarked) * 1000) / 10 : 0;

    const recentPayments = db
      .prepare(
        `SELECT p.id, p.receipt_no, p.student_id, s.name as student_name, s.batch,
                p.billing_month, p.amount_paid, p.payment_date, p.payment_method, p.notes
         FROM fee_payments p
         JOIN students s ON s.student_id = p.student_id
         ORDER BY p.payment_date DESC, p.id DESC
         LIMIT 8`
      )
      .all();

    res.json({
      selectedMonth: month,
      selectedDate: date,
      stats: {
        totalStudents: counts.total || 0,
        activeStudents: counts.active || 0,
        inactiveStudents: counts.inactive || 0,
        presentToday,
        absentToday,
        leaveToday,
        unmarkedToday,
        monthlyExpected,
        monthlyCollected,
        monthlyPending,
        monthAttendanceRate,
      },
      monthlyCollectionSeries,
      attendanceBreakdown: {
        present: monthPresent,
        absent: monthAbsent,
        leave: monthLeave,
        totalMarked: monthTotalMarked,
        attendanceRate: monthAttendanceRate,
      },
      recentPayments,
    });
  });

  // STUDENT MANAGEMENT
  api.get('/admin/students', requireAuth, verifyActiveAdmin, (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
    const batchFilter = typeof req.query.batch === 'string' ? req.query.batch : 'all';

    let sql = `
      SELECT id, student_id, name, mobile, parent_contact, joining_date, address, batch, monthly_fee, status, created_at, updated_at
      FROM students
      WHERE 1 = 1
    `;
    const params: Array<string> = [];

    if (statusFilter === 'active' || statusFilter === 'inactive') {
      sql += ' AND status = ?';
      params.push(statusFilter);
    }
    if (batchFilter && batchFilter !== 'all') {
      sql += ' AND batch = ?';
      params.push(batchFilter);
    }
    if (search) {
      sql += ' AND (LOWER(name) LIKE ? OR LOWER(student_id) LIKE ? OR mobile LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    sql += ' ORDER BY student_id ASC';

    const students = db.prepare(sql).all(...params);
    res.json({ students, nextStudentId: generateNextStudentId() });
  });

  api.post('/admin/students', requireAuth, verifyActiveAdmin, (req, res) => {
    const {
      name,
      mobile,
      parent_contact,
      joining_date,
      address,
      batch,
      monthly_fee,
      password,
    } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Student full name is required (min 2 characters).' });
      return;
    }
    if (typeof mobile !== 'string' || !/^\d{10,15}$/.test(mobile.trim())) {
      res.status(400).json({ error: 'Valid student mobile number (10-15 digits) is required.' });
      return;
    }
    if (typeof parent_contact !== 'string' || !/^\d{10,15}$/.test(parent_contact.trim())) {
      res.status(400).json({ error: 'Valid parent contact number (10-15 digits) is required.' });
      return;
    }
    if (!isValidYMD(joining_date)) {
      res.status(400).json({ error: 'Valid joining date (YYYY-MM-DD) is required.' });
      return;
    }
    if (typeof address !== 'string' || address.trim().length < 3) {
      res.status(400).json({ error: 'Residential address is required.' });
      return;
    }

    const validBatch = typeof batch === 'string' && ['Morning', 'Evening', 'Weekend'].includes(batch)
      ? batch
      : 'Evening';

    const settings = getAcademySettings();
    const parsedFee =
      monthly_fee !== undefined && monthly_fee !== null && monthly_fee !== ''
        ? Number(monthly_fee)
        : settings.default_monthly_fee;

    if (!Number.isFinite(parsedFee) || parsedFee < 0) {
      res.status(400).json({ error: 'Monthly fee must be a valid non-negative number.' });
      return;
    }

    const rawPassword = typeof password === 'string' && password.trim().length > 0 ? password.trim() : 'silambam123';
    if (rawPassword.length < 6) {
      res.status(400).json({ error: 'Student password must be at least 6 characters.' });
      return;
    }

    const studentId = generateNextStudentId();
    const pwHash = hashPassword(rawPassword);

    db.prepare(
      `INSERT INTO students (student_id, name, mobile, parent_contact, joining_date, address, batch, monthly_fee, status, password_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
    ).run(
      studentId,
      name.trim(),
      mobile.trim(),
      parent_contact.trim(),
      joining_date,
      address.trim(),
      validBatch,
      Math.round(parsedFee),
      pwHash
    );

    const created = db
      .prepare(
        `SELECT id, student_id, name, mobile, parent_contact, joining_date, address, batch, monthly_fee, status, created_at, updated_at
         FROM students WHERE student_id = ?`
      )
      .get(studentId);

    res.status(201).json({ student: created });
  });

  api.put('/admin/students/:studentId', requireAuth, verifyActiveAdmin, (req, res) => {
    const targetId = req.params.studentId;
    const existing = db
      .prepare('SELECT student_id FROM students WHERE student_id = ?')
      .get(targetId) as { student_id: string } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const { name, mobile, parent_contact, joining_date, address, batch, monthly_fee, status } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Student name is required.' });
      return;
    }
    if (typeof mobile !== 'string' || !/^\d{10,15}$/.test(mobile.trim())) {
      res.status(400).json({ error: 'Valid student mobile number (10-15 digits) is required.' });
      return;
    }
    if (typeof parent_contact !== 'string' || !/^\d{10,15}$/.test(parent_contact.trim())) {
      res.status(400).json({ error: 'Valid parent contact number (10-15 digits) is required.' });
      return;
    }
    if (!isValidYMD(joining_date)) {
      res.status(400).json({ error: 'Valid joining date is required.' });
      return;
    }
    if (typeof address !== 'string' || address.trim().length < 3) {
      res.status(400).json({ error: 'Address is required.' });
      return;
    }

    const validBatch = typeof batch === 'string' && ['Morning', 'Evening', 'Weekend'].includes(batch)
      ? batch
      : 'Evening';
    const validStatus = status === 'inactive' ? 'inactive' : 'active';
    const parsedFee = Number(monthly_fee);
    if (!Number.isFinite(parsedFee) || parsedFee < 0) {
      res.status(400).json({ error: 'Valid monthly fee is required.' });
      return;
    }

    db.prepare(
      `UPDATE students
       SET name = ?, mobile = ?, parent_contact = ?, joining_date = ?, address = ?,
           batch = ?, monthly_fee = ?, status = ?, updated_at = datetime('now')
       WHERE student_id = ?`
    ).run(
      name.trim(),
      mobile.trim(),
      parent_contact.trim(),
      joining_date,
      address.trim(),
      validBatch,
      Math.round(parsedFee),
      validStatus,
      targetId
    );

    const updated = db
      .prepare(
        `SELECT id, student_id, name, mobile, parent_contact, joining_date, address, batch, monthly_fee, status, created_at, updated_at
         FROM students WHERE student_id = ?`
      )
      .get(targetId);

    res.json({ student: updated });
  });

  api.patch('/admin/students/:studentId/status', requireAuth, verifyActiveAdmin, (req, res) => {
    const targetId = req.params.studentId;
    const { status } = req.body ?? {};
    if (status !== 'active' && status !== 'inactive') {
      res.status(400).json({ error: 'Status must be active or inactive.' });
      return;
    }
    const result = db
      .prepare(`UPDATE students SET status = ?, updated_at = datetime('now') WHERE student_id = ?`)
      .run(status, targetId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json({ student_id: targetId, status });
  });

  api.post('/admin/students/:studentId/reset-password', requireAuth, verifyActiveAdmin, (req, res) => {
    const targetId = req.params.studentId;
    const { newPassword } = req.body ?? {};
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const result = db
      .prepare(`UPDATE students SET password_hash = ?, updated_at = datetime('now') WHERE student_id = ?`)
      .run(hashPassword(newPassword.trim()), targetId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json({ message: `Password updated for ${targetId}.` });
  });

  api.delete('/admin/students/:studentId', requireAuth, verifyActiveAdmin, (req, res) => {
    const targetId = req.params.studentId;
    const result = db.prepare('DELETE FROM students WHERE student_id = ?').run(targetId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json({ message: `Student ${targetId} permanently deleted.` });
  });

  // ATTENDANCE MANAGEMENT
  api.get('/admin/attendance', requireAuth, verifyActiveAdmin, (req, res) => {
    const date = isValidYMD(req.query.date) ? req.query.date : currentYMD();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const batchFilter = typeof req.query.batch === 'string' ? req.query.batch : 'all';

    let sql = `
      SELECT s.student_id, s.name, s.batch, s.mobile, s.joining_date, s.status as student_status,
             a.status as attendance_status, a.remarks, a.updated_at as marked_at
      FROM students s
      LEFT JOIN attendance a ON a.student_id = s.student_id AND a.date = ?
      WHERE s.status = 'active'
    `;
    const params: Array<string> = [date];

    if (batchFilter !== 'all') {
      sql += ' AND s.batch = ?';
      params.push(batchFilter);
    }
    if (search) {
      sql += ' AND (LOWER(s.name) LIKE ? OR LOWER(s.student_id) LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like);
    }
    sql += ' ORDER BY s.student_id ASC';

    const rows = db.prepare(sql).all(...params);
    res.json({ date, rows });
  });

  api.post('/admin/attendance', requireAuth, verifyActiveAdmin, (req: AuthenticatedRequest, res) => {
    const { date, records } = req.body ?? {};
    if (!isValidYMD(date)) {
      res.status(400).json({ error: 'Valid attendance date (YYYY-MM-DD) is required.' });
      return;
    }
    if (!Array.isArray(records) || records.length === 0) {
      res.status(400).json({ error: 'Attendance records array is required.' });
      return;
    }

    const markedBy = req.user?.fullName || 'Master Moorthi';
    const upsert = db.prepare(`
      INSERT INTO attendance (student_id, date, status, remarks, marked_by, updated_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(student_id, date) DO UPDATE SET
        status = excluded.status,
        remarks = excluded.remarks,
        marked_by = excluded.marked_by,
        updated_at = datetime('now')
    `);

    const checkStudent = db.prepare('SELECT student_id FROM students WHERE student_id = ?');

    db.exec('BEGIN');
    try {
      let savedCount = 0;
      for (const rec of records) {
        if (!rec || typeof rec.student_id !== 'string') continue;
        if (!['Present', 'Absent', 'Leave'].includes(rec.status)) continue;
        const exists = checkStudent.get(rec.student_id);
        if (!exists) continue;
        const remarks = typeof rec.remarks === 'string' ? rec.remarks.trim().slice(0, 200) : '';
        upsert.run(rec.student_id, date, rec.status, remarks, markedBy);
        savedCount += 1;
      }
      if (savedCount === 0) {
        db.exec('ROLLBACK');
        res.status(400).json({ error: 'No valid attendance records were provided.' });
        return;
      }
      db.exec('COMMIT');
      res.json({ date, savedCount });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  api.get('/admin/attendance/monthly', requireAuth, verifyActiveAdmin, (req, res) => {
    const month = isValidYM(req.query.month) ? req.query.month : currentYM();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const studentIdFilter = typeof req.query.studentId === 'string' ? req.query.studentId.trim() : '';

    let studentSql = `
      SELECT student_id, name, batch, mobile, status
      FROM students
      WHERE status = 'active'
    `;
    const params: string[] = [];
    if (studentIdFilter) {
      studentSql += ' AND student_id = ?';
      params.push(studentIdFilter);
    }
    if (search) {
      studentSql += ' AND (LOWER(name) LIKE ? OR LOWER(student_id) LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    studentSql += ' ORDER BY student_id ASC';

    const students = db.prepare(studentSql).all(...params) as Array<{
      student_id: string;
      name: string;
      batch: string;
      mobile: string;
      status: string;
    }>;

    const attendanceRows = db
      .prepare(
        `SELECT student_id, date, status, remarks
         FROM attendance
         WHERE substr(date, 1, 7) = ?
         ORDER BY date DESC`
      )
      .all(month) as Array<{ student_id: string; date: string; status: string; remarks: string }>;

    const byStudent = new Map<
      string,
      { present: number; absent: number; leave: number; total: number; records: typeof attendanceRows }
    >();

    for (const row of attendanceRows) {
      let entry = byStudent.get(row.student_id);
      if (!entry) {
        entry = { present: 0, absent: 0, leave: 0, total: 0, records: [] };
        byStudent.set(row.student_id, entry);
      }
      if (row.status === 'Present') entry.present += 1;
      if (row.status === 'Absent') entry.absent += 1;
      if (row.status === 'Leave') entry.leave += 1;
      entry.total += 1;
      entry.records.push(row);
    }

    const summary = students.map((s) => {
      const stats = byStudent.get(s.student_id) ?? { present: 0, absent: 0, leave: 0, total: 0, records: [] };
      const percentage = stats.total > 0 ? Math.round((stats.present / stats.total) * 1000) / 10 : 0;
      return {
        student_id: s.student_id,
        name: s.name,
        batch: s.batch,
        present_days: stats.present,
        absent_days: stats.absent,
        leave_days: stats.leave,
        total_days: stats.total,
        attendance_percentage: percentage,
        records: studentIdFilter ? stats.records : undefined,
      };
    });

    res.json({ month, summary });
  });

  // MONTHLY FEE MANAGEMENT
  api.get('/admin/fees', requireAuth, verifyActiveAdmin, (req, res) => {
    const month = isValidYM(req.query.month) ? req.query.month : currentYM();
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const settings = getAcademySettings();
    const allRows = getMonthlyFeeSummary(month, false);

    const summary = {
      totalExpected: allRows.reduce((s, r) => s + r.expected_fee, 0),
      totalCollected: allRows.reduce((s, r) => s + r.amount_paid, 0),
      totalPending: allRows.reduce((s, r) => s + r.pending_balance, 0),
      paidCount: allRows.filter((r) => r.fee_status === 'Paid').length,
      unpaidCount: allRows.filter((r) => r.fee_status === 'Unpaid').length,
    };

    const filteredRows = allRows.filter((r) => {
      if (statusFilter !== 'all' && r.fee_status !== statusFilter) return false;
      if (search && !r.name.toLowerCase().includes(search) && !r.student_id.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });

    const payments = db
      .prepare(
        `SELECT p.id, p.receipt_no, p.student_id, s.name as student_name, s.batch,
                p.billing_month, p.amount_paid, p.payment_date, p.payment_method, p.notes, p.recorded_by
         FROM fee_payments p
         JOIN students s ON s.student_id = p.student_id
         WHERE p.billing_month = ?
         ORDER BY p.payment_date DESC, p.id DESC`
      )
      .all(month);

    res.json({
      month,
      defaultMonthlyFee: settings.default_monthly_fee,
      summary,
      rows: filteredRows,
      payments,
    });
  });

  api.put('/admin/fees/settings', requireAuth, verifyActiveAdmin, (req, res) => {
    const { default_monthly_fee, academy_name, master_name, contact_number } = req.body ?? {};
    const fee = Number(default_monthly_fee);
    if (!Number.isFinite(fee) || fee < 0) {
      res.status(400).json({ error: 'Default monthly fee must be a valid non-negative amount.' });
      return;
    }

    const current = getAcademySettings();
    db.prepare(
      `UPDATE academy_settings
       SET default_monthly_fee = ?,
           academy_name = ?,
           master_name = ?,
           contact_number = ?,
           updated_at = datetime('now')
       WHERE id = 1`
    ).run(
      Math.round(fee),
      typeof academy_name === 'string' && academy_name.trim() ? academy_name.trim() : current.academy_name,
      typeof master_name === 'string' && master_name.trim() ? master_name.trim() : current.master_name,
      typeof contact_number === 'string' && contact_number.trim() ? contact_number.trim() : current.contact_number
    );

    res.json({ settings: getAcademySettings() });
  });

  api.put('/admin/fees/override', requireAuth, verifyActiveAdmin, (req, res) => {
    const { student_id, billing_month, expected_amount } = req.body ?? {};
    if (typeof student_id !== 'string' || !isValidYM(billing_month)) {
      res.status(400).json({ error: 'Valid student_id and billing_month (YYYY-MM) are required.' });
      return;
    }
    const amt = Number(expected_amount);
    if (!Number.isFinite(amt) || amt < 0) {
      res.status(400).json({ error: 'Expected fee amount must be zero or positive.' });
      return;
    }
    db.prepare(
      `INSERT INTO fee_monthly_overrides (student_id, billing_month, expected_amount, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(student_id, billing_month) DO UPDATE SET
         expected_amount = excluded.expected_amount,
         updated_at = datetime('now')`
    ).run(student_id, billing_month, Math.round(amt));

    res.json({ student_id, billing_month, expected_amount: Math.round(amt) });
  });

  api.post('/admin/fees/mark-status', requireAuth, verifyActiveAdmin, (req: AuthenticatedRequest, res) => {
    const { student_id, billing_month, status, payment_method, payment_date } = req.body ?? {};
    if (typeof student_id !== 'string' || !student_id.trim()) {
      res.status(400).json({ error: 'Student ID is required.' });
      return;
    }
    if (!isValidYM(billing_month)) {
      res.status(400).json({ error: 'Valid billing month (YYYY-MM) is required.' });
      return;
    }
    if (status !== 'Paid' && status !== 'Unpaid') {
      res.status(400).json({ error: 'Fee status must be Paid or Unpaid.' });
      return;
    }

    const cleanStudentId = student_id.trim();
    const student = db
      .prepare('SELECT student_id, name FROM students WHERE student_id = ?')
      .get(cleanStudentId) as { student_id: string; name: string } | undefined;

    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    if (status === 'Unpaid') {
      db.prepare('DELETE FROM fee_payments WHERE student_id = ? AND billing_month = ?').run(
        cleanStudentId,
        billing_month
      );
      res.json({
        student_id: cleanStudentId,
        billing_month,
        fee_status: 'Unpaid',
      });
      return;
    }

    const monthRow = getMonthlyFeeSummary(billing_month, true).find(
      (r) => r.student_id === cleanStudentId
    );
    const expectedFee = monthRow?.expected_fee ?? getAcademySettings().default_monthly_fee;
    const alreadyPaid = monthRow?.amount_paid ?? 0;
    const remaining = Math.max(0, expectedFee - alreadyPaid);

    if (remaining <= 0) {
      res.json({
        student_id: cleanStudentId,
        billing_month,
        fee_status: 'Paid',
        receiptNo: monthRow?.last_receipt_no ?? null,
      });
      return;
    }

    const pDate = isValidYMD(payment_date) ? payment_date : currentYMD();
    const validMethod = ['Cash', 'UPI', 'Bank Transfer', 'Card'].includes(payment_method)
      ? payment_method
      : 'Cash';
    const receiptNo = generateNextReceiptNo(pDate);
    const recordedBy = req.user?.fullName || 'Administrator';

    db.prepare(
      `INSERT INTO fee_payments (receipt_no, student_id, billing_month, amount_paid, payment_date, payment_method, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      receiptNo,
      cleanStudentId,
      billing_month,
      Math.round(remaining),
      pDate,
      validMethod,
      'Marked Paid by Administrator',
      recordedBy
    );

    res.json({
      student_id: cleanStudentId,
      billing_month,
      fee_status: 'Paid',
      receiptNo,
    });
  });

  api.post('/admin/fees/payments', requireAuth, verifyActiveAdmin, (req: AuthenticatedRequest, res) => {
    const { student_id, billing_month, amount_paid, payment_date, payment_method, notes } = req.body ?? {};

    if (typeof student_id !== 'string' || !student_id.trim()) {
      res.status(400).json({ error: 'Student ID is required.' });
      return;
    }
    if (!isValidYM(billing_month)) {
      res.status(400).json({ error: 'Valid billing month (YYYY-MM) is required.' });
      return;
    }
    const amt = Number(amount_paid);
    if (!Number.isFinite(amt) || amt <= 0) {
      res.status(400).json({ error: 'Payment amount must be greater than zero.' });
      return;
    }
    const pDate = isValidYMD(payment_date) ? payment_date : currentYMD();
    const validMethod = ['Cash', 'UPI', 'Bank Transfer', 'Card'].includes(payment_method)
      ? payment_method
      : 'Cash';

    const student = db
      .prepare('SELECT student_id, name, mobile, parent_contact, batch FROM students WHERE student_id = ?')
      .get(student_id.trim()) as StudentRow | undefined;

    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const receiptNo = generateNextReceiptNo(pDate);
    const recordedBy = req.user?.fullName || 'Master Moorthi';

    db.prepare(
      `INSERT INTO fee_payments (receipt_no, student_id, billing_month, amount_paid, payment_date, payment_method, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      receiptNo,
      student.student_id,
      billing_month,
      Math.round(amt),
      pDate,
      validMethod,
      typeof notes === 'string' ? notes.trim().slice(0, 250) : '',
      recordedBy
    );

    res.status(201).json({ receiptNo });
  });

  api.get('/admin/fees/receipt/:receiptNo', requireAuth, verifyActiveAdmin, (req, res) => {
    const receipt = buildReceiptPayload(req.params.receiptNo);
    if (!receipt) {
      res.status(404).json({ error: 'Receipt not found.' });
      return;
    }
    res.json({ receipt });
  });

  api.get('/admin/fees/outstanding-report', requireAuth, verifyActiveAdmin, (_req, res) => {
    const todayYM = currentYM();
    const students = db
      .prepare(
        `SELECT student_id, name, mobile, parent_contact, batch, joining_date, monthly_fee
         FROM students WHERE status = 'active' ORDER BY student_id ASC`
      )
      .all() as unknown as StudentRow[];

    const monthCache = new Map<string, Map<string, ReturnType<typeof getMonthlyFeeSummary>[number]>>();
    const getCachedMonthMap = (ym: string) => {
      let byStudent = monthCache.get(ym);
      if (!byStudent) {
        byStudent = new Map();
        for (const row of getMonthlyFeeSummary(ym, true)) {
          byStudent.set(row.student_id, row);
        }
        monthCache.set(ym, byStudent);
      }
      return byStudent;
    };

    const report = students
      .map((s) => {
        const startYM = s.joining_date.slice(0, 7);
        const months = listMonthsBetween(startYM, todayYM);
        let totalExpected = 0;
        let totalPaid = 0;
        const unpaidMonths: Array<{ month: string; expected: number; paid: number; balance: number }> = [];

        for (const m of months) {
          const row = getCachedMonthMap(m).get(s.student_id);
          if (row) {
            totalExpected += row.expected_fee;
            totalPaid += row.amount_paid;
            if (row.pending_balance > 0) {
              unpaidMonths.push({
                month: m,
                expected: row.expected_fee,
                paid: row.amount_paid,
                balance: row.pending_balance,
              });
            }
          }
        }
        return {
          student_id: s.student_id,
          name: s.name,
          mobile: s.mobile,
          parent_contact: s.parent_contact,
          batch: s.batch,
          total_expected: totalExpected,
          total_paid: totalPaid,
          total_pending: Math.max(0, totalExpected - totalPaid),
          unpaid_months: unpaidMonths,
        };
      })
      .filter((item) => item.total_pending > 0);

    res.json({ generatedAt: new Date().toISOString(), report });
  });

  // DATABASE BACKUPS & SETTINGS
  api.get('/admin/backups', requireAuth, verifyActiveAdmin, (_req, res) => {
    const rows = db
      .prepare('SELECT id, filename, backup_type, record_count, created_by, created_at FROM backups ORDER BY id DESC LIMIT 25')
      .all();
    res.json({ backups: rows });
  });

  api.post('/admin/backups', requireAuth, verifyActiveAdmin, (req: AuthenticatedRequest, res) => {
    const createdBy = req.user?.fullName || 'Master Moorthi';
    const snapshot = createBackupSnapshot(createdBy);
    res.status(201).json({ backup: snapshot });
  });

  api.get('/admin/backups/:filename/download', requireAuth, verifyActiveAdmin, (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9._-]+\.json$/.test(filename)) {
      res.status(400).json({ error: 'Invalid backup filename.' });
      return;
    }
    const resolvedPath = path.resolve(BACKUPS_DIR, filename);
    if (!resolvedPath.startsWith(BACKUPS_DIR + path.sep)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    if (!fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Backup file not found.' });
      return;
    }
    res.download(resolvedPath, filename);
  });

  api.post('/admin/backups/restore', requireAuth, verifyActiveAdmin, (req: AuthenticatedRequest, res) => {
    const backup = req.body;
    if (!backup || typeof backup !== 'object' || !backup.data || !Array.isArray(backup.data.students)) {
      res.status(400).json({ error: 'Invalid backup JSON payload.' });
      return;
    }

    // Create a safety snapshot before restoring
    createBackupSnapshot(`Pre-Restore (${req.user?.fullName || 'Admin'})`);

    const { academy_settings, students, attendance, fee_monthly_overrides, fee_payments } = backup.data;

    db.exec('BEGIN');
    try {
      db.exec('DELETE FROM fee_payments;');
      db.exec('DELETE FROM fee_monthly_overrides;');
      db.exec('DELETE FROM attendance;');
      db.exec('DELETE FROM students;');

      if (Array.isArray(academy_settings) && academy_settings.length > 0) {
        const s = academy_settings[0];
        db.prepare(
          `UPDATE academy_settings
           SET academy_name = ?, master_name = ?, contact_number = ?, default_monthly_fee = ?, updated_at = datetime('now')
           WHERE id = 1`
        ).run(
          String(s.academy_name || 'Kadalarasan Silambam Sports & Martial Arts Academy'),
          String(s.master_name || 'Moorthi'),
          String(s.contact_number || '9840161381'),
          Number(s.default_monthly_fee || 1000)
        );
      }

      const insStudent = db.prepare(`
        INSERT INTO students (student_id, name, mobile, parent_contact, joining_date, address, batch, monthly_fee, status, password_hash, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const st of students) {
        if (!st || typeof st !== 'object' || typeof st.student_id !== 'string' || !st.student_id.trim()) {
          throw new Error('Backup contains an invalid student record.');
        }
        const parsedFee =
          st.monthly_fee !== null && st.monthly_fee !== undefined && Number.isFinite(Number(st.monthly_fee))
            ? Math.max(0, Math.round(Number(st.monthly_fee)))
            : null;
        insStudent.run(
          String(st.student_id).trim(),
          String(st.name || 'Student').trim(),
          String(st.mobile || ''),
          String(st.parent_contact || ''),
          isValidYMD(st.joining_date) ? st.joining_date : currentYMD(),
          String(st.address || ''),
          ['Morning', 'Evening', 'Weekend'].includes(String(st.batch)) ? String(st.batch) : 'Evening',
          parsedFee,
          st.status === 'inactive' ? 'inactive' : 'active',
          String(st.password_hash || hashPassword('silambam123')),
          String(st.created_at || new Date().toISOString()),
          String(st.updated_at || new Date().toISOString())
        );
      }

      if (Array.isArray(attendance)) {
        const insAtt = db.prepare(`
          INSERT OR IGNORE INTO attendance (student_id, date, status, remarks, marked_by, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const a of attendance) {
          insAtt.run(
            String(a.student_id),
            String(a.date),
            ['Present', 'Absent', 'Leave'].includes(a.status) ? a.status : 'Present',
            String(a.remarks || ''),
            String(a.marked_by || 'Master Moorthi'),
            String(a.updated_at || new Date().toISOString())
          );
        }
      }

      if (Array.isArray(fee_monthly_overrides)) {
        const insOvr = db.prepare(`
          INSERT OR IGNORE INTO fee_monthly_overrides (student_id, billing_month, expected_amount, updated_at)
          VALUES (?, ?, ?, ?)
        `);
        for (const o of fee_monthly_overrides) {
          insOvr.run(String(o.student_id), String(o.billing_month), Number(o.expected_amount || 0), String(o.updated_at || new Date().toISOString()));
        }
      }

      if (Array.isArray(fee_payments)) {
        const insPay = db.prepare(`
          INSERT INTO fee_payments (receipt_no, student_id, billing_month, amount_paid, payment_date, payment_method, notes, recorded_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const p of fee_payments) {
          insPay.run(
            String(p.receipt_no),
            String(p.student_id),
            String(p.billing_month),
            Number(p.amount_paid),
            String(p.payment_date),
            ['Cash', 'UPI', 'Bank Transfer', 'Card'].includes(p.payment_method) ? p.payment_method : 'Cash',
            String(p.notes || ''),
            String(p.recorded_by || 'Master Moorthi'),
            String(p.created_at || new Date().toISOString())
          );
        }
      }

      db.exec('COMMIT');
      res.json({ message: 'Database restored successfully.', restoredStudents: students.length });
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(400).json({ error: err instanceof Error ? err.message : 'Restore failed.' });
    }
  });

  api.post('/admin/change-password', requireAuth, verifyActiveAdmin, (req: AuthenticatedRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      res.status(400).json({ error: 'Current password and new password (min 6 characters) are required.' });
      return;
    }
    const username = req.user?.username;
    if (!username) {
      res.status(401).json({ error: 'Invalid session.' });
      return;
    }
    if (isEnvManagedAdmin(username)) {
      res.status(400).json({ error: 'Password for environment-configured administrator must be updated in environment secrets.' });
      return;
    }
    const admin = db
      .prepare('SELECT id, password_hash FROM admins WHERE username = ?')
      .get(username) as { id: number; password_hash: string } | undefined;
    if (!admin) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }
    if (!verifyPassword(currentPassword, admin.password_hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword.trim()), admin.id);
    res.json({ message: 'Administrator password updated successfully.' });
  });

  // ADMINISTRATOR ACCOUNTS MANAGEMENT
  api.get('/admin/admins', requireAuth, verifyActiveAdmin, (_req, res) => {
    const admins = (
      db.prepare('SELECT id, username, full_name, created_at FROM admins ORDER BY id ASC').all() as Array<{
        id: number;
        username: string;
        full_name: string;
        created_at: string;
      }>
    ).map((a) => ({
      ...a,
      envManaged: isEnvManagedAdmin(a.username),
    }));
    res.json({ admins });
  });

  api.post('/admin/admins', requireAuth, verifyActiveAdmin, (req, res) => {
    const { username, full_name, password } = req.body ?? {};
    if (typeof full_name !== 'string' || full_name.trim().length < 2) {
      res.status(400).json({ error: 'Administrator full name is required (min 2 characters).' });
      return;
    }
    if (typeof username !== 'string' || !/^[a-zA-Z0-9_.-]{3,32}$/.test(username.trim())) {
      res.status(400).json({
        error: 'Username must be 3-32 characters (letters, numbers, dot, underscore, or hyphen).',
      });
      return;
    }
    if (typeof password !== 'string' || password.trim().length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const existing = db
      .prepare('SELECT id FROM admins WHERE username = ?')
      .get(cleanUsername) as { id: number } | undefined;
    if (existing) {
      res.status(409).json({ error: `Administrator username "${cleanUsername}" already exists.` });
      return;
    }

    const result = db
      .prepare('INSERT INTO admins (username, full_name, password_hash) VALUES (?, ?, ?)')
      .run(cleanUsername, full_name.trim(), hashPassword(password.trim()));

    const created = db
      .prepare('SELECT id, username, full_name, created_at FROM admins WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as {
      id: number;
      username: string;
      full_name: string;
      created_at: string;
    };

    res.status(201).json({ admin: { ...created, envManaged: isEnvManagedAdmin(created.username) } });
  });

  api.post('/admin/admins/:id/reset-password', requireAuth, verifyActiveAdmin, (req, res) => {
    const targetId = Number(req.params.id);
    const { newPassword } = req.body ?? {};
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Invalid administrator ID.' });
      return;
    }
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const target = db
      .prepare('SELECT id, username FROM admins WHERE id = ?')
      .get(targetId) as { id: number; username: string } | undefined;
    if (!target) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }
    if (isEnvManagedAdmin(target.username)) {
      res.status(400).json({
        error: 'This administrator password is managed via environment secrets.',
      });
      return;
    }
    db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(
      hashPassword(newPassword.trim()),
      targetId
    );
    res.json({ message: 'Administrator password reset successfully.' });
  });

  api.delete('/admin/admins/:id', requireAuth, verifyActiveAdmin, (req: AuthenticatedRequest, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Invalid administrator ID.' });
      return;
    }

    const target = db
      .prepare('SELECT id, username FROM admins WHERE id = ?')
      .get(targetId) as { id: number; username: string } | undefined;

    if (!target) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }
    if (target.username.toLowerCase() === req.user?.username.toLowerCase()) {
      res.status(400).json({ error: 'You cannot delete your own currently signed-in account.' });
      return;
    }

    const countRow = db.prepare('SELECT COUNT(*) as cnt FROM admins').get() as { cnt: number };
    if (countRow.cnt <= 1) {
      res.status(400).json({ error: 'At least one administrator account must remain active.' });
      return;
    }

    db.prepare('DELETE FROM admins WHERE id = ?').run(targetId);
    res.json({ message: `Administrator "${target.username}" removed.` });
  });

  // ==========================================
  // STUDENT SELF-SERVICE ROUTES (STRICT ISOLATION)
  // ==========================================
  api.get('/student/dashboard', requireAuth, verifyActiveStudent, (req: AuthenticatedRequest, res) => {
    const studentId = req.user!.studentId!;
    const month = isValidYM(req.query.month) ? req.query.month : currentYM();

    const profile = db
      .prepare(
        `SELECT student_id, name, mobile, parent_contact, joining_date, address, batch, monthly_fee, status, created_at
         FROM students WHERE student_id = ?`
      )
      .get(studentId) as StudentRow | undefined;

    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    const monthAttendance = db
      .prepare(
        `SELECT date, status, remarks
         FROM attendance
         WHERE student_id = ? AND substr(date, 1, 7) = ?
         ORDER BY date DESC`
      )
      .all(studentId, month) as Array<{ date: string; status: string; remarks: string }>;

    const presentDays = monthAttendance.filter((a) => a.status === 'Present').length;
    const absentDays = monthAttendance.filter((a) => a.status === 'Absent').length;
    const leaveDays = monthAttendance.filter((a) => a.status === 'Leave').length;
    const totalMarked = monthAttendance.length;
    const attendancePercentage =
      totalMarked > 0 ? Math.round((presentDays / totalMarked) * 1000) / 10 : 0;

    // Fee summary for selected month & cumulative pending balance
    const startYM = profile.joining_date.slice(0, 7);
    const months = listMonthsBetween(startYM, currentYM());
    let totalPendingAllMonths = 0;
    let currentMonthFee = {
      expected_fee: 0,
      amount_paid: 0,
      pending_balance: 0,
      fee_status: 'Paid' as 'Paid' | 'Unpaid',
    };

    for (const m of months) {
      const mRows = getMonthlyFeeSummary(m, true);
      const found = mRows.find((r) => r.student_id === studentId);
      if (found) {
        totalPendingAllMonths += found.pending_balance;
      }
    }

    if (month >= startYM) {
      const selectedRows = getMonthlyFeeSummary(month, true);
      const foundSelected = selectedRows.find((r) => r.student_id === studentId);
      if (foundSelected) {
        currentMonthFee = {
          expected_fee: foundSelected.expected_fee,
          amount_paid: foundSelected.amount_paid,
          pending_balance: foundSelected.pending_balance,
          fee_status: foundSelected.fee_status,
        };
      }
    }

    res.json({
      profile,
      selectedMonth: month,
      attendanceSummary: {
        presentDays,
        absentDays,
        leaveDays,
        totalMarked,
        attendancePercentage,
        recentRecords: monthAttendance.slice(0, 10),
      },
      feeSummary: {
        ...currentMonthFee,
        totalPendingAllMonths,
      },
      academy: getAcademySettings(),
    });
  });

  api.get('/student/attendance', requireAuth, verifyActiveStudent, (req: AuthenticatedRequest, res) => {
    const studentId = req.user!.studentId!;
    const month = isValidYM(req.query.month) ? req.query.month : currentYM();

    const records = db
      .prepare(
        `SELECT date, status, remarks, marked_by, updated_at
         FROM attendance
         WHERE student_id = ? AND substr(date, 1, 7) = ?
         ORDER BY date DESC`
      )
      .all(studentId, month) as Array<{
        date: string;
        status: string;
        remarks: string;
        marked_by: string;
        updated_at: string;
      }>;

    const presentDays = records.filter((r) => r.status === 'Present').length;
    const absentDays = records.filter((r) => r.status === 'Absent').length;
    const leaveDays = records.filter((r) => r.status === 'Leave').length;
    const totalDays = records.length;
    const attendancePercentage =
      totalDays > 0 ? Math.round((presentDays / totalDays) * 1000) / 10 : 0;

    res.json({
      month,
      summary: {
        presentDays,
        absentDays,
        leaveDays,
        totalDays,
        attendancePercentage,
      },
      records,
    });
  });

  api.get('/student/fees', requireAuth, verifyActiveStudent, (req: AuthenticatedRequest, res) => {
    const studentId = req.user!.studentId!;
    const student = db
      .prepare('SELECT student_id, joining_date FROM students WHERE student_id = ?')
      .get(studentId) as { student_id: string; joining_date: string } | undefined;

    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const startYM = student.joining_date.slice(0, 7);
    const months = listMonthsBetween(startYM, currentYM()).reverse();

    const monthlyLedger = months.map((m) => {
      const mRows = getMonthlyFeeSummary(m, true);
      const found = mRows.find((r) => r.student_id === studentId);
      return (
        found || {
          student_id: studentId,
          billing_month: m,
          expected_fee: 0,
          amount_paid: 0,
          pending_balance: 0,
          fee_status: 'Paid',
        }
      );
    });

    const payments = db
      .prepare(
        `SELECT id, receipt_no, student_id, billing_month, amount_paid, payment_date, payment_method, notes, recorded_by
         FROM fee_payments
         WHERE student_id = ?
         ORDER BY payment_date DESC, id DESC`
      )
      .all(studentId);

    const totalPending = monthlyLedger.reduce((sum, item) => sum + item.pending_balance, 0);
    const totalPaid = monthlyLedger.reduce((sum, item) => sum + item.amount_paid, 0);

    res.json({
      summary: {
        totalPaid,
        totalPending,
      },
      monthlyLedger,
      payments,
    });
  });

  api.get('/student/receipt/:receiptNo', requireAuth, verifyActiveStudent, (req: AuthenticatedRequest, res) => {
    const receipt = buildReceiptPayload(req.params.receiptNo);
    if (!receipt) {
      res.status(404).json({ error: 'Receipt not found.' });
      return;
    }
    if (receipt.student_id !== req.user!.studentId) {
      res.status(403).json({ error: 'You are only permitted to view your own payment receipts.' });
      return;
    }
    res.json({ receipt });
  });

  api.post('/student/change-password', requireAuth, verifyActiveStudent, (req: AuthenticatedRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      res.status(400).json({ error: 'Current password and new password (min 6 characters) are required.' });
      return;
    }
    const student = db
      .prepare('SELECT id, password_hash FROM students WHERE student_id = ?')
      .get(req.user!.studentId!) as { id: number; password_hash: string } | undefined;

    if (!student || !verifyPassword(currentPassword, student.password_hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    db.prepare(`UPDATE students SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      hashPassword(newPassword.trim()),
      student.id
    );
    res.json({ message: 'Your portal password has been updated.' });
  });

  app.use('/api', api);
}

function buildReceiptPayload(receiptNo: string) {
  const payment = db
    .prepare(
      `SELECT p.id, p.receipt_no, p.student_id, p.billing_month, p.amount_paid,
              p.payment_date, p.payment_method, p.notes, p.recorded_by, p.created_at,
              s.name as student_name, s.mobile, s.parent_contact, s.batch, s.address
       FROM fee_payments p
       JOIN students s ON s.student_id = p.student_id
       WHERE p.receipt_no = ?`
    )
    .get(receiptNo) as
    | {
        id: number;
        receipt_no: string;
        student_id: string;
        billing_month: string;
        amount_paid: number;
        payment_date: string;
        payment_method: string;
        notes: string;
        recorded_by: string;
        created_at: string;
        student_name: string;
        mobile: string;
        parent_contact: string;
        batch: string;
        address: string;
      }
    | undefined;

  if (!payment) return null;

  const monthSummary = getMonthlyFeeSummary(payment.billing_month, true).find(
    (r) => r.student_id === payment.student_id
  );
  const settings = getAcademySettings();

  return {
    ...payment,
    month_expected_fee: monthSummary?.expected_fee ?? settings.default_monthly_fee,
    month_total_paid: monthSummary?.amount_paid ?? payment.amount_paid,
    month_pending_balance: monthSummary?.pending_balance ?? 0,
    month_fee_status: monthSummary?.fee_status ?? 'Paid',
    academy: {
      academy_name: settings.academy_name,
      master_name: settings.master_name,
      contact_number: settings.contact_number,
    },
  };
}
