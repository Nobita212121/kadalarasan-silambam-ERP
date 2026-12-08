import { useState } from 'react';
import { LoginPortal } from './components/LoginPortal';
import { AdminShell } from './components/admin/AdminShell';
import { StudentPortal } from './components/student/StudentPortal';
import { setAuthToken } from './lib/api';
import type { AuthUser } from './types';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
  };

  if (!user) {
    return <LoginPortal onLoginSuccess={setUser} />;
  }

  if (user.role === 'admin') {
    return <AdminShell user={user} onLogout={handleLogout} />;
  }

  return <StudentPortal user={user} onLogout={handleLogout} />;
}
