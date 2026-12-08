import { useEffect, useState } from 'react';
import { LoginPortal } from './components/LoginPortal';
import { AdminShell } from './components/admin/AdminShell';
import { StudentPortal } from './components/student/StudentPortal';
import { setAuthToken, setUnauthorizedHandler } from './lib/api';
import type { AuthUser } from './types';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      setAuthToken(null);
      setUser(null);
      setSessionNotice(msg || 'Your session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const handleLoginSuccess = (loggedInUser: AuthUser) => {
    setSessionNotice(null);
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setSessionNotice(null);
  };

  if (!user) {
    return <LoginPortal onLoginSuccess={handleLoginSuccess} initialNotice={sessionNotice} />;
  }

  if (user.role === 'admin') {
    return <AdminShell user={user} onLogout={handleLogout} />;
  }

  return <StudentPortal user={user} onLogout={handleLogout} />;
}
