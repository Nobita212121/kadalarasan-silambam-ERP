import {
  CalendarCheck,
  Database,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Phone,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { AuthUser } from '../../types';
import { AcademyLogo } from '../AcademyLogo';
import { AdminDashboard } from './AdminDashboard';
import { AttendanceManager } from './AttendanceManager';
import { FeeManager } from './FeeManager';
import { SettingsBackups } from './SettingsBackups';
import { StudentsManager } from './StudentsManager';

interface AdminShellProps {
  user: AuthUser;
  onLogout: () => void;
}

type AdminTab = 'dashboard' | 'students' | 'attendance' | 'fees' | 'settings';

export function AdminShell({ user, onLogout }: AdminShellProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'fees', label: 'Fee Management', icon: IndianRupee },
    { id: 'settings', label: 'Backups & Settings', icon: Database },
  ];

  const currentTitle = navItems.find((n) => n.id === activeTab)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 bg-navy-900 text-white flex-col justify-between shrink-0 no-print">
        <div className="p-5 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-white/15">
            <AcademyLogo size="md" className="border-white/20" />
            <div className="min-w-0">
              <div className="text-sm font-bold leading-tight text-white truncate">
                Kadalarasan Silambam
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">Admin ERP Console</div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-navy-900 font-semibold'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-white/15 space-y-4">
          <div className="text-xs text-slate-300 space-y-1">
            <div className="font-semibold text-white">Master Moorthi</div>
            <div>3x International Champion</div>
            <div className="flex items-center gap-1.5 tabular-nums">
              <Phone className="w-3.5 h-3.5 text-amber-300" />
              9840161381
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-full bg-navy-900 text-white flex flex-col justify-between p-5 z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/15">
                <div className="flex items-center gap-3">
                  <AcademyLogo size="sm" />
                  <span className="text-sm font-bold">Kadalarasan ERP</span>
                </div>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-medium ${
                        activeTab === item.id
                          ? 'bg-white text-navy-900 font-semibold'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-white/10 text-xs font-semibold text-white"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 text-slate-600 hover:text-navy-900 rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 hidden sm:block truncate">
                Kadalarasan Silambam Sports &amp; Martial Arts Academy
              </div>
              <h1 className="text-base sm:text-lg font-bold text-navy-900 truncate">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0 text-right">
            <div>
              <div className="text-xs font-semibold text-slate-900">{user.fullName}</div>
              <div className="text-[11px] text-slate-500">Full Access Administrator</div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <AdminDashboard onNavigate={(tab) => setActiveTab(tab)} />
          )}
          {activeTab === 'students' && <StudentsManager />}
          {activeTab === 'attendance' && <AttendanceManager />}
          {activeTab === 'fees' && <FeeManager />}
          {activeTab === 'settings' && <SettingsBackups user={user} />}
        </main>
      </div>
    </div>
  );
}
