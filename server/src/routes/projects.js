const express = require('express');
const fs = require('fs');
const path = require('path');
const Project = require('../models/Project');
const { protect } = require('../middleware/auth');
const { upload, uploadDir } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

const getOwnerId = (owner) => (owner && owner._id ? owner._id : owner);

const canAccessProject = (project, user) =>
  user.role === 'admin' ||
  user.role === 'project_manager' ||
  String(getOwnerId(project.owner)) === String(user._id);

// GET /api/projects
router.get('/', async (req, res) => {
  try {
    const { search, environment, status, all } = req.query;
    const filter = {};

    if (!((req.user.role === 'admin' || req.user.role === 'project_manager') && all === 'true')) {
      filter.owner = req.user._id;
    }

    if (environment && environment !== 'All') {
      filter.environment = environment;
    }

    if (status && status !== 'All') {
      filter.status = status;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ title: regex }, { description: regex }];
    }

    const projects = await Project.find(filter)
      .populate('owner', 'name email')
      .sort({ updatedAt: -1 });

    res.json({ projects });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch projects', error: err.message });
  }
});

// POST /api/projects
router.post('/', async (req, res) => {
  try {
    const {
      title,
      description = '',
      environment = 'Development',
      status = 'In Progress',
      links = {},
      credentials = [],
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Project title is required' });
    }

    const sanitizedCreds = Array.isArray(credentials)
      ? credentials
          .filter((c) => c && c.key && String(c.key).trim() !== '')
          .map((c) => ({
            key: String(c.key).trim(),
            value: c.value !== undefined ? String(c.value) : '',
            isSecret: c.isSecret !== undefined ? Boolean(c.isSecret) : true,
            note: c.note ? String(c.note).trim() : '',
            updatedAt: new Date(),
          }))
      : [];

    const sanitizeLinks = (l = {}) => ({
      liveUrl: l.liveUrl ? String(l.liveUrl).trim() : '',
      stagingUrl: l.stagingUrl ? String(l.stagingUrl).trim() : '',
      githubUrl: l.githubUrl ? String(l.githubUrl).trim() : '',
      figmaUrl: l.figmaUrl ? String(l.figmaUrl).trim() : '',
      apiDocsUrl: l.apiDocsUrl ? String(l.apiDocsUrl).trim() : '',
    });

    const project = await Project.create({
      title: title.trim(),
      description: description.trim(),
      environment,
      status,
      links: sanitizeLinks(links),
      owner: req.user._id,
      credentials: sanitizedCreds,
      updates: [
        {
          action: 'CREATED',
          message: `Project "${title.trim()}" created with ${sanitizedCreds.length} credential(s)`,
          updatedBy: req.user._id,
          updatedByName: req.user.name,
        },
      ],
    });

    await project.populate('owner', 'name email');
    res.status(201).json({ message: 'Project created successfully', project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to create project', error: err.message });
  }
});

// GET /api/projects/:id
router.get('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id).populate('owner', 'name email');
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    if (!canAccessProject(project, req.user)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    res.json({ project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load project', error: err.message });
  }
});

// PUT /api/projects/:id
router.put('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    if (!canAccessProject(project, req.user)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { title, description, environment, status, links, credentials, updateNote } = req.body;
    const changes = [];

    if (title !== undefined && title.trim() && title.trim() !== project.title) {
      project.title = title.trim();
      changes.push('title');
    }
    if (description !== undefined && description.trim() !== project.description) {
      project.description = description.trim();
      changes.push('description');
    }
    if (environment !== undefined && environment !== project.environment) {
      project.environment = environment;
      changes.push('environment');
    }
    if (status !== undefined && status !== project.status) {
      project.status = status;
      changes.push(`status (${status})`);
    }
    if (links && typeof links === 'object') {
      project.links = {
        liveUrl: links.liveUrl !== undefined ? String(links.liveUrl).trim() : project.links?.liveUrl || '',
        stagingUrl: links.stagingUrl !== undefined ? String(links.stagingUrl).trim() : project.links?.stagingUrl || '',
        githubUrl: links.githubUrl !== undefined ? String(links.githubUrl).trim() : project.links?.githubUrl || '',
        figmaUrl: links.figmaUrl !== undefined ? String(links.figmaUrl).trim() : project.links?.figmaUrl || '',
        apiDocsUrl: links.apiDocsUrl !== undefined ? String(links.apiDocsUrl).trim() : project.links?.apiDocsUrl || '',
      };
      changes.push('important links');
    }
    if (Array.isArray(credentials)) {
      project.credentials = credentials
        .filter((c) => c && c.key && String(c.key).trim() !== '')
        .map((c) => ({
          _id: c._id || undefined,
          key: String(c.key).trim(),
          value: c.value !== undefined ? String(c.value) : '',
          isSecret: c.isSecret !== undefined ? Boolean(c.isSecret) : true,
          note: c.note ? String(c.note).trim() : '',
          updatedAt: new Date(),
        }));
      changes.push(`credentials (${project.credentials.length} keys)`);
    }

    const logMsg =
      updateNote && updateNote.trim()
        ? updateNote.trim()
        : changes.length > 0
        ? `Updated ${changes.join(', ')}`
        : 'Saved project details';

    project.updates.unshift({
      action: 'UPDATED',
      message: logMsg,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
    });

    await project.save();
    await project.populate('owner', 'name email');

    res.json({ message: 'Project updated successfully', project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update project', error: err.message });
  }
});

// DELETE /api/projects/:id
router.delete('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    if (!canAccessProject(project, req.user)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    for (const att of project.attachments) {
      const filePath = path.join(uploadDir, att.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await Project.findByIdAndDelete(project._id);
    res.json({ message: 'Project deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete project', error: err.message });
  }
});

// POST /api/projects/:id/credentials
router.post('/:id/credentials', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (!canAccessProject(project, req.user)) return res.status(403).json({ message: 'Access denied' });

    const { key, value = '', isSecret = true, note = '' } = req.body;
    if (!key || !String(key).trim()) {
      return res.status(400).json({ message: 'Key is required' });
    }

    project.credentials.push({
      key: String(key).trim(),
      value: String(value),
      isSecret: Boolean(isSecret),
      note: String(note).trim(),
      updatedAt: new Date(),
    });

    project.updates.unshift({
      action: 'CREDENTIAL_ADDED',
      message: `Added key "${String(key).trim()}"`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
    });

    await project.save();
    await project.populate('owner', 'name email');
    res.status(201).json({ message: 'Credential added', project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to add credential', error: err.message });
  }
});

// PUT /api/projects/:id/credentials/:credId
router.put('/:id/credentials/:credId', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (!canAccessProject(project, req.user)) return res.status(403).json({ message: 'Access denied' });

    const cred = project.credentials.id(req.params.credId);
    if (!cred) return res.status(404).json({ message: 'Credential not found' });

    const { key, value, isSecret, note } = req.body;
    if (key !== undefined && String(key).trim()) cred.key = String(key).trim();
    if (value !== undefined) cred.value = String(value);
    if (isSecret !== undefined) cred.isSecret = Boolean(isSecret);
    if (note !== undefined) cred.note = String(note).trim();
    cred.updatedAt = new Date();

    project.updates.unshift({
      action: 'CREDENTIAL_UPDATED',
      message: `Updated key "${cred.key}"`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
    });

    await project.save();
    await project.populate('owner', 'name email');
    res.json({ message: 'Credential updated', project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update credential', error: err.message });
  }
});

// DELETE /api/projects/:id/credentials/:credId
router.delete('/:id/credentials/:credId', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (!canAccessProject(project, req.user)) return res.status(403).json({ message: 'Access denied' });

    const cred = project.credentials.id(req.params.credId);
    if (!cred) return res.status(404).json({ message: 'Credential not found' });

    const removedKey = cred.key;
    cred.deleteOne();

    project.updates.unshift({
      action: 'CREDENTIAL_DELETED',
      message: `Removed key "${removedKey}"`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
    });

    await project.save();
    await project.populate('owner', 'name email');
    res.json({ message: 'Credential deleted', project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete credential', error: err.message });
  }
});

// POST /api/projects/:id/files (upload one or multiple files: PDF, images, docs, etc.)
router.post('/:id/files', upload.array('files', 10), async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    if (!canAccessProject(project, req.user)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded' });
    }

    const category = req.body.category ? String(req.body.category).trim() : 'General';
    const uploadedNames = [];

    for (const file of req.files) {
      project.attachments.push({
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        category,
        uploadedBy: req.user._id,
        uploadedAt: new Date(),
      });
      uploadedNames.push(file.originalname);
    }

    project.updates.unshift({
      action: 'FILES_UPLOADED',
      message: `Uploaded ${uploadedNames.length} file(s): ${uploadedNames.join(', ')}`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
    });

    await project.save();
    await project.populate('owner', 'name email');
    res.status(201).json({ message: 'Files uploaded successfully', project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to upload files', error: err.message });
  }
});

// GET /api/projects/:id/files/:fileId
router.get('/:id/files/:fileId', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (!canAccessProject(project, req.user)) return res.status(403).json({ message: 'Access denied' });

    const att = project.attachments.id(req.params.fileId);
    if (!att) return res.status(404).json({ message: 'File not found' });

    const safeFilename = path.basename(att.filename);
    const filePath = path.resolve(uploadDir, safeFilename);
    if (!filePath.startsWith(path.resolve(uploadDir)) || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File missing on server' });
    }

    if (req.query.inline === 'true') {
      res.setHeader('Content-Type', att.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(att.originalName)}"`);
      return res.sendFile(filePath);
    }

    return res.download(filePath, att.originalName);
  } catch (err) {
    res.status(500).json({ message: 'Failed to retrieve file', error: err.message });
  }
});

