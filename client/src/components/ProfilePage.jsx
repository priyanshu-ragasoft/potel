import React, { useEffect, useState } from 'react';
import { User, KeyRound, Save, Eye, EyeOff, ShieldCheck, Monitor, Clock } from 'lucide-react';
import { authAPI } from '../api';

export default function ProfilePage({ currentUser, onUserUpdated, notify }) {
  const [name, setName] = useState(currentUser.name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [changingPass, setChangingPass] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  useEffect(() => {
    authAPI
      .getSessions()
      .then(({ data }) => {
        setSessions(data.loginHistory || []);
      })
      .catch(() => {})
      .finally(() => setLoadingSessions(false));
  }, []);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      notify('Name cannot be empty', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const { data } = await authAPI.updateProfile({ name: name.trim() });
      onUserUpdated(data.user);
      notify('Profile updated successfully!', 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.trim().length < 6) {
      notify('New password must be at least 6 characters', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('New password and confirm password do not match', 'error');
      return;
    }

    setChangingPass(true);
    try {
      await authAPI.changePassword({ currentPassword, newPassword: newPassword.trim() });
      notify('Password changed successfully!', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to change password', 'error');
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Profile &amp; Security</h2>
          <p className="page-subtitle">Manage your account details and update your password</p>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.25rem',
        }}
      >
        {/* Profile Info Card */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.15rem' }}>
            <User size={19} style={{ color: 'var(--cyan-dark)' }} />
            <h3 style={{ fontSize: '1.08rem', color: 'var(--navy)' }}>Account Information</h3>
          </div>

          <form onSubmit={handleProfileSave}>
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                value={currentUser.email}
                disabled
                style={{ opacity: 0.75, cursor: 'not-allowed' }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.75rem',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.8rem 1rem',
                background: '#f8fafc',
                border: '1px solid var(--border)',
                borderRadius: '10px',
                marginBottom: '1.15rem',
                fontSize: '0.84rem',
              }}
            >
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Role: </span>
                <span className={`badge ${currentUser.role === 'admin' ? 'badge-admin' : 'badge-user'}`}>
                  {currentUser.role.replace(/_/g, ' ')}
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Status: </span>
                <span className="badge badge-active">Active</span>
              </div>
              {currentUser.createdAt && (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  Joined {new Date(currentUser.createdAt).toLocaleDateString()}
                </div>
              )}
              {currentUser.lastLoginAt && (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', width: '100%' }}>
                  Last Login: <strong style={{ color: 'var(--navy)' }}>{new Date(currentUser.lastLoginAt).toLocaleString()}</strong>
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              <Save size={15} /> {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        {/* Change Password Card */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.15rem' }}>
            <KeyRound size={19} style={{ color: 'var(--cyan-dark)' }} />
            <h3 style={{ fontSize: '1.08rem', color: 'var(--navy)' }}>Change Password</h3>
          </div>

          <form onSubmit={handleChangePassword}>
            <div className="form-group">
              <label>Current Password</label>
              <div className="password-wrap">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowCurrent(!showCurrent)}
                  aria-label="Toggle current password"
                >
                  {showCurrent ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>New Password (min 6 characters)</label>
              <div className="password-wrap">
                <input
                  type={showNew ? 'text' : 'password'}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowNew(!showNew)}
                  aria-label="Toggle new password"
                >
                  {showNew ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Confirm New Password</label>
              <div className="password-wrap">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowConfirm(!showConfirm)}
                  aria-label="Toggle confirm password"
                >
                  {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={changingPass}>
              <ShieldCheck size={15} /> {changingPass ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>

      {/* Recent Login & Session History */}
      <div className="card" style={{ marginTop: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
          <Monitor size={19} style={{ color: 'var(--cyan-dark)' }} />
          <h3 style={{ fontSize: '1.08rem', color: 'var(--navy)' }}>Last Login &amp; Session History</h3>
        </div>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
          Recent sign-ins on your account showing browser, operating system, IP address, and time.
        </p>

        {loadingSessions ? (
          <div className="section-loader" style={{ border: 'none', padding: '2rem' }}>
            <div className="spinner-dark" />
            <span>Loading login history...</span>
          </div>
        ) : sessions.length === 0 ? (
          <div className="empty-state">
            No login history recorded yet. It will appear on your next sign-in.
          </div>
        ) : (
          <div className="file-list" style={{ marginTop: 0 }}>
            {sessions.map((s, idx) => (
              <div key={s._id || idx} className="file-item">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: 'var(--navy)' }}>
                      {s.browser} on {s.os}
                    </strong>
                    {idx === 0 && <span className="badge badge-active">Latest</span>}
                    <span className="badge badge-user" style={{ textTransform: 'capitalize' }}>
                      {s.portal || 'employee'} portal
                    </span>
                  </div>
                  <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '0.2rem' }}>
                    IP: <span className="mono">{s.ip || 'unknown'}</span>
                  </small>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                  <Clock size={14} /> {new Date(s.loggedInAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
