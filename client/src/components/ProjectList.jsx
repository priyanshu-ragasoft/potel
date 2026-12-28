import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Key,
  FileText,
  Clock,
  X,
  Trash2,
  FolderPlus,
  AlertTriangle,
} from 'lucide-react';
import { projectAPI } from '../api';

export default function ProjectList({ currentUser, onSelectProject, notify }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [envFilter, setEnvFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const canViewAll = currentUser.role === 'admin' || currentUser.role === 'project_manager';
  const [showAllForAdmin, setShowAllForAdmin] = useState(canViewAll);

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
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
  const [initialCreds, setInitialCreds] = useState([
    { key: 'API_KEY', value: '', isSecret: true, note: '' },
  ]);
  const [creating, setCreating] = useState(false);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const { data } = await projectAPI.list({
        search: search || undefined,
        environment: envFilter,
        status: statusFilter,
        all: canViewAll && showAllForAdmin ? 'true' : undefined,
      });
      setProjects(data.projects);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to load projects', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, [envFilter, statusFilter, showAllForAdmin]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadProjects();
  };

  const addCredRow = () => {
    setInitialCreds([...initialCreds, { key: '', value: '', isSecret: true, note: '' }]);
  };

  const updateCredRow = (idx, field, val) => {
    const next = [...initialCreds];
    next[idx] = { ...next[idx], [field]: val };
    setInitialCreds(next);
  };

  const removeCredRow = (idx) => {
    setInitialCreds(initialCreds.filter((_, i) => i !== idx));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('Project title is required', 'error');
      return;
    }
    setCreating(true);
    try {
      const { data } = await projectAPI.create({
        title: title.trim(),
        description: description.trim(),
        environment,
        status,
        links,
        credentials: initialCreds.filter((c) => c.key.trim() !== ''),
      });
      notify('Project created!', 'success');
      setShowCreate(false);
      setTitle('');
      setDescription('');
      setEnvironment('Development');
      setStatus('In Progress');
      setLinks({ liveUrl: '', stagingUrl: '', githubUrl: '', figmaUrl: '', apiDocsUrl: '' });
      setInitialCreds([{ key: 'API_KEY', value: '', isSecret: true, note: '' }]);
      onSelectProject(data.project._id);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to create project', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">
            {canViewAll && showAllForAdmin ? 'All Portal Projects' : 'My Projects'}
          </h2>
          <p className="page-subtitle">
            Create projects, store key-value credentials, and upload PDFs or documents
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
          {canViewAll && (
            <button
              className={`btn ${showAllForAdmin ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setShowAllForAdmin(!showAllForAdmin)}
            >
              {showAllForAdmin ? 'All Employee Projects' : 'My Projects Only'}
            </button>
          )}
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <FolderPlus size={17} />
            New Project
          </button>
        </div>
      </div>

      <form onSubmit={handleSearchSubmit} className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search projects by title or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          value={envFilter}
          onChange={(e) => setEnvFilter(e.target.value)}
          style={{ width: '170px' }}
        >
          <option value="All">All Environments</option>
          <option value="Development">Development</option>
          <option value="Staging">Staging</option>
          <option value="Production">Production</option>
          <option value="Other">Other</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ width: '165px' }}
        >
          <option value="All">All Statuses</option>
          <option value="In Progress">In Progress</option>
          <option value="Live">Live</option>
          <option value="Maintenance">Maintenance</option>
          <option value="Completed">Completed</option>
        </select>
        <button type="submit" className="btn btn-secondary">
          Search
        </button>
      </form>

      {loading ? (
        <div className="section-loader">
          <div className="spinner-dark" />
          <span>Loading projects...</span>
        </div>
      ) : projects.length === 0 ? (
        <div className="empty-state">
          <p style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>No projects found yet.</p>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Create Your First Project
          </button>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((proj) => {
            const now = Date.now();
            const thirtyDays = 30 * 24 * 60 * 60 * 1000;
            const expiredCount = (proj.renewals || []).filter(
              (r) => new Date(r.expiryDate).getTime() < now
            ).length;
            const expiringSoonCount = (proj.renewals || []).filter((r) => {
              const t = new Date(r.expiryDate).getTime();
              return t >= now && t <= now + thirtyDays;
            }).length;

            return (
            <div
              key={proj._id}
              className="project-card"
              onClick={() => onSelectProject(proj._id)}
            >
              <div className="project-card-top">
                <h3>{proj.title}</h3>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <span className={`badge badge-status-${(proj.status || 'In Progress').replace(/\s+/g, '-')}`}>
                    {proj.status || 'In Progress'}
                  </span>
                  <span className={`badge badge-env-${proj.environment}`}>{proj.environment}</span>
                </div>
              </div>
              <p className="project-desc">
                {proj.description || 'No description added. Click to manage credentials and files.'}
              </p>
              {(expiredCount > 0 || expiringSoonCount > 0) && (
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {expiredCount > 0 && (
                    <span className="badge badge-expired">
                      <AlertTriangle size={12} /> {expiredCount} Expired
                    </span>
                  )}
                  {expiringSoonCount > 0 && (
                    <span className="badge badge-expiring">
                      <AlertTriangle size={12} /> {expiringSoonCount} Expiring Soon
                    </span>
                  )}
                </div>
              )}
              {canViewAll && showAllForAdmin && proj.owner && (
                <div style={{ fontSize: '0.76rem', color: 'var(--info)' }}>
                  Owner: {proj.owner.name} ({proj.owner.email})
                </div>
              )}
              <div className="project-meta">
                <span>
                  <Key size={14} /> {proj.credentials?.length || 0} Keys
                </span>
                <span>
                  <FileText size={14} /> {proj.attachments?.length || 0} Files
                </span>
                <span style={{ marginLeft: 'auto' }}>
                  <Clock size={14} /> {new Date(proj.updatedAt).toLocaleDateString()}
                </span>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create New Project</h3>
              <button className="btn-icon" onClick={() => setShowCreate(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.85rem' }}>
                <div className="form-group">
                  <label>Project Title</label>
                  <input
                    type="text"
                    placeholder="e.g. E-Commerce Backend"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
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
                  rows={2}
                  placeholder="Short notes about this project..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.65rem', marginBottom: '0.75rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Live URL (optional)</label>
                  <input
                    type="url"
                    placeholder="https://app.example.com"
                    value={links.liveUrl}
                    onChange={(e) => setLinks({ ...links, liveUrl: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Staging URL (optional)</label>
                  <input
                    type="url"
                    placeholder="https://staging.example.com"
                    value={links.stagingUrl}
                    onChange={(e) => setLinks({ ...links, stagingUrl: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>GitHub Repo (optional)</label>
                  <input
                    type="url"
                    placeholder="https://github.com/org/repo"
                    value={links.githubUrl}
                    onChange={(e) => setLinks({ ...links, githubUrl: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Figma Link (optional)</label>
                  <input
                    type="url"
                    placeholder="https://figma.com/file/..."
                    value={links.figmaUrl}
                    onChange={(e) => setLinks({ ...links, figmaUrl: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>API Docs URL (optional)</label>
                  <input
                    type="url"
                    placeholder="https://api.example.com/docs"
                    value={links.apiDocsUrl}
                    onChange={(e) => setLinks({ ...links, apiDocsUrl: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ marginTop: '1rem', marginBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  Initial Credentials (Key & Value)
                </label>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addCredRow}>
                  <Plus size={14} /> Add Key
                </button>
              </div>

              {initialCreds.map((cred, idx) => (
                <div key={idx} className="kv-row">
                  <input
                    type="text"
                    className="mono"
                    placeholder="KEY (e.g. DB_URI)"
                    value={cred.key}
                    onChange={(e) => updateCredRow(idx, 'key', e.target.value)}
                  />
                  <input
                    type="text"
                    className="mono"
                    placeholder="VALUE"
                    value={cred.value}
                    onChange={(e) => updateCredRow(idx, 'value', e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Note (optional)"
                    value={cred.note}
                    onChange={(e) => updateCredRow(idx, 'note', e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => removeCredRow(idx)}
                    title="Remove row"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1.25rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
