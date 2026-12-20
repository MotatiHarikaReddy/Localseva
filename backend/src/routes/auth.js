const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Provider = require('../models/Provider');
const generateToken = require('../utils/generateToken');

const router = express.Router();

// POST /api/auth/register
router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('phone')
      .matches(/^\+\d{10,15}$/)
      .withMessage('Phone must include country code, e.g. +919618882927'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(['customer', 'provider']).withMessage('Role must be customer or provider'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { name, email, phone, password, role, serviceCategory, city, area } = req.body;

      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }

      const user = await User.create({ name, email, phone, password, role });

      // If registering as a provider, also create their Provider profile
      if (role === 'provider') {
        if (!serviceCategory || !city) {
          // roll back the created user so we don't leave orphaned accounts
          await User.findByIdAndDelete(user._id);
          return res.status(400).json({
            success: false,
            message: 'serviceCategory and city are required for provider registration',
          });
        }
        await Provider.create({
          user: user._id,
          serviceCategory,
          location: { city, area: area || '' },
        });
      }

      const token = generateToken(user._id, user.role);
      res.status(201).json({ success: true, token, user });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email });

      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }
      if (!user.isActive) {
        return res.status(403).json({ success: false, message: 'Account is deactivated' });
      }

      const token = generateToken(user._id, user.role);
      res.json({ success: true, token, user });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

module.exports = router;
