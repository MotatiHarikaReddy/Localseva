const express = require('express');
const { body, validationResult } = require('express-validator');
const Provider = require('../models/Provider');
const ServiceRequest = require('../models/ServiceRequest');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { notifyRequestStatus } = require('../utils/whatsapp');

const router = express.Router();

// GET /api/provider/me - own provider profile
router.get('/me', protect, authorize('provider'), async (req, res) => {
  try {
    const provider = await Provider.findOne({ user: req.user._id }).populate('user', 'name email phone');
    if (!provider) return res.status(404).json({ success: false, message: 'Provider profile not found' });
    res.json({ success: true, provider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/provider/me - update own profile
router.put('/me', protect, authorize('provider'), async (req, res) => {
  try {
    const provider = await Provider.findOne({ user: req.user._id });
    if (!provider) return res.status(404).json({ success: false, message: 'Provider profile not found' });

    const { bio, priceRange, yearsOfExperience, isAvailable, location } = req.body;
    if (bio !== undefined) provider.bio = bio;
    if (priceRange !== undefined) provider.priceRange = priceRange;
    if (yearsOfExperience !== undefined) provider.yearsOfExperience = yearsOfExperience;
    if (isAvailable !== undefined) provider.isAvailable = isAvailable;
    if (location !== undefined) provider.location = { ...provider.location.toObject(), ...location };

    await provider.save();
    res.json({ success: true, provider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/provider/requests - incoming requests for this provider
router.get('/requests', protect, authorize('provider'), async (req, res) => {
  try {
    const provider = await Provider.findOne({ user: req.user._id });
    if (!provider) return res.status(404).json({ success: false, message: 'Provider profile not found' });

    const { status } = req.query;
    const filter = { provider: provider._id };
    if (status) filter.status = status;

    const requests = await ServiceRequest.find(filter)
      .populate('customer', 'name phone')
      .sort({ createdAt: -1 });

    res.json({ success: true, requests });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/provider/requests/:id/status - accept/reject/complete a request
// This is the key route: changing status fires a WhatsApp notification to the customer.
router.patch(
  '/requests/:id/status',
  protect,
  authorize('provider'),
  [body('status').isIn(['accepted', 'rejected', 'completed']).withMessage('Invalid status')],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { status } = req.body;
      const provider = await Provider.findOne({ user: req.user._id });
      if (!provider) return res.status(404).json({ success: false, message: 'Provider profile not found' });

      const request = await ServiceRequest.findById(req.params.id).populate('customer', 'name phone');
      if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

      if (request.provider.toString() !== provider._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not your request' });
      }

      // Basic state machine: pending -> accepted/rejected, accepted -> completed
      const validTransitions = {
        pending: ['accepted', 'rejected'],
        accepted: ['completed'],
      };
      if (!validTransitions[request.status] || !validTransitions[request.status].includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Cannot move request from '${request.status}' to '${status}'`,
        });
      }

      request.status = status;
      request.statusHistory.push({ status });
      if (status === 'completed') {
        request.completedAt = new Date();
        provider.totalJobsCompleted += 1;
        await provider.save();
      }
      await request.save();

      // Fire WhatsApp notification (non-blocking on failure - logged inside the util)
      const providerUser = await User.findById(req.user._id);
      notifyRequestStatus(request.customer.phone, providerUser.name, status);

      res.json({ success: true, request });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

module.exports = router;
