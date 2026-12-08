import { Edit3, KeyRound, Plus, Search, Trash2, UserCheck, UserX, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatDateReadable, formatINR, getTodayYMD } from '../../lib/api';
import type { StudentRecord } from '../../types';

export function StudentsManager() {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [nextStudentId, setNextStudentId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [batchFilter, setBatchFilter] = useState('all');

  const [defaultMonthlyFee, setDefaultMonthlyFee] = useState(1000);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [parentContact, setParentContact] = useState('');
  const [joiningDate, setJoiningDate] = useState(getTodayYMD());
  const [address, setAddress] = useState('');
  const [batch, setBatch] = useState<'Morning' | 'Evening' | 'Weekend'>('Evening');
  const [monthlyFee, setMonthlyFee] = useState('1000');
  const [password, setPassword] = useState('silambam123');
  const [submitting, setSubmitting] = useState(false);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<StudentRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<StudentRecord | null>(null);

  useEffect(() => {
    apiRequest<{ defaultMonthlyFee: number }>('/public/academy')
      .then((res) => {
        if (typeof res.defaultMonthlyFee === 'number') {
          setDefaultMonthlyFee(res.defaultMonthlyFee);
        }
      })
      .catch(() => {});
  }, []);

  const loadStudents = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (batchFilter !== 'all') params.set('batch', batchFilter);

      const res = await apiRequest<{ students: StudentRecord[]; nextStudentId: string }>(
        `/admin/students?${params.toString()}`
      );
      setStudents(res.students);
      setNextStudentId(res.nextStudentId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStudents();
    }, 150);
    return () => clearTimeout(timer);
  }, [search, statusFilter, batchFilter]);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingStudent(null);
    setName('');
    setMobile('');
    setParentContact('');
    setJoiningDate(getTodayYMD());
    setAddress('');
    setBatch('Evening');
    setMonthlyFee(String(defaultMonthlyFee));
    setPassword('silambam123');
    setModalError(null);
  };

  const openEditModal = (st: StudentRecord) => {
    setModalMode('edit');
    setEditingStudent(st);
    setName(st.name);
    setMobile(st.mobile);
    setParentContact(st.parent_contact);
    setJoiningDate(st.joining_date);
    setAddress(st.address);
    setBatch(st.batch);
    setMonthlyFee(String(st.monthly_fee ?? defaultMonthlyFee));
    setModalError(null);
  };

  const handleSaveStudent = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    setError(null);
    setFeedback(null);

    try {
      if (modalMode === 'create') {
        const res = await apiRequest<{ student: StudentRecord }>('/admin/students', {
          method: 'POST',
          body: JSON.stringify({
            name,
            mobile: mobile.trim(),
            parent_contact: parentContact.trim(),
            joining_date: joiningDate,
            address,
            batch,
            monthly_fee: Number(monthlyFee),
            password,
          }),
        });
        setFeedback(
          `Registered ${res.student.name} with Student ID ${res.student.student_id}.`
        );
      } else if (modalMode === 'edit' && editingStudent) {
        await apiRequest(`/admin/students/${encodeURIComponent(editingStudent.student_id)}`, {
          method: 'PUT',
          body: JSON.stringify({
            name,
            mobile: mobile.trim(),
            parent_contact: parentContact.trim(),
            joining_date: joiningDate,
            address,
            batch,
            monthly_fee: Number(monthlyFee),
            status: editingStudent.status,
          }),
        });
        setFeedback(`Updated profile for ${name} (${editingStudent.student_id}).`);
      }
      setModalMode(null);
      await loadStudents();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save student record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (st: StudentRecord) => {
    const nextStatus = st.status === 'active' ? 'inactive' : 'active';
    setError(null);
    setFeedback(null);
    try {
      await apiRequest(`/admin/students/${encodeURIComponent(st.student_id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setFeedback(`${st.name} (${st.student_id}) marked as ${nextStatus}.`);
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update student status.');
    }
  };

  const handleDeleteStudent = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    setModalError(null);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(
        `/admin/students/${encodeURIComponent(deleteTarget.student_id)}`,
        { method: 'DELETE' }
      );
      setFeedback(res.message);
      setDeleteTarget(null);
      await loadStudents();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to delete student.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSubmitting(true);
    setModalError(null);
    try {
      await apiRequest(
        `/admin/students/${encodeURIComponent(resetTarget.student_id)}/reset-password`,
        {
          method: 'POST',
          body: JSON.stringify({ newPassword }),
        }
      );
      setFeedback(`Portal password updated for ${resetTarget.name} (${resetTarget.student_id}).`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Student Name, ID, or Mobile..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-900"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            {(['all', 'active', 'inactive'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap ${
                  statusFilter === s
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            aria-label="Filter by training batch"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-navy-900"
          >
            <option value="all">All Batches</option>
            <option value="Morning">Morning Batch</option>
            <option value="Evening">Evening Batch</option>
            <option value="Weekend">Weekend Batch</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
        >
          <Plus className="w-4 h-4" />
          Register New Student
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-emerald-700 font-semibold text-xs">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Students Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">Student ID</th>
                <th className="py-3 px-4">Name &amp; Address</th>
                <th className="py-3 px-4">Contacts</th>
                <th className="py-3 px-4">Batch &amp; Joined</th>
                <th className="py-3 px-4 text-right">Monthly Fee</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Loading student records...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No students match the current filter. Click &ldquo;Register New Student&rdquo; to add one.
                  </td>
                </tr>
              ) : (
                students.map((st) => (
                  <tr key={st.student_id} className="hover:bg-slate-50/75">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-navy-900 tabular-nums whitespace-nowrap">
                      {st.student_id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{st.name}</div>
                      <div className="text-xs text-slate-500 max-w-xs truncate">{st.address}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                      <div>Student: {st.mobile}</div>
                      <div className="text-slate-500">Parent: {st.parent_contact}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{st.batch}</div>
                      <div className="text-slate-500 tabular-nums">
                        Joined {formatDateReadable(st.joining_date)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(st.monthly_fee ?? defaultMonthlyFee)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          st.status === 'active' ? 'text-emerald-700' : 'text-slate-500'
                        }
                      >
                        {st.status === 'active' ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(st)}
                          className="p-2 text-slate-600 hover:text-navy-900 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Edit student details"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(st);
                            setNewPassword('');
                            setModalError(null);
                          }}
                          className="p-2 text-slate-600 hover:text-navy-900 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Reset student password"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(st)}
                          className={`p-2 rounded-lg transition-colors ${
                            st.status === 'active'
                              ? 'text-slate-600 hover:text-red-700 hover:bg-red-50'
                              : 'text-emerald-700 hover:bg-emerald-50'
                          }`}
                          title={st.status === 'active' ? 'Deactivate student' : 'Reactivate student'}
                        >
                          {st.status === 'active' ? (
                            <UserX className="w-4 h-4" />
                          ) : (
                            <UserCheck className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(st);
                            setModalError(null);
                          }}
                          className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete student permanently"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-lg overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 bg-navy-900 text-white">
              <div>
                <h3 className="text-base font-semibold">
                  {modalMode === 'create' ? 'Register New Student' : 'Edit Student Record'}
                </h3>
                <p className="text-xs text-slate-300 font-mono tabular-nums mt-0.5">
                  {modalMode === 'create'
                    ? `Auto-Assigned ID: ${nextStudentId}`
                    : `Student ID: ${editingStudent?.student_id}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="p-6 space-y-4">
              {modalError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {modalError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aravindhan Murugan"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    pattern="\d{10,15}"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Parent Contact Number
                  </label>
                  <input
                    type="tel"
                    required
                    pattern="\d{10,15}"
                    value={parentContact}
                    onChange={(e) => setParentContact(e.target.value)}
                    placeholder="10-digit parent mobile"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    required
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Training Batch
                  </label>
                  <select
                    value={batch}
                    onChange={(e) => setBatch(e.target.value as 'Morning' | 'Evening' | 'Weekend')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-900"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Evening">Evening</option>
                    <option value="Weekend">Weekend</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monthly Training Fee (INR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                  />
                </div>

                {modalMode === 'create' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Initial Portal Password
                    </label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                    />
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Residential Address
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Full residential address"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting ? 'Saving...' : modalMode === 'create' ? 'Register Student' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 bg-navy-900 text-white">
              <div>
                <h3 className="text-base font-semibold">Reset Student Portal Password</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {resetTarget.name} · {resetTarget.student_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="p-6 space-y-4">
              {modalError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {modalError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  New Password (minimum 6 characters)
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new portal password"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg"
                >
                  {submitting ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 bg-red-700 text-white">
              <div>
                <h3 className="text-base font-semibold">Delete Student Permanently</h3>
                <p className="text-xs text-red-100 font-mono mt-0.5">
                  {deleteTarget.name} · {deleteTarget.student_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1.5 text-red-100 hover:text-white rounded-lg"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {modalError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {modalError}
                </div>
              )}
              <p className="text-sm text-slate-700">
                Deleting <strong>{deleteTarget.name}</strong> will permanently remove their profile, attendance history, and fee payment records. Consider deactivating the student instead if you want to keep historical records.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDeleteStudent}
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg"
                >
                  {submitting ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
