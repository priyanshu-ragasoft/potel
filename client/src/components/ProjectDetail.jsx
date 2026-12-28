import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Key,
  FileText,
  Settings,
  History,
  Plus,
  Save,
  Trash2,
  Eye,
  EyeOff,
  Copy,
  Download,
  Upload,
  ExternalLink,
  Lock,
  Unlock,
  CalendarClock,
  AlertTriangle,
  FileUp,
  X,
} from 'lucide-react';

function getRenewalStatus(expiryDate) {
  const diffDays = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { label: `Expired ${Math.abs(diffDays)}d ago`, className: 'badge-expired', isAlert: true };
  }
  if (diffDays === 0) {
    return { label: 'Expires today!', className: 'badge-expired', isAlert: true };
  }
  if (diffDays <= 30) {
    return { label: `Expires in ${diffDays}d`, className: 'badge-expiring', isAlert: true };
  }
  return { label: `Active (${diffDays}d left)`, className: 'badge-valid', isAlert: false };
}
import { projectAPI } from '../api';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export default function ProjectDetail({ projectId, onBack, notify }) {
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('credentials');

  // Credentials state
  const [creds, setCreds] = useState([]);
  const [revealed, setRevealed] = useState({});
  const [savingCreds, setSavingCreds] = useState(false);

  // Settings state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [environment, setEnvironment] = useState('Development');
  const [status, setStatus] = useState('In Progress');
  const [links, setLinks] = useState({
    liveUrl: '',
    stagingUrl: '',
    githubUrl: '',
    figmaUrl: '',
    apiDocsUrl: '',
  });
  const [updateNote, setUpdateNote] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  // File upload state
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [fileCategory, setFileCategory] = useState('PDF Document');
  const fileInputRef = useRef(null);

  // Confirm modal state (replaces window.confirm which can be blocked)
  const [confirmState, setConfirmState] = useState(null); // { title, message, onConfirm }

  // Bulk .env import modal state
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkEnvText, setBulkEnvText] = useState('');
  const [bulkOverwrite, setBulkOverwrite] = useState(true);
  const [bulkAsSecret, setBulkAsSecret] = useState(true);
  const [importingBulk, setImportingBulk] = useState(false);
  // Renewal / Expiry form state
  const [renewalForm, setRenewalForm] = useState({
    name: '',
    category: 'Domain',
    expiryDate: '',
    provider: '',
    note: '',
  });
  const [addingRenewal, setAddingRenewal] = useState(false);

  const loadProject = async () => {
    setLoading(true);
    try {
      const { data } = await projectAPI.get(projectId);
      setProject(data.project);
      setCreds(data.project.credentials || []);
      setTitle(data.project.title);
      setDescription(data.project.description || '');
      setEnvironment(data.project.environment || 'Development');
      setStatus(data.project.status || 'In Progress');
      setLinks({
        liveUrl: data.project.links?.liveUrl || '',
        stagingUrl: data.project.links?.stagingUrl || '',
        githubUrl: data.project.links?.githubUrl || '',
        figmaUrl: data.project.links?.figmaUrl || '',
        apiDocsUrl: data.project.links?.apiDocsUrl || '',
      });
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to load project', 'error');
      onBack();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProject();
  }, [projectId]);

  const handleAddKey = () => {
    setCreds([...creds, { key: '', value: '', isSecret: true, note: '' }]);
  };

  const handleCredChange = (idx, field, val) => {
    const next = [...creds];
    next[idx] = { ...next[idx], [field]: val };
    setCreds(next);
  };

  const handleRemoveKey = async (idx) => {
    const target = creds[idx];
    if (!target) return;

    if (!target._id) {
      setCreds(creds.filter((_, i) => i !== idx));
      return;
    }

    try {
      const { data } = await projectAPI.deleteCredential(projectId, target._id);
      setProject(data.project);
      setCreds(data.project.credentials || []);
      notify(`Deleted key "${target.key}"`, 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to delete credential', 'error');
    }
  };

  const handleSaveCredentials = async () => {
    const valid = creds.filter((c) => c.key && c.key.trim() !== '');
    setSavingCreds(true);
    try {
      const { data } = await projectAPI.update(projectId, {
        credentials: valid,
        updateNote: `Saved ${valid.length} key-value credential(s)`,
      });
      setProject(data.project);
      setCreds(data.project.credentials || []);
      notify('Credentials saved successfully!', 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to save credentials', 'error');
    } finally {
      setSavingCreds(false);
    }
  };

  const copyValue = (val) => {
    navigator.clipboard.writeText(val || '');
    notify('Copied value to clipboard', 'success');
  };

  const copyAsEnv = () => {
    const envText = creds
      .filter((c) => c.key.trim())
      .map((c) => `${c.key.trim()}=${c.value ?? ''}`)
      .join('\n');
    navigator.clipboard.writeText(envText);
    notify('Copied all keys in .env format!', 'success');
  };

  const triggerDownload = (content, filename, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const getSlug = () =>
    (project?.title || 'project')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'project';

  const downloadAsEnv = () => {
    const valid = creds.filter((c) => c.key && c.key.trim());
    if (valid.length === 0) {
      notify('No credentials to download', 'error');
      return;
    }
    const envText = valid.map((c) => `${c.key.trim()}=${c.value ?? ''}`).join('\n');
    triggerDownload(envText, `${getSlug()}.env`, 'text/plain;charset=utf-8');
    notify('Downloaded .env file!', 'success');
  };

  const downloadAsJson = () => {
    const valid = creds.filter((c) => c.key && c.key.trim());
    if (valid.length === 0) {
      notify('No credentials to download', 'error');
      return;
    }
    const obj = {};
    for (const c of valid) {
      obj[c.key.trim()] = c.value ?? '';
    }
    triggerDownload(JSON.stringify(obj, null, 2), `${getSlug()}.json`, 'application/json;charset=utf-8');
    notify('Downloaded .json file!', 'success');
  };

  const parseEnvLines = (text) => {
    const parsed = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const cleanLine = line.startsWith('export ') ? line.slice(7).trim() : line;
      const eqIdx = cleanLine.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = cleanLine.slice(0, eqIdx).trim();
      let value = cleanLine.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
        (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
      ) {
        value = value.slice(1, -1);
      }
      if (key) {
        parsed.push({ key, value });
      }
    }
    return parsed;
  };

  const handleBulkImport = async (e) => {
    e.preventDefault();
    const parsed = parseEnvLines(bulkEnvText);
    if (parsed.length === 0) {
      notify('No valid KEY=VALUE lines found', 'error');
      return;
    }

    const merged = [...creds.filter((c) => c.key && c.key.trim())];
    let added = 0;
    let updated = 0;

    for (const item of parsed) {
      const existingIdx = merged.findIndex((c) => c.key.trim() === item.key);
      if (existingIdx !== -1) {
        if (bulkOverwrite) {
          merged[existingIdx] = {
            ...merged[existingIdx],
            value: item.value,
            isSecret: bulkAsSecret,
          };
          updated += 1;
        }
      } else {
        merged.push({
          key: item.key,
          value: item.value,
          isSecret: bulkAsSecret,
          note: 'Imported via .env',
        });
        added += 1;
      }
    }

    setImportingBulk(true);
    try {
      const { data } = await projectAPI.update(projectId, {
        credentials: merged,
        updateNote: `Bulk .env import (${added} added, ${updated} updated)`,
      });
      setProject(data.project);
      setCreds(data.project.credentials || []);
      setShowBulkImport(false);
      setBulkEnvText('');
      notify(`Imported! ${added} added, ${updated} updated.`, 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'Bulk import failed', 'error');
    } finally {
      setImportingBulk(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const { data } = await projectAPI.update(projectId, {
        title,
        description,
        environment,
        status,
        links,
        updateNote: updateNote.trim() || undefined,
      });
      setProject(data.project);
      setUpdateNote('');
      notify('Project details updated!', 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to update project', 'error');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDeleteProject = () => {
    setConfirmState({
      title: 'Delete Project',
      message: `Are you sure you want to permanently delete "${project.title}" and all its credentials and files?`,
      onConfirm: async () => {
        try {
          await projectAPI.remove(projectId);
          notify('Project deleted', 'success');
          onBack();
        } catch (err) {
          notify(err.response?.data?.message || 'Failed to delete project', 'error');
        }
      },
    });
  };

  const handleFilesUpload = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    const formData = new FormData();
    formData.append('category', fileCategory);
    for (const f of fileList) {
      formData.append('files', f);
    }

    setUploading(true);
    try {
      const { data } = await projectAPI.uploadFiles(projectId, formData);
      setProject(data.project);
      notify(`${fileList.length} file(s) uploaded!`, 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'File upload failed', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteFile = (fileId, name) => {
    setConfirmState({
      title: 'Delete File',
      message: `Are you sure you want to delete "${name}"?`,
      onConfirm: async () => {
        try {
          const { data } = await projectAPI.deleteFile(projectId, fileId);
          setProject(data.project);
          notify('File deleted', 'success');
        } catch (err) {
          notify(err.response?.data?.message || 'Failed to delete file', 'error');
        }
      },
    });
  };

  const handleAddRenewal = async (e) => {
    e.preventDefault();
    if (!renewalForm.name.trim() || !renewalForm.expiryDate) {
      notify('Name and expiry date are required', 'error');
      return;
    }
    setAddingRenewal(true);
    try {
      const { data } = await projectAPI.addRenewal(projectId, renewalForm);
      setProject(data.project);
      setRenewalForm({ name: '', category: 'Domain', expiryDate: '', provider: '', note: '' });
      notify('Renewal alert added!', 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to add renewal', 'error');
    } finally {
      setAddingRenewal(false);
    }
  };

  const handleDeleteRenewal = (renewalId, name) => {
    setConfirmState({
      title: 'Delete Renewal Item',
      message: `Remove renewal tracking for "${name}"?`,
      onConfirm: async () => {
        try {
          const { data } = await projectAPI.deleteRenewal(projectId, renewalId);
          setProject(data.project);
          notify('Renewal item deleted', 'success');
        } catch (err) {
          notify(err.response?.data?.message || 'Failed to delete renewal', 'error');
        }
      },
    });
  };

  if (loading || !project) {
    return (
      <div className="section-loader">
        <div className="spinner-dark" />
        <span>Loading project workspace...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={16} /> Back
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <h2 className="page-title">{project.title}</h2>
              <span className={`badge badge-status-${(project.status || 'In Progress').replace(/\s+/g, '-')}`}>
                {project.status || 'In Progress'}
              </span>
              <span className={`badge badge-env-${project.environment}`}>{project.environment}</span>
            </div>
            <p className="page-subtitle">{project.description || 'Manage credentials, PDFs & updates'}</p>
          </div>
        </div>
        <button className="btn btn-danger btn-sm" onClick={handleDeleteProject}>
          <Trash2 size={15} /> Delete Project
        </button>
      </div>

      {/* Quick Links Bar */}
      {(() => {
        const quickLinks = [
          { label: 'Live URL', url: project.links?.liveUrl },
          { label: 'Staging URL', url: project.links?.stagingUrl },
          { label: 'GitHub Repo', url: project.links?.githubUrl },
          { label: 'Figma Link', url: project.links?.figmaUrl },
          { label: 'API Docs', url: project.links?.apiDocsUrl },
        ].filter((item) => item.url && item.url.trim());

        if (quickLinks.length === 0) return null;
        return (
          <div className="quick-links-bar">
            {quickLinks.map((item) => (
              <a
                key={item.label}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="quick-link-pill"
              >
                <ExternalLink size={13} /> {item.label}
              </a>
            ))}
          </div>
        );
      })()}

      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === 'credentials' ? 'active' : ''}`}
          onClick={() => setActiveTab('credentials')}
        >
          <Key size={16} /> Credentials ({creds.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'files' ? 'active' : ''}`}
          onClick={() => setActiveTab('files')}
        >
          <FileText size={16} /> Files & PDFs ({project.attachments?.length || 0})
        </button>
        <button
          className={`tab-btn ${activeTab === 'renewals' ? 'active' : ''}`}
          onClick={() => setActiveTab('renewals')}
        >
          <CalendarClock size={16} /> Renewals &amp; Expiry ({project.renewals?.length || 0})
        </button>
        <button
          className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={16} /> Project Details
        </button>
        <button
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={16} /> Update History ({project.updates?.length || 0})
        </button>
      </div>

      {/* TAB 1: CREDENTIALS */}
      {activeTab === 'credentials' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              marginBottom: '1rem',
            }}
          >
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>Key-Value Credentials</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Add API keys, database URLs, tokens, or any key-value pairs and click Save.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowBulkImport(true)}>
                <FileUp size={14} /> Bulk .env Import
              </button>
              <button className="btn btn-secondary btn-sm" onClick={copyAsEnv}>
                <Copy size={14} /> Copy .env
              </button>
              <button className="btn btn-secondary btn-sm" onClick={downloadAsEnv}>
                <Download size={14} /> .env
              </button>
              <button className="btn btn-secondary btn-sm" onClick={downloadAsJson}>
                <Download size={14} /> .json
              </button>
              <button className="btn btn-secondary btn-sm" onClick={handleAddKey}>
                <Plus size={14} /> Add Key-Value
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleSaveCredentials}
                disabled={savingCreds}
              >
                <Save size={14} /> {savingCreds ? 'Saving...' : 'Save All'}
              </button>
            </div>
          </div>

          {creds.length === 0 ? (
            <div className="empty-state">
              <p style={{ marginBottom: '0.75rem' }}>No credentials added yet.</p>
              <button className="btn btn-primary btn-sm" onClick={handleAddKey}>
                <Plus size={14} /> Add First Key
              </button>
            </div>
          ) : (
            <div>
              {creds.map((cred, idx) => {
                const isShown = revealed[idx] || !cred.isSecret;
                return (
                  <div key={cred._id || idx} className="kv-row">
                    <input
                      type="text"
                      className="mono"
                      placeholder="KEY (e.g. STRIPE_SECRET)"
                      value={cred.key}
                      onChange={(e) => handleCredChange(idx, 'key', e.target.value)}
                    />
                    <input
                      type={isShown ? 'text' : 'password'}
                      className="mono"
                      placeholder="VALUE"
                      value={cred.value}
                      onChange={(e) => handleCredChange(idx, 'value', e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder="Note (e.g. Prod account)"
                      value={cred.note || ''}
                      onChange={(e) => handleCredChange(idx, 'note', e.target.value)}
                    />
                    <div className="kv-actions">
                      <button
                        type="button"
                        className="btn-icon"
                        title={cred.isSecret ? 'Marked as Secret (click to make plain)' : 'Plain text (click to mask)'}
                        onClick={() => handleCredChange(idx, 'isSecret', !cred.isSecret)}
                      >
                        {cred.isSecret ? <Lock size={14} /> : <Unlock size={14} />}
                      </button>
                      {cred.isSecret && (
                        <button
                          type="button"
                          className="btn-icon"
                          title={revealed[idx] ? 'Hide' : 'Reveal'}
                          onClick={() => setRevealed({ ...revealed, [idx]: !revealed[idx] })}
                        >
                          {revealed[idx] ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-icon"
                        title="Copy Value"
                        onClick={() => copyValue(cred.value)}
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        title="Remove Key"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => handleRemoveKey(idx)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FILES & PDFs */}
      {activeTab === 'files' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              marginBottom: '1rem',
            }}
          >
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>Upload PDFs & Project Files</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Upload PDFs, documents, screenshots, config backups, or archives (max 25MB/file).
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Category:</label>
              <select
                value={fileCategory}
                onChange={(e) => setFileCategory(e.target.value)}
                style={{ width: '170px' }}
              >
                <option value="PDF Document">PDF Document</option>
                <option value="Credentials Backup">Credentials Backup</option>
                <option value="Invoice / Contract">Invoice / Contract</option>
                <option value="Screenshot / Media">Screenshot / Media</option>
                <option value="General">General</option>
              </select>
            </div>
          </div>

          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFilesUpload(e.dataTransfer.files);
            }}
          >
            <Upload size={28} style={{ color: 'var(--primary)', marginBottom: '0.5rem' }} />
            <p style={{ fontWeight: 600 }}>
              {uploading ? 'Uploading files...' : 'Click to select files or drag & drop here'}
            </p>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              Supports PDF, DOCX, TXT, JSON, ENV, PNG, JPG, ZIP, and more
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => handleFilesUpload(e.target.files)}
            />
          </div>

          <div className="file-list">
            {(!project.attachments || project.attachments.length === 0) ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '0.5rem' }}>
                No files uploaded to this project yet.
              </p>
            ) : (
              project.attachments.map((att) => {
                const isPreviewable =
                  att.mimeType === 'application/pdf' || att.mimeType.startsWith('image/');
                return (
                  <div key={att._id} className="file-item">
                    <div className="file-info">
                      <FileText size={20} style={{ color: 'var(--info)', flexShrink: 0 }} />
                      <div className="file-info-text">
                        <strong>{att.originalName}</strong>
                        <small>
                          {att.category} • {formatBytes(att.size)} •{' '}
                          {new Date(att.uploadedAt).toLocaleString()}
                        </small>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.45rem' }}>
                      {isPreviewable && (
                        <a
                          href={projectAPI.getFileUrl(projectId, att._id, true)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-sm"
                          style={{ textDecoration: 'none' }}
                        >
                          <ExternalLink size={14} /> Preview
                        </a>
                      )}
                      <a
                        href={projectAPI.getFileUrl(projectId, att._id, false)}
                        className="btn btn-secondary btn-sm"
                        style={{ textDecoration: 'none' }}
                      >
                        <Download size={14} /> Download
                      </a>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteFile(att._id, att.originalName)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB: RENEWALS & EXPIRY */}
      {activeTab === 'renewals' && (
        <div className="card">
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.05rem', color: 'var(--navy)' }}>
              Domain, SSL, Hosting &amp; API Key Expiry Tracker
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Items expiring within 30 days automatically show a warning badge.
            </p>
          </div>

          <form
            onSubmit={handleAddRenewal}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '0.75rem',
              padding: '1rem',
              background: '#f8fafc',
              border: '1px solid var(--border)',
              borderRadius: '10px',
              marginBottom: '1.25rem',
              alignItems: 'end',
            }}
          >
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Item Name</label>
              <input
                type="text"
                placeholder="e.g. ragasoft.co.in"
                value={renewalForm.name}
                onChange={(e) => setRenewalForm({ ...renewalForm, name: e.target.value })}
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Category</label>
              <select
                value={renewalForm.category}
                onChange={(e) => setRenewalForm({ ...renewalForm, category: e.target.value })}
              >
                <option value="Domain">Domain</option>
                <option value="SSL">SSL</option>
                <option value="Hosting">Hosting</option>
                <option value="API Key">API Key</option>
                <option value="Subscription">Subscription</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Expiry Date</label>
              <input
                type="date"
                value={renewalForm.expiryDate}
                onChange={(e) => setRenewalForm({ ...renewalForm, expiryDate: e.target.value })}
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Provider (optional)</label>
              <input
                type="text"
                placeholder="e.g. GoDaddy, AWS"
                value={renewalForm.provider}
                onChange={(e) => setRenewalForm({ ...renewalForm, provider: e.target.value })}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Note (optional)</label>
              <input
                type="text"
                placeholder="Auto-renew off"
                value={renewalForm.note}
                onChange={(e) => setRenewalForm({ ...renewalForm, note: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={addingRenewal}>
              <Plus size={15} /> {addingRenewal ? 'Adding...' : 'Add Renewal'}
            </button>
          </form>

          {(!project.renewals || project.renewals.length === 0) ? (
            <div className="empty-state">
              No expiry dates tracked yet. Add a Domain, SSL, Hosting, or API key above.
            </div>
          ) : (
            <div className="file-list" style={{ marginTop: 0 }}>
              {[...project.renewals]
                .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate))
                .map((item) => {
                  const statusInfo = getRenewalStatus(item.expiryDate);
                  return (
                    <div key={item._id} className="file-item">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <strong style={{ color: 'var(--navy)' }}>{item.name}</strong>
                          <span className="badge badge-user">{item.category}</span>
                          <span className={`badge ${statusInfo.className}`}>
                            {statusInfo.isAlert && <AlertTriangle size={12} />} {statusInfo.label}
                          </span>
                        </div>
                        <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '0.2rem' }}>
                          Expires: {new Date(item.expiryDate).toLocaleDateString()}
                          {item.provider ? ` • Provider: ${item.provider}` : ''}
                          {item.note ? ` • ${item.note}` : ''}
                        </small>
                      </div>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteRenewal(item._id, item.name)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PROJECT SETTINGS */}
      {activeTab === 'settings' && (
        <div className="card" style={{ maxWidth: '680px' }}>
          <h3 style={{ fontSize: '1.05rem', marginBottom: '1rem' }}>Update Project Details</h3>
          <form onSubmit={handleSaveSettings}>
            <div className="form-group">
              <label>Project Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
              <div className="form-group">
                <label>Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="In Progress">In Progress</option>
                  <option value="Live">Live</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <div className="form-group">
                <label>Environment</label>
                <select value={environment} onChange={(e) => setEnvironment(e.target.value)}>
                  <option value="Development">Development</option>
                  <option value="Staging">Staging</option>
                  <option value="Production">Production</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div style={{ margin: '1.15rem 0 0.75rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
              <h4 style={{ fontSize: '0.95rem', color: 'var(--navy)', marginBottom: '0.75rem' }}>
                Important Links
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Live URL</label>
                  <input
                    type="url"
                    placeholder="https://app.example.com"
                    value={links.liveUrl}
                    onChange={(e) => setLinks({ ...links, liveUrl: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Staging URL</label>
                  <input
                    type="url"
                    placeholder="https://staging.example.com"
                    value={links.stagingUrl}
                    onChange={(e) => setLinks({ ...links, stagingUrl: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>GitHub Repo</label>
                  <input
                    type="url"
                    placeholder="https://github.com/org/repo"
                    value={links.githubUrl}
                    onChange={(e) => setLinks({ ...links, githubUrl: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Figma Link</label>
                  <input
                    type="url"
                    placeholder="https://figma.com/file/..."
                    value={links.figmaUrl}
                    onChange={(e) => setLinks({ ...links, figmaUrl: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>API Docs URL</label>
                  <input
                    type="url"
                    placeholder="https://api.example.com/docs"
                    value={links.apiDocsUrl}
                    onChange={(e) => setLinks({ ...links, apiDocsUrl: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="form-group">
              <label>Update Note (optional, saved to history)</label>
              <input
                type="text"
                placeholder="e.g. Rotated production API keys"
                value={updateNote}
                onChange={(e) => setUpdateNote(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={savingMeta}>
              <Save size={15} /> {savingMeta ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: UPDATE HISTORY */}
      {activeTab === 'history' && (
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: '1rem' }}>Update Activity Log</h3>
          {(!project.updates || project.updates.length === 0) ? (
            <p style={{ color: 'var(--text-muted)' }}>No activity recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {project.updates.map((u, idx) => (
                <div
                  key={u._id || idx}
                  style={{
                    padding: '0.75rem 1rem',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border)',
                    borderRadius: '9px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                  }}
                >
                  <div>
                    <span className="badge badge-user" style={{ marginRight: '0.5rem' }}>
                      {u.action}
                    </span>
                    <span style={{ fontSize: '0.9rem' }}>{u.message}</span>
                  </div>
                  <small style={{ color: 'var(--text-muted)' }}>
                    by {u.updatedByName || 'User'} • {new Date(u.createdAt).toLocaleString()}
                  </small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showBulkImport && (
        <div className="modal-backdrop" onClick={() => setShowBulkImport(false)}>
          <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Bulk .env Import</h3>
              <button className="btn-icon" onClick={() => setShowBulkImport(false)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.85rem' }}>
              Paste your <span className="mono">.env</span> contents below. Comments (<span className="mono">#</span>) and blank lines are skipped automatically.
            </p>
            <form onSubmit={handleBulkImport}>
              <div className="form-group">
                <label>Paste .env Key-Value Pairs</label>
                <textarea
                  rows={9}
                  className="mono"
                  placeholder={'PORT=5000\nMONGO_URI=mongodb://localhost:27017/mydb\nJWT_SECRET=super_secret_key'}
                  value={bulkEnvText}
                  onChange={(e) => setBulkEnvText(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', marginBottom: '1rem', fontSize: '0.86rem' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={bulkOverwrite}
                    onChange={(e) => setBulkOverwrite(e.target.checked)}
                    style={{ width: 'auto' }}
                  />
                  Update existing keys if already present
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={bulkAsSecret}
                    onChange={(e) => setBulkAsSecret(e.target.checked)}
                    style={{ width: 'auto' }}
                  />
                  Mask imported values as secret
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--cyan-dark)', fontWeight: 600 }}>
                  Detected {parseEnvLines(bulkEnvText).length} key-value pair(s)
                </span>
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowBulkImport(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={importingBulk}>
                    <FileUp size={15} /> {importingBulk ? 'Importing...' : 'Import & Save'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmState && (
        <div className="modal-backdrop" onClick={() => setConfirmState(null)}>
          <div className="modal" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{confirmState.title}</h3>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginBottom: '1.35rem' }}>
              {confirmState.message}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button className="btn btn-secondary" onClick={() => setConfirmState(null)}>
                Cancel
              </button>
              <button
                className="btn btn-danger"
                onClick={async () => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  await fn();
                }}
              >
                <Trash2 size={15} /> Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
