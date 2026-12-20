const express = require('express');
const Provider = require('../models/Provider');
const User = require('../models/User');
const ServiceRequest = require('../models/ServiceRequest');
const Review = require('../models/Review');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// All admin routes require auth + admin role
router.use(protect, authorize('admin'));

// GET /api/admin/stats - dashboard overview numbers
router.get('/stats', async (req, res) => {
  try {
    const [totalUsers, totalCustomers, totalProviders, verifiedProviders, totalRequests, completedRequests, totalReviews] =
      await Promise.all([
        User.countDocuments(),
        User.countDocuments({ role: 'customer' }),
        User.countDocuments({ role: 'provider' }),
        Provider.countDocuments({ isVerified: true }),
        ServiceRequest.countDocuments(),
        ServiceRequest.countDocuments({ status: 'completed' }),
        Review.countDocuments(),
      ]);

    // Top categories by request volume
    const topCategories = await ServiceRequest.aggregate([
      { $lookup: { from: 'providers', localField: 'provider', foreignField: '_id', as: 'providerInfo' } },
      { $unwind: '$providerInfo' },
      { $group: { _id: '$providerInfo.serviceCategory', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalCustomers,
        totalProviders,
        verifiedProviders,
        unverifiedProviders: totalProviders - verifiedProviders,
        totalRequests,
        completedRequests,
        totalReviews,
        topCategories,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/admin/providers - list all providers (for verification queue)
router.get('/providers', async (req, res) => {
  try {
    const { verified } = req.query;
    const filter = {};
    if (verified !== undefined) filter.isVerified = verified === 'true';

    const providers = await Provider.find(filter).populate('user', 'name email phone').sort({ createdAt: -1 });
    res.json({ success: true, count: providers.length, providers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/admin/providers/:id/verify - approve/verify a provider
router.patch('/providers/:id/verify', async (req, res) => {
  try {
    const provider = await Provider.findById(req.params.id);
    if (!provider) return res.status(404).json({ success: false, message: 'Provider not found' });

    provider.isVerified = req.body.isVerified !== undefined ? req.body.isVerified : true;
    await provider.save();
    res.json({ success: true, provider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/admin/users - list/moderate users
router.get('/users', async (req, res) => {
  try {
    const { role } = req.query;
    const filter = {};
    if (role) filter.role = role;
    const users = await User.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/admin/users/:id/deactivate - suspend a user account
router.patch('/users/:id/deactivate', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    user.isActive = req.body.isActive !== undefined ? req.body.isActive : false;
    await user.save();
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/admin/requests - view all requests across the platform
router.get('/requests', async (req, res) => {
  try {
    const requests = await ServiceRequest.find()
      .populate('customer', 'name phone')
      .populate({ path: 'provider', populate: { path: 'user', select: 'name phone' } })
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, count: requests.length, requests });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
