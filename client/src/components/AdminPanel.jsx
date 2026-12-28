import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Search,
  KeyRound,
  Trash2,
  Power,
  X,
  Users,
  FolderKanban,
  FileText,
  Key,
  Eye,
  EyeOff,
  History,
  ExternalLink,
  CalendarClock,
  AlertTriangle,
} from 'lucide-react';
import { adminAPI } from '../api';

const ROLE_OPTIONS = [
  { value: 'software_developer', label: 'Software Developer' },
  { value: 'app_developer', label: 'App Developer' },
  { value: 'backend_developer', label: 'Backend Developer' },
  { value: 'frontend_developer', label: 'Frontend Developer' },
  { value: 'full_stack_developer', label: 'Full Stack Developer' },
  { value: 'figma_designer', label: 'Figma Designer' },
  { value: 'ui_ux_designer', label: 'UI/UX Designer' },
  { value: 'qa', label: 'QA / Tester' },
  { value: 'devops', label: 'DevOps Engineer' },
  { value: 'team_lead', label: 'Team Lead' },
  { value: 'project_manager', label: 'Project Manager (View All Projects)' },
  { value: 'admin', label: 'Admin (Full Access + User Management)' },
];

const ROLE_LABELS = {
  admin: 'Admin',
  project_manager: 'Project Manager',
  team_lead: 'Team Lead',
  software_developer: 'Software Developer',
  app_developer: 'App Developer',
  backend_developer: 'Backend Developer',
  frontend_developer: 'Frontend Developer',
  full_stack_developer: 'Full Stack Developer',
  figma_designer: 'Figma Designer',
  ui_ux_designer: 'UI/UX Designer',
  devops: 'DevOps Engineer',
  qa: 'QA / Tester',
  developer: 'Developer',
  designer: 'UI/UX Designer',
  client: 'Client',
  user: 'User',
};

