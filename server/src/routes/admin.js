const express = require('express');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Project = require('../models/Project');
const { protect, adminOnly } = require('../middleware/auth');
const { uploadDir } = require('../middleware/upload');

const router = express.Router();

router.use(protect, adminOnly);

const ALLOWED_ROLES = [
  'admin',
  'project_manager',
  'team_lead',
  'software_developer',
  'app_developer',
  'backend_developer',
  'frontend_developer',
  'full_stack_developer',
  'figma_designer',
  'ui_ux_designer',
  'devops',
  'qa',
  'developer',
  'designer',
  'client',
  'user',
];

// GET /api/admin/stats
router.get('/stats', async (req, res) => {
  try {
    const [totalUsers, activeUsers, projects] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      Project.find({}, 'credentials attachments renewals'),
    ]);

    let totalCredentials = 0;
    let totalFiles = 0;
    let expiringSoon = 0;
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    for (const p of projects) {
      totalCredentials += p.credentials.length;
      totalFiles += p.attachments.length;
      for (const r of p.renewals || []) {
        if (new Date(r.expiryDate) <= thirtyDaysFromNow) {
          expiringSoon += 1;
        }
      }
    }

    res.json({
      totalUsers,
      activeUsers,
      totalProjects: projects.length,
      totalCredentials,
      totalFiles,
      expiringSoon,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load stats', error: err.message });
  }
});

// GET /api/admin/search?q=...
router.get('/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) {
      return res.json({ projects: [], credentials: [], files: [], users: [] });
    }

    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const [allProjects, matchedUsers] = await Promise.all([
      Project.find().populate('owner', 'name email').lean(),
      User.find({ $or: [{ name: regex }, { email: regex }, { role: regex }] })
        .select('name email role isActive')
        .limit(20)
        .lean(),
    ]);

    const matchedProjects = [];
    const matchedCredentials = [];
    const matchedFiles = [];

    for (const proj of allProjects) {
      const ownerName = proj.owner?.name || 'Unknown';
      const ownerEmail = proj.owner?.email || '';

      if (regex.test(proj.title) || regex.test(proj.description || '') || regex.test(proj.environment || '')) {
        matchedProjects.push({
          _id: proj._id,
          title: proj.title,
          environment: proj.environment,
          ownerName,
          ownerEmail,
          updatedAt: proj.updatedAt,
        });
      }

      for (const cred of proj.credentials || []) {
        if (regex.test(cred.key) || regex.test(cred.note || '')) {
          matchedCredentials.push({
            projectId: proj._id,
            projectTitle: proj.title,
            key: cred.key,
            note: cred.note || '',
            isSecret: cred.isSecret,
            updatedAt: cred.updatedAt,
          });
        }
      }

      for (const att of proj.attachments || []) {
        if (regex.test(att.originalName) || regex.test(att.category || '')) {
          matchedFiles.push({
            projectId: proj._id,
            projectTitle: proj.title,
            fileId: att._id,
            originalName: att.originalName,
            category: att.category || 'General',
            size: att.size,
            uploadedAt: att.uploadedAt,
          });
        }
      }
    }

    res.json({
      projects: matchedProjects.slice(0, 25),
      credentials: matchedCredentials.slice(0, 35),
      files: matchedFiles.slice(0, 25),
      users: matchedUsers,
    });
  } catch (err) {
    res.status(500).json({ message: 'Global search failed', error: err.message });
  }
});

// GET /api/admin/activity
router.get('/activity', async (req, res) => {
  try {
    const { action = 'All', search = '', limit = 100 } = req.query;
    const maxItems = Math.min(Number(limit) || 100, 300);
    const searchLower = search.trim().toLowerCase();

    const projects = await Project.find({}, 'title owner updates')
      .populate('owner', 'name email')
      .lean();

    const logs = [];
    for (const proj of projects) {
      for (const u of proj.updates || []) {
        if (action !== 'All' && u.action !== action) continue;
        const item = {
          _id: u._id,
          projectId: proj._id,
          projectTitle: proj.title,
          ownerName: proj.owner?.name || 'Unknown',
          action: u.action,
          message: u.message,
          updatedByName: u.updatedByName || 'User',
          createdAt: u.createdAt,
        };
        if (
          searchLower &&
          !item.projectTitle.toLowerCase().includes(searchLower) &&
          !item.message.toLowerCase().includes(searchLower) &&
          !item.updatedByName.toLowerCase().includes(searchLower)
        ) {
          continue;
        }
        logs.push(item);
      }
    }

    logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ logs: logs.slice(0, maxItems) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load activity logs', error: err.message });
  }
});

// GET /api/admin/renewals
router.get('/renewals', async (req, res) => {
  try {
    const projects = await Project.find({}, 'title owner renewals')
      .populate('owner', 'name email')
      .lean();

    const items = [];
    for (const proj of projects) {
      for (const r of proj.renewals || []) {
        items.push({
          _id: r._id,
          projectId: proj._id,
          projectTitle: proj.title,
          ownerName: proj.owner?.name || 'Unknown',
          name: r.name,
          category: r.category,
          expiryDate: r.expiryDate,
          provider: r.provider || '',
          note: r.note || '',
        });
      }
    }

    items.sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));
    res.json({ renewals: items });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load renewals', error: err.message });
  }
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    const projectCounts = await Project.aggregate([
      { $group: { _id: '$owner', count: { $sum: 1 } } },
    ]);

    const countMap = {};
    for (const item of projectCounts) {
      countMap[String(item._id)] = item.count;
    }

    const enriched = users.map((u) => ({
      ...u,
      projectCount: countMap[String(u._id)] || 0,
    }));

    res.json({ users: enriched });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch users', error: err.message });
  }
});

// POST /api/admin/users
router.post('/users', async (req, res) => {
  try {
    const { name, email, password, role = 'software_developer', isActive = true } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'A user with this email already exists' });
    }

    const safeRole = ALLOWED_ROLES.includes(role) ? role : 'software_developer';

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: safeRole,
      isActive: Boolean(isActive),
    });

    res.status(201).json({
      message: 'User created successfully',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        projectCount: 0,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to create user', error: err.message });
  }
});

// PATCH /api/admin/users/:id
router.patch('/users/:id', async (req, res) => {
  try {
    const { name, email, password, role, isActive } = req.body;
    const user = await User.findById(req.params.id).select('+password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (name !== undefined) user.name = name.trim();
    if (email !== undefined) {
      const normalized = email.toLowerCase().trim();
      const dup = await User.findOne({ email: normalized, _id: { $ne: user._id } });
      if (dup) {
        return res.status(409).json({ message: 'Email already in use by another user' });
      }
      user.email = normalized;
    }
    if (role !== undefined && ALLOWED_ROLES.includes(role)) {
      user.role = role;
    }
    if (isActive !== undefined) {
      if (String(user._id) === String(req.user._id) && !isActive) {
        return res.status(400).json({ message: 'You cannot disable your own admin account' });
      }
      user.isActive = Boolean(isActive);
    }
    if (password && password.trim().length > 0) {
      if (password.trim().length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters' });
      }
      user.password = password.trim();
    }

    await user.save();

    res.json({
      message: 'User updated successfully',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update user', error: err.message });
  }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Clean up user's projects and uploaded files
    const userProjects = await Project.find({ owner: user._id });
    for (const proj of userProjects) {
      for (const att of proj.attachments) {
        const filePath = path.join(uploadDir, att.filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    }
    await Project.deleteMany({ owner: user._id });
    await User.findByIdAndDelete(user._id);

    res.json({ message: 'User and their projects deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete user', error: err.message });
  }
});

module.exports = router;
