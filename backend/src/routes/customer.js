const express = require('express');
const { body, validationResult } = require('express-validator');
const Provider = require('../models/Provider');
const ServiceRequest = require('../models/ServiceRequest');
const Review = require('../models/Review');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/customer/providers?category=&city=&available=true
// Public search/filter - no auth required so judges can browse without logging in
router.get('/providers', async (req, res) => {
  try {
    const { category, city, available } = req.query;
    const filter = { isVerified: true };
    if (category) filter.serviceCategory = category;
    if (city) filter['location.city'] = new RegExp(city, 'i');
    if (available === 'true') filter.isAvailable = true;

    const providers = await Provider.find(filter)
      .populate('user', 'name phone email')
      .sort({ avgRating: -1 });

    res.json({ success: true, count: providers.length, providers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/customer/providers/:id - single provider profile with reviews
router.get('/providers/:id', async (req, res) => {
  try {
    const provider = await Provider.findById(req.params.id).populate('user', 'name phone email');
    if (!provider) return res.status(404).json({ success: false, message: 'Provider not found' });

    const reviews = await Review.find({ provider: provider._id })
      .populate('customer', 'name')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ success: true, provider, reviews });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/customer/requests - send a service request to a provider
router.post(
  '/requests',
  protect,
  authorize('customer'),
  [
    body('providerId').notEmpty().withMessage('providerId is required'),
    body('description').trim().notEmpty().withMessage('Description is required'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { providerId, description, preferredDate } = req.body;
      const provider = await Provider.findById(providerId);
      if (!provider) return res.status(404).json({ success: false, message: 'Provider not found' });

      const request = await ServiceRequest.create({
        customer: req.user._id,
        provider: providerId,
        description,
        preferredDate,
        statusHistory: [{ status: 'pending' }],
      });

      res.status(201).json({ success: true, request });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

// GET /api/customer/requests - customer's own requests
router.get('/requests', protect, authorize('customer'), async (req, res) => {
  try {
    const requests = await ServiceRequest.find({ customer: req.user._id })
      .populate({ path: 'provider', populate: { path: 'user', select: 'name phone' } })
      .sort({ createdAt: -1 });
    res.json({ success: true, requests });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/customer/reviews - leave a review for a completed request
router.post(
  '/reviews',
  protect,
  authorize('customer'),
  [
    body('requestId').notEmpty(),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1-5'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { requestId, rating, comment } = req.body;
      const request = await ServiceRequest.findById(requestId);

      if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
      if (request.customer.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not your request' });
      }
      if (request.status !== 'completed') {
        return res.status(400).json({ success: false, message: 'Can only review completed requests' });
      }

      const existing = await Review.findOne({ request: requestId });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Already reviewed this request' });
      }

      const review = await Review.create({
        request: requestId,
        customer: req.user._id,
        provider: request.provider,
        rating,
        comment: comment || '',
      });

      // Recalculate provider's average rating
      const provider = await Provider.findById(request.provider);
      const allReviews = await Review.find({ provider: provider._id });
      const avg = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;
      provider.avgRating = Math.round(avg * 10) / 10;
      provider.totalReviews = allReviews.length;
      await provider.save();

      res.status(201).json({ success: true, review });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

module.exports = router;
