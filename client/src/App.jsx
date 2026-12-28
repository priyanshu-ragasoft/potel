import React, { useEffect, useState } from 'react';
import { FolderKanban, Shield, LogOut, UserCircle, Menu, X } from 'lucide-react';
import { authAPI } from './api';
import Login from './components/Login';
import AdminPanel from './components/AdminPanel';
import ProjectList from './components/ProjectList';
import ProjectDetail from './components/ProjectDetail';
import ProfilePage from './components/ProfilePage';

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [path, setPath] = useState(() => window.location.pathname || '/');
  const [toast, setToast] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = (nextPath, replace = false) => {
    setMenuOpen(false);
    if (window.location.pathname !== nextPath) {
      if (replace) {
        window.history.replaceState({}, '', nextPath);
      } else {
        window.history.pushState({}, '', nextPath);
      }
    }
    setPath(nextPath);
  };

  const notify = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname || '/');
    const onUnauthorized = () => {
      setUser(null);
      navigate('/login', true);
      notify('Session expired. Please sign in again.', 'error');
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('up_unauthorized', onUnauthorized);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('up_unauthorized', onUnauthorized);
    };
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('up_token');
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    authAPI
      .me()
      .then(({ data }) => {
        setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem('up_token');
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  // Route protection & canonical redirects
  useEffect(() => {
    if (checkingAuth) return;

    if (!user) {
      if (path !== '/login' && path !== '/admin/login') {
        if (path.startsWith('/admin')) {
          navigate('/admin/login', true);
        } else {
          navigate('/login', true);
        }
      }
      return;
    }

    // Logged-in redirects
    if (path === '/' || path === '/login' || path === '/admin/login') {
      navigate(user.role === 'admin' ? '/admin' : '/projects', true);
      return;
    }

    if (path.startsWith('/admin') && user.role !== 'admin') {
      notify('Access denied. Admin privileges required.', 'error');
      navigate('/projects', true);
    }
  }, [user, path, checkingAuth]);

  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser);
    navigate(loggedInUser.role === 'admin' ? '/admin' : '/projects', true);
  };

  const handleLogout = () => {
    const wasAdmin = user?.role === 'admin';
    localStorage.removeItem('up_token');
    setUser(null);
    navigate(wasAdmin ? '/admin/login' : '/login', true);
    notify('Signed out securely', 'success');
  };

  if (checkingAuth) {
    return (
      <div className="app-loader-screen">
        <div className="app-loader-card">
          <div className="brand-logo-wrap">
            <img src="/ragasoft-logo.png" alt="Ragasoft Logo" />
          </div>
          <div className="spinner" />
          <p className="app-loader-text">Loading Ragasoft Update Portal...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated routes
  if (!user) {
    const loginMode = path === '/admin/login' ? 'admin' : 'employee';
    return (
      <>
        <Login mode={loginMode} onLogin={handleLogin} onNavigate={navigate} notify={notify} />
        {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
      </>
    );
  }

  const projectMatch = path.match(/^\/projects\/([^/]+)$/);
  const selectedProjectId = projectMatch ? projectMatch[1] : null;
  const isAdminView = path === '/admin' && user.role === 'admin';
  const isProfileView = path === '/profile';

  return (
    <>
      <div className="app-shell">
        <header className="mobile-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div className="brand-logo-wrap" style={{ padding: '0.3rem 0.55rem' }}>
              <img src="/ragasoft-logo.png" alt="Ragasoft Logo" style={{ height: '20px' }} />
            </div>
            <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>Update Portal</span>
          </div>
          <button
            className="mobile-menu-btn"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </header>

        {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}

        <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
          <div className="brand">
            <div className="brand-logo-wrap">
              <img src="/ragasoft-logo.png" alt="Ragasoft Logo" />
            </div>
            <div>
              <h1>Ragasoft Update Portal</h1>
              <span>Projects, Credentials &amp; Files</span>
            </div>
          </div>

          <nav className="nav-links">
            {user.role === 'admin' && (
              <button
                className={`nav-btn ${isAdminView ? 'active' : ''}`}
                onClick={() => navigate('/admin')}
              >
                <Shield size={17} /> Admin Panel
              </button>
            )}
            <button
              className={`nav-btn ${!isAdminView && !isProfileView ? 'active' : ''}`}
              onClick={() => navigate('/projects')}
            >
              <FolderKanban size={17} /> Projects
            </button>
            <button
              className={`nav-btn ${isProfileView ? 'active' : ''}`}
              onClick={() => navigate('/profile')}
            >
              <UserCircle size={17} /> Profile &amp; Security
            </button>
          </nav>

          <div className="user-footer">
            <div className="user-chip">
              <div className="user-chip-info">
                <strong>{user.name}</strong>
                <small>{user.email}</small>
              </div>
              <span className={`badge ${user.role === 'admin' ? 'badge-admin' : 'badge-user'}`}>
                {user.role.replace(/_/g, ' ')}
              </span>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        </aside>

        <main className="main-content">
          {selectedProjectId ? (
            <ProjectDetail
              projectId={selectedProjectId}
              onBack={() => navigate('/projects')}
              notify={notify}
            />
          ) : isProfileView ? (
            <ProfilePage
              currentUser={user}
              onUserUpdated={setUser}
              notify={notify}
            />
          ) : isAdminView ? (
            <AdminPanel
              currentUser={user}
              onSelectProject={(id) => navigate(`/projects/${id}`)}
              notify={notify}
            />
          ) : (
            <ProjectList
              currentUser={user}
              onSelectProject={(id) => navigate(`/projects/${id}`)}
              notify={notify}
            />
          )}
        </main>
      </div>

      {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}
    </>
  );
}
