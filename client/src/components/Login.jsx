import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { authAPI } from '../api';

export default function Login({ mode = 'employee', onLogin, onNavigate, notify }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const isAdmin = mode === 'admin';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      notify('Please enter email and password', 'error');
      return;
    }

    setLoading(true);
    try {
      const loginCall = isAdmin
        ? authAPI.adminLogin(email.trim(), password)
        : authAPI.employeeLogin(email.trim(), password);

      const { data } = await loginCall;
      localStorage.setItem('up_token', data.token);
      onLogin(data.user);
      notify(`Welcome back, ${data.user.name}!`, 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'Login failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-split-page">
      <div className="login-split-container">
        <div className="login-hero">
          <img
            src="/ragasoft-logo.png"
            alt="Ragasoft"
            className="login-hero-logo"
          />
          <div className="login-hero-eyebrow">
            {isAdmin ? 'ADMIN ACCESS • RESTRICTED' : 'RAGASOFT EMPLOYEE PORTAL'}
          </div>
          <h1 className="login-hero-title">
            {isAdmin
              ? 'Manage team access, roles & portal security.'
              : 'Manage projects, credentials & files in one clean workspace.'}
          </h1>
          <p className="login-hero-subtitle">
            {isAdmin
              ? 'Authorized Ragasoft administrators can create employee accounts, assign roles, reset passwords, and monitor all portal activity.'
              : 'A centralized workspace built for Ragasoft teams — update key-value credentials, upload PDFs and project documents, and track every change.'}
          </p>
        </div>

        <div className="login-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
            <img
              src="/ragasoft-logo.png"
              alt="Ragasoft"
              className="login-card-logo"
              style={{ marginBottom: 0 }}
            />
            {isAdmin && (
              <span className="badge badge-admin" style={{ fontSize: '0.72rem' }}>
                <ShieldCheck size={13} /> Admin
              </span>
            )}
          </div>

          <p className="login-card-subtitle">
            {isAdmin
              ? 'Use your administrator credentials to access the Admin Panel.'
              : 'Use your employee email and password to access your projects.'}
          </p>



          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                placeholder={isAdmin ? 'admin@ragasoft.co.in' : 'name@ragasoft.co.in'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <div className="password-wrap">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '0.78rem', marginTop: '0.4rem' }}
              disabled={loading}
            >
              {loading ? 'Signing in...' : isAdmin ? 'Sign in as Admin' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
