const mongoose = require('mongoose');

const providerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    serviceCategory: {
      type: String,
      required: true,
      enum: [
        'Electrician',
        'Plumber',
        'Carpenter',
        'Painter',
        'Tutor',
        'Beautician',
        'AC Repair',
        'Cleaning',
        'Appliance Repair',
        'Other',
      ],
    },
    bio: { type: String, maxlength: 500, default: '' },
    location: {
      city: { type: String, required: true },
      area: { type: String, default: '' },
      lat: { type: Number },
      lng: { type: Number },
    },
    priceRange: {
      min: { type: Number, default: 0 },
      max: { type: Number, default: 0 },
    },
    yearsOfExperience: { type: Number, default: 0 },
    isVerified: { type: Boolean, default: false }, // set true by admin
    isAvailable: { type: Boolean, default: true }, // "available now" toggle
    avgRating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
    totalJobsCompleted: { type: Number, default: 0 },
  },
  { timestamps: true }
);

providerSchema.index({ serviceCategory: 1, 'location.city': 1 });

module.exports = mongoose.model('Provider', providerSchema);