export default function AdminPanel({ currentUser, onSelectProject, notify }) {
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'search' | 'activity'
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    totalProjects: 0,
    totalCredentials: 0,
    totalFiles: 0,
    expiringSoon: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Global Search state
  const [globalQuery, setGlobalQuery] = useState('');
  const [globalResults, setGlobalResults] = useState(null);
  const [searchingGlobal, setSearchingGlobal] = useState(false);

  // Activity Logs state
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logAction, setLogAction] = useState('All');
  const [logSearch, setLogSearch] = useState('');

  // Renewals state
  const [renewals, setRenewals] = useState([]);
  const [loadingRenewals, setLoadingRenewals] = useState(false);

  // Create User Modal
  const [showCreate, setShowCreate] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'software_developer' });
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [creating, setCreating] = useState(false);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showConfirmResetPassword, setShowConfirmResetPassword] = useState(false);

  // Delete User Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, sRes] = await Promise.all([adminAPI.getUsers(), adminAPI.getStats()]);
      setUsers(uRes.data.users);
      setStats(sRes.data);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to load admin data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadLogs = async (actionVal = logAction, searchVal = logSearch) => {
    setLoadingLogs(true);
    try {
      const { data } = await adminAPI.getActivityLogs({
        action: actionVal,
        search: searchVal || undefined,
      });
      setLogs(data.logs || []);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to load activity logs', 'error');
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'activity') {
      loadLogs();
    }
    if (activeTab === 'renewals') {
      setLoadingRenewals(true);
      adminAPI
        .getRenewals()
        .then(({ data }) => setRenewals(data.renewals || []))
        .catch((err) => notify(err.response?.data?.message || 'Failed to load renewals', 'error'))
        .finally(() => setLoadingRenewals(false));
    }
  }, [activeTab, logAction]);

  const handleGlobalSearch = async (e) => {
    e.preventDefault();
    if (!globalQuery.trim()) {
      notify('Enter a keyword to search across the portal', 'error');
      return;
    }
    setSearchingGlobal(true);
    try {
      const { data } = await adminAPI.globalSearch(globalQuery.trim());
      setGlobalResults(data);
    } catch (err) {
      notify(err.response?.data?.message || 'Global search failed', 'error');
    } finally {
      setSearchingGlobal(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminAPI.createUser(newUser);
      notify('User created successfully!', 'success');
      setShowCreate(false);
      setNewUser({ name: '', email: '', password: '', role: 'software_developer' });
      loadData();
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to create user', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (user) => {
    try {
      await adminAPI.updateUser(user._id, { isActive: !user.isActive });
      notify(`User ${user.isActive ? 'disabled' : 'activated'}`, 'success');
      loadData();
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to update status', 'error');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget || newPassword.trim().length < 6) {
      notify('Password must be at least 6 characters', 'error');
      return;
    }
    if (newPassword.trim() !== confirmResetPassword.trim()) {
      notify('New password and confirm password do not match', 'error');
      return;
    }
    try {
      await adminAPI.updateUser(resetTarget._id, { password: newPassword.trim() });
      notify(`Password updated for ${resetTarget.email}`, 'success');
      setResetTarget(null);
      setNewPassword('');
      setConfirmResetPassword('');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to reset password', 'error');
    }
  };

  const handleDeleteUser = (user) => {
    setDeleteTarget(user);
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget) return;
    try {
      await adminAPI.deleteUser(deleteTarget._id);
      notify('User deleted', 'success');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to delete user', 'error');
    }
  };

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Admin User Management</h2>
          <p className="page-subtitle">Create users with email & password, manage access & monitor portal</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <UserPlus size={17} />
          Create New User
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Users size={15} /> Total Users
          </div>
          <div className="stat-value">{stats.totalUsers}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Users</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {stats.activeUsers}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <FolderKanban size={15} /> Total Projects
          </div>
          <div className="stat-value">{stats.totalProjects}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Key size={15} /> Saved Keys
          </div>
          <div className="stat-value">{stats.totalCredentials}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <FileText size={15} /> Uploaded Files
          </div>
          <div className="stat-value">{stats.totalFiles}</div>
        </div>
        <div
          className="stat-card"
          style={{ cursor: 'pointer' }}
          onClick={() => setActiveTab('renewals')}
        >
          <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <AlertTriangle size={15} style={{ color: stats.expiringSoon > 0 ? 'var(--warning)' : 'inherit' }} /> Expiring / Expired
          </div>
          <div
            className="stat-value"
            style={{ color: stats.expiringSoon > 0 ? 'var(--danger)' : 'var(--navy)' }}
          >
            {stats.expiringSoon ?? 0}
          </div>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          <Users size={16} /> Users &amp; Overview
        </button>
        <button
          className={`tab-btn ${activeTab === 'search' ? 'active' : ''}`}
          onClick={() => setActiveTab('search')}
        >
          <Search size={16} /> Global Search
        </button>
        <button
          className={`tab-btn ${activeTab === 'activity' ? 'active' : ''}`}
          onClick={() => setActiveTab('activity')}
        >
          <History size={16} /> Activity Logs
        </button>
        <button
          className={`tab-btn ${activeTab === 'renewals' ? 'active' : ''}`}
          onClick={() => setActiveTab('renewals')}
        >
          <CalendarClock size={16} /> Renewals &amp; Expiry
        </button>
      </div>

      {activeTab === 'users' && (
      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search users by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="section-loader" style={{ border: 'none' }}>
            <div className="spinner-dark" />
            <span>Loading users...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">No users found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Projects</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const isSelf = u._id === currentUser._id;
                  return (
                    <tr key={u._id}>
                      <td style={{ fontWeight: 600 }}>{u.name}</td>
                      <td className="mono" style={{ fontSize: '0.84rem' }}>
                        {u.email}
                      </td>
                      <td>
                        <span className={`badge ${u.role === 'admin' ? 'badge-admin' : 'badge-user'}`}>
                          {ROLE_LABELS[u.role] || u.role}
                        </span>
                      </td>
                      <td>{u.projectCount ?? 0}</td>
                      <td>
                        <span className={`badge ${u.isActive ? 'badge-active' : 'badge-disabled'}`}>
                          {u.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' }}>
                          <button
                            className="btn-icon"
                            title="Reset Password"
                            onClick={() => {
                              setResetTarget(u);
                              setNewPassword('');
                              setConfirmResetPassword('');
                            }}
                          >
                            <KeyRound size={15} />
                          </button>
                          {!isSelf && (
                            <>
                              <button
                                className="btn-icon"
                                title={u.isActive ? 'Disable User' : 'Enable User'}
                                onClick={() => handleToggleActive(u)}
                              >
                                <Power size={15} />
                              </button>
                              <button
                                className="btn-icon"
                                title="Delete User"
                                style={{ color: 'var(--danger)' }}
                                onClick={() => handleDeleteUser(u)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {activeTab === 'search' && (
        <div className="card">
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.05rem', color: 'var(--navy)' }}>Global Portal Search</h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Search any project name, credential key, uploaded PDF/file name, or employee in one place.
            </p>
          </div>

          <form onSubmit={handleGlobalSearch} className="toolbar">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search keys (e.g. STRIPE_KEY), projects, PDFs, or users..."
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={searchingGlobal}>
              {searchingGlobal ? 'Searching...' : 'Search Portal'}
            </button>
          </form>

          {searchingGlobal ? (
            <div className="section-loader" style={{ border: 'none' }}>
              <div className="spinner-dark" />
              <span>Searching across projects, keys &amp; files...</span>
            </div>
          ) : !globalResults ? (
            <div className="empty-state">
              Type a keyword above and click <strong>Search Portal</strong> to find matching projects, keys, files, or users.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Projects */}
              <div>
                <h4 style={{ fontSize: '0.92rem', color: 'var(--navy)', marginBottom: '0.5rem' }}>
                  Projects ({globalResults.projects.length})
                </h4>
                {globalResults.projects.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No matching projects.</p>
                ) : (
                  <div className="file-list" style={{ marginTop: 0 }}>
                    {globalResults.projects.map((p) => (
                      <div key={p._id} className="file-item">
                        <div>
                          <strong style={{ color: 'var(--navy)' }}>{p.title}</strong>
                          <small style={{ display: 'block', color: 'var(--text-muted)' }}>
                            {p.environment} • Owner: {p.ownerName} ({p.ownerEmail})
                          </small>
                        </div>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => onSelectProject && onSelectProject(p._id)}
                        >
                          <ExternalLink size={14} /> Open Project
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Credential Keys */}
              <div>
                <h4 style={{ fontSize: '0.92rem', color: 'var(--navy)', marginBottom: '0.5rem' }}>
                  Credential Keys ({globalResults.credentials.length})
                </h4>
                {globalResults.credentials.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No matching credential keys.</p>
                ) : (
                  <div className="file-list" style={{ marginTop: 0 }}>
                    {globalResults.credentials.map((c, i) => (
                      <div key={`${c.projectId}-${i}`} className="file-item">
                        <div>
                          <strong className="mono" style={{ color: 'var(--navy)' }}>{c.key}</strong>
                          <small style={{ display: 'block', color: 'var(--text-muted)' }}>
                            Project: {c.projectTitle} {c.note ? `• Note: ${c.note}` : ''}
                          </small>
                        </div>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => onSelectProject && onSelectProject(c.projectId)}
                        >
                          <ExternalLink size={14} /> View in Project
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Files */}
              <div>
                <h4 style={{ fontSize: '0.92rem', color: 'var(--navy)', marginBottom: '0.5rem' }}>
                  Uploaded Files &amp; PDFs ({globalResults.files.length})
                </h4>
                {globalResults.files.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No matching files.</p>
                ) : (
                  <div className="file-list" style={{ marginTop: 0 }}>
                    {globalResults.files.map((f) => (
                      <div key={f.fileId} className="file-item">
                        <div>
                          <strong style={{ color: 'var(--navy)' }}>{f.originalName}</strong>
                          <small style={{ display: 'block', color: 'var(--text-muted)' }}>
                            {f.category} • Project: {f.projectTitle}
                          </small>
                        </div>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => onSelectProject && onSelectProject(f.projectId)}
                        >
                          <ExternalLink size={14} /> Open Project
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Users */}
              <div>
                <h4 style={{ fontSize: '0.92rem', color: 'var(--navy)', marginBottom: '0.5rem' }}>
                  Users ({globalResults.users.length})
                </h4>
                {globalResults.users.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No matching users.</p>
                ) : (
                  <div className="file-list" style={{ marginTop: 0 }}>
                    {globalResults.users.map((u) => (
                      <div key={u._id} className="file-item">
                        <div>
                          <strong style={{ color: 'var(--navy)' }}>{u.name}</strong>
                          <small className="mono" style={{ display: 'block', color: 'var(--text-muted)' }}>
                            {u.email}
                          </small>
                        </div>
                        <span className={`badge ${u.role === 'admin' ? 'badge-admin' : 'badge-user'}`}>
                          {ROLE_LABELS[u.role] || u.role}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="card">
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.05rem', color: 'var(--navy)' }}>Portal Activity Logs</h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Track every project creation, credential update, and file upload across all employees.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadLogs(logAction, logSearch);
            }}
            className="toolbar"
          >
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Filter by employee name, project, or action message..."
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
              />
            </div>
            <select
              value={logAction}
              onChange={(e) => setLogAction(e.target.value)}
              style={{ width: '200px' }}
            >
              <option value="All">All Actions</option>
              <option value="CREATED">Project Created</option>
              <option value="UPDATED">Project / Creds Updated</option>
              <option value="CREDENTIAL_ADDED">Credential Added</option>
              <option value="CREDENTIAL_UPDATED">Credential Updated</option>
              <option value="CREDENTIAL_DELETED">Credential Deleted</option>
              <option value="FILES_UPLOADED">Files Uploaded</option>
              <option value="FILE_DELETED">File Deleted</option>
            </select>
            <button type="submit" className="btn btn-secondary">
              Filter
            </button>
          </form>

          {loadingLogs ? (
            <div className="section-loader" style={{ border: 'none' }}>
              <div className="spinner-dark" />
              <span>Loading activity logs...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="empty-state">No activity logs found for this filter.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {logs.map((log, idx) => (
                <div key={log._id || idx} className="file-item">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span className="badge badge-user">{log.action}</span>
                      <strong style={{ color: 'var(--navy)' }}>{log.updatedByName}</strong>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>on</span>
                      <button
                        type="button"
                        onClick={() => onSelectProject && onSelectProject(log.projectId)}
                        style={{
                          background: 'transparent',
                          color: 'var(--cyan-dark)',
                          fontWeight: 600,
                          fontSize: '0.9rem',
                          textDecoration: 'underline',
                        }}
                      >
                        {log.projectTitle}
                      </button>
                    </div>
                    <p style={{ fontSize: '0.88rem', marginTop: '0.25rem', color: 'var(--text)' }}>
                      {log.message}
                    </p>
                  </div>
                  <small style={{ color: 'var(--text-muted)' }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'renewals' && (
        <div className="card">
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.05rem', color: 'var(--navy)' }}>
              All Project Renewals &amp; Expiry Alerts
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Upcoming and expired Domains, SSL certificates, Hosting, and API keys across all projects.
            </p>
          </div>

          {loadingRenewals ? (
            <div className="section-loader" style={{ border: 'none' }}>
              <div className="spinner-dark" />
              <span>Loading renewals...</span>
            </div>
          ) : renewals.length === 0 ? (
            <div className="empty-state">No renewal items tracked across any project yet.</div>
          ) : (
            <div className="file-list" style={{ marginTop: 0 }}>
              {renewals.map((r) => {
                const diffDays = Math.ceil(
                  (new Date(r.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                );
                const badgeClass =
                  diffDays <= 0 ? 'badge-expired' : diffDays <= 30 ? 'badge-expiring' : 'badge-valid';
                const badgeText =
                  diffDays < 0
                    ? `Expired ${Math.abs(diffDays)}d ago`
                    : diffDays === 0
                    ? 'Expires today!'
                    : diffDays <= 30
                    ? `Expires in ${diffDays}d`
                    : `Active (${diffDays}d left)`;

                return (
                  <div key={r._id} className="file-item">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong style={{ color: 'var(--navy)' }}>{r.name}</strong>
                        <span className="badge badge-user">{r.category}</span>
                        <span className={`badge ${badgeClass}`}>
                          {diffDays <= 30 && <AlertTriangle size={12} />} {badgeText}
                        </span>
                      </div>
                      <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '0.2rem' }}>
                        Project: {r.projectTitle} (Owner: {r.ownerName}) • Expires:{' '}
                        {new Date(r.expiryDate).toLocaleDateString()}
                        {r.provider ? ` • ${r.provider}` : ''}
                      </small>
                    </div>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSelectProject && onSelectProject(r.projectId)}
                    >
                      <ExternalLink size={14} /> Open Project
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create User Modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create New User</h3>
              <button className="btn-icon" onClick={() => setShowCreate(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Rahul Sharma"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  placeholder="user@company.com"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Password (min 6 characters)</label>
                <div className="password-wrap">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="Set initial password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    title={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
              <div className="form-group">
                <label>Role</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1.25rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="modal-backdrop" onClick={() => setResetTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Reset Password</h3>
              <button className="btn-icon" onClick={() => setResetTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              Set a new password for <strong>{resetTarget.email}</strong>
            </p>
            <form onSubmit={handleResetPassword}>
              <div className="form-group">
                <label>New Password</label>
                <div className="password-wrap">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    placeholder="Minimum 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowResetPassword(!showResetPassword)}
                    aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                    title={showResetPassword ? 'Hide password' : 'Show password'}
                  >
                    {showResetPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
              <div className="form-group">
                <label>Confirm Password</label>
                <div className="password-wrap">
                  <input
                    type={showConfirmResetPassword ? 'text' : 'password'}
                    placeholder="Re-enter new password"
                    value={confirmResetPassword}
                    onChange={(e) => setConfirmResetPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowConfirmResetPassword(!showConfirmResetPassword)}
                    aria-label={showConfirmResetPassword ? 'Hide password' : 'Show password'}
                    title={showConfirmResetPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmResetPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setResetTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Confirm Modal */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="modal" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete User</h3>
              <button className="btn-icon" onClick={() => setDeleteTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginBottom: '1.35rem' }}>
              Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong> ({deleteTarget.email}) and all their projects?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={confirmDeleteUser}>
                <Trash2 size={15} /> Delete User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