// DELETE /api/projects/:id/files/:fileId
router.delete('/:id/files/:fileId', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (!canAccessProject(project, req.user)) return res.status(403).json({ message: 'Access denied' });

    const att = project.attachments.id(req.params.fileId);
    if (!att) return res.status(404).json({ message: 'File not found' });

    const safeFilename = path.basename(att.filename);
    const filePath = path.resolve(uploadDir, safeFilename);
    if (filePath.startsWith(path.resolve(uploadDir)) && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    const removedName = att.originalName;
    att.deleteOne();

    project.updates.unshift({
      action: 'FILE_DELETED',
      message: `Deleted file "${removedName}"`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
    });

    await project.save();
    await project.populate('owner', 'name email');
    res.json({ message: 'File deleted successfully', project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete file', error: err.message });
  }
});

// POST /api/projects/:id/renewals
router.post('/:id/renewals', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (!canAccessProject(project, req.user)) return res.status(403).json({ message: 'Access denied' });

    const { name, category = 'Domain', expiryDate, provider = '', note = '' } = req.body;
    if (!name || !String(name).trim() || !expiryDate) {
      return res.status(400).json({ message: 'Name and expiry date are required' });
    }

    const parsedDate = new Date(expiryDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: 'Invalid expiry date' });
    }

    project.renewals.push({
      name: String(name).trim(),
      category,
      expiryDate: parsedDate,
      provider: String(provider).trim(),
      note: String(note).trim(),
      updatedAt: new Date(),
    });

    project.updates.unshift({
      action: 'RENEWAL_ADDED',
      message: `Added ${category} renewal "${String(name).trim()}" (expires ${parsedDate.toLocaleDateString()})`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
    });

    await project.save();
    await project.populate('owner', 'name email');
    res.status(201).json({ message: 'Renewal item added', project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to add renewal', error: err.message });
  }
});

// DELETE /api/projects/:id/renewals/:renewalId
router.delete('/:id/renewals/:renewalId', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (!canAccessProject(project, req.user)) return res.status(403).json({ message: 'Access denied' });

    const item = project.renewals.id(req.params.renewalId);
    if (!item) return res.status(404).json({ message: 'Renewal item not found' });

    const removedName = item.name;
    item.deleteOne();

    project.updates.unshift({
      action: 'RENEWAL_DELETED',
      message: `Removed renewal "${removedName}"`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
    });

    await project.save();
    await project.populate('owner', 'name email');
    res.json({ message: 'Renewal item deleted', project });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete renewal', error: err.message });
  }
});

module.exports = router;
