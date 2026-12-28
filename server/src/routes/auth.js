const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Simple in-memory rate limiter for login brute-force protection
const loginAttempts = new Map();
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 15;

const rateLimitLogin = (req, res, next) => {
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(ip);

  if (!entry || now - entry.start > WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, start: now });
    return next();
  }

  if (entry.count >= MAX_ATTEMPTS) {
    return res.status(429).json({
      message: 'Too many login attempts. Please wait 15 minutes and try again.',
    });
  }

  entry.count += 1;
  return next();
};

const generateToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '12h' });

const parseUserAgent = (ua = '') => {
  let browser = 'Unknown Browser';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/curl/i.test(ua)) browser = 'cURL';

  let os = 'Unknown OS';
  if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return { browser, os };
};

const handleLogin = (requiredPortal) => async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account is disabled. Please contact Admin.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (requiredPortal === 'admin' && user.role !== 'admin') {
      return res.status(403).json({
        message: 'Access denied. Only Admin accounts can sign in here.',
      });
    }

    if (requiredPortal === 'employee' && user.role === 'admin') {
      return res.status(403).json({
        message: 'Access denied. Please use an employee account.',
      });
    }

    // Reset rate limit counter on successful login
    const ip =
      req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
      req.ip ||
      req.connection?.remoteAddress ||
      'unknown';
    loginAttempts.delete(ip);

    const { browser, os } = parseUserAgent(req.headers['user-agent'] || '');
    const now = new Date();
    user.lastLoginAt = now;
    user.loginHistory = [
      {
        ip,
        browser,
        os,
        portal: requiredPortal,
        loggedInAt: now,
      },
      ...(user.loginHistory || []),
    ].slice(0, 20);
    await user.save();

    const token = generateToken(user._id, user.role);
    res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error during login' });
  }
};

// POST /api/auth/login (Employee Login)
router.post('/login', rateLimitLogin, handleLogin('employee'));

// POST /api/auth/admin/login (Admin Login)
router.post('/admin/login', rateLimitLogin, handleLogin('admin'));

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({
    user: {
      _id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      isActive: req.user.isActive,
      lastLoginAt: req.user.lastLoginAt,
      createdAt: req.user.createdAt,
    },
  });
});

// GET /api/auth/sessions
router.get('/sessions', protect, async (req, res) => {
  res.json({
    lastLoginAt: req.user.lastLoginAt,
    loginHistory: req.user.loginHistory || [],
  });
});

// PATCH /api/auth/profile
router.patch('/profile', protect, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Name cannot be empty' });
    }

    req.user.name = name.trim();
    await req.user.save();

    res.json({
      message: 'Profile updated successfully',
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        isActive: req.user.isActive,
        createdAt: req.user.createdAt,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update profile' });
  }
});

// PATCH /api/auth/change-password
router.patch('/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }

    if (newPassword.trim().length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({ message: 'New password must be different from current password' });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    user.password = newPassword.trim();
    await user.save();

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to change password' });
  }
});

module.exports = router;
