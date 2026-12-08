import {
  Database,
  Download,
  KeyRound,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { apiRequest, downloadProtectedFile, formatDateReadable } from '../../lib/api';
import type { AdminAccount, AuthUser, BackupEntry } from '../../types';

interface SettingsBackupsProps {
  user: AuthUser;
}

export function SettingsBackups({ user }: SettingsBackupsProps) {
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Add new admin modal
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

  // Reset another admin password modal
  const [resetAdminTarget, setResetAdminTarget] = useState<AdminAccount | null>(null);
  const [resetAdminPassword, setResetAdminPassword] = useState('');

  // Own admin password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [updatingPw, setUpdatingPw] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [backupRes, adminRes] = await Promise.all([
        apiRequest<{ backups: BackupEntry[] }>('/admin/backups'),
        apiRequest<{ admins: AdminAccount[] }>('/admin/admins'),
      ]);
      setBackups(backupRes.backups);
      setAdmins(adminRes.admins);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setAddingAdmin(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ admin: AdminAccount }>('/admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          full_name: newAdminName,
          username: newAdminUsername,
          password: newAdminPassword,
        }),
      });
      setFeedback(`Added administrator "${res.admin.full_name}" (@${res.admin.username}).`);
      setShowAddAdmin(false);
      setNewAdminName('');
      setNewAdminUsername('');
      setNewAdminPassword('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create administrator.');
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleResetOtherAdminPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetAdminTarget) return;
    setError(null);
    setFeedback(null);
    try {
      await apiRequest(`/admin/admins/${resetAdminTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword: resetAdminPassword }),
      });
      setFeedback(`Password updated for administrator @${resetAdminTarget.username}.`);
      setResetAdminTarget(null);
      setResetAdminPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset administrator password.');
    }
  };

  const handleDeleteAdmin = async (admin: AdminAccount) => {
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/admin/admins/${admin.id}`, {
        method: 'DELETE',
      });
      setFeedback(res.message);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove administrator.');
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ backup: BackupEntry }>('/admin/backups', {
        method: 'POST',
      });
      setFeedback(`Backup snapshot created: ${res.backup.filename}`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create backup.');
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleDownloadBackup = async (filename: string) => {
    setError(null);
    try {
      await downloadProtectedFile(`/admin/backups/${encodeURIComponent(filename)}/download`, filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download backup.');
    }
  };

  const handleRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    setError(null);
    setFeedback(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await apiRequest<{ message: string; restoredStudents: number }>(
        '/admin/backups/restore',
        {
          method: 'POST',
          body: JSON.stringify(parsed),
        }
      );
      setFeedback(`${res.message} (${res.restoredStudents} student records restored).`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore from backup file.');
    } finally {
      setRestoring(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleChangeAdminPassword = async (e: FormEvent) => {
    e.preventDefault();
    setUpdatingPw(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>('/admin/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setFeedback(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setUpdatingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Administrator Accounts Management */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-navy-900 flex items-center gap-2">
              <Shield className="w-4 h-4" />
              Administrator Accounts
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage primary and secondary academy administrators with full ERP access
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddAdmin(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-navy-900 hover:bg-navy-800 text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Administrator
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">Full Name</th>
                <th className="py-3 px-4">Username</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4">Role Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Loading administrator accounts...
                  </td>
                </tr>
              ) : (
                admins.map((adm) => {
                  const isSelf = adm.username.toLowerCase() === user.username.toLowerCase();
                  return (
                    <tr key={adm.id} className="hover:bg-slate-50/75">
                      <td className="py-3 px-4 font-semibold text-slate-900">{adm.full_name}</td>
                      <td className="py-3 px-4 font-mono text-xs text-navy-900">{adm.username}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                        {formatDateReadable(adm.created_at.slice(0, 10))}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-600">
                        <span className="text-emerald-700 font-semibold">Full Access</span>
                        {isSelf ? ' · Active Session' : ''}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setResetAdminTarget(adm);
                              setResetAdminPassword('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-navy-900 hover:bg-slate-100 rounded-md"
                            title="Reset password"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset Password
                          </button>
                          {!isSelf && admins.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAdmin(adm)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md"
                              title="Remove administrator"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Database Backups */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-navy-900 flex items-center gap-2">
                <Database className="w-4 h-4" />
                Database Backups &amp; Recovery
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Export encrypted-password-safe snapshots or restore from a saved JSON backup
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreFile}
                className="hidden"
                id="restore-backup-input"
              />
              <label
                htmlFor="restore-backup-input"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                {restoring ? 'Restoring...' : 'Restore JSON'}
              </label>
              <button
                type="button"
                onClick={handleCreateBackup}
                disabled={creatingBackup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${creatingBackup ? 'animate-spin' : ''}`} />
                {creatingBackup ? 'Creating...' : 'Create Backup Now'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Snapshot Filename</th>
                  <th className="py-3 px-4 text-right">Records</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4 text-right">Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      Loading backup history...
                    </td>
                  </tr>
                ) : backups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      No backup snapshots created yet. Click &ldquo;Create Backup Now&rdquo; to generate one.
                    </td>
                  </tr>
                ) : (
                  backups.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/75">
                      <td className="py-3 px-4 font-mono text-xs text-slate-800">{b.filename}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {b.record_count}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                        {formatDateReadable(b.created_at.slice(0, 10))} · {b.created_by}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDownloadBackup(b.filename)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-100 rounded-md"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Admin Security & Academy Info */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-navy-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4" />
              Change Your Password ({user.username})
            </h3>
            <form onSubmit={handleChangeAdminPassword} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password (minimum 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
              <button
                type="submit"
                disabled={updatingPw}
                className="w-full py-2.5 px-4 text-sm font-semibold bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                {updatingPw ? 'Updating Password...' : 'Save New Admin Password'}
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-xs text-slate-600">
            <h3 className="text-sm font-semibold text-navy-900">
              Academy Profile &amp; Account Creation Guide
            </h3>
            <div className="space-y-1.5">
              <div>
                <span className="font-semibold text-slate-800">Academy:</span> Kadalarasan Silambam Sports &amp; Martial Arts Academy
              </div>
              <div>
                <span className="font-semibold text-slate-800">Head Coach:</span> Master Moorthi (~30 Years Exp · 3x International Champion)
              </div>
              <div>
                <span className="font-semibold text-slate-800">Contact:</span> 9840161381
              </div>
            </div>
            <div className="pt-2 border-t border-slate-100 space-y-1">
              <p className="font-semibold text-slate-800">Creating Student Accounts:</p>
              <p>
                Go to the Students tab and click &ldquo;Register New Student&rdquo;. The ERP automatically assigns the next unique Student ID (e.g. KSS-2026-011) and hashes their initial portal password securely using scrypt.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Add Administrator Modal */}
      {showAddAdmin && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 bg-navy-900 text-white">
              <div>
                <h3 className="text-base font-semibold">Add Administrator Account</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Create a new admin login for academy management
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddAdmin(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAdmin} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="e.g. Coach Karthik"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  required
                  pattern="[a-zA-Z0-9_.-]{3,32}"
                  value={newAdminUsername}
                  onChange={(e) => setNewAdminUsername(e.target.value)}
                  placeholder="e.g. admin2"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password (minimum 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Enter strong password"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddAdmin(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingAdmin}
                  className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg"
                >
                  {addingAdmin ? 'Creating...' : 'Create Administrator'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Other Admin Password Modal */}
      {resetAdminTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-sm overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 bg-navy-900 text-white">
              <div>
                <h3 className="text-base font-semibold">Reset Admin Password</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {resetAdminTarget.full_name} (@{resetAdminTarget.username})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetAdminTarget(null)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleResetOtherAdminPassword} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password (minimum 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetAdminPassword}
                  onChange={(e) => setResetAdminPassword(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-navy-900"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setResetAdminTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg"
                >
                  Save Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
