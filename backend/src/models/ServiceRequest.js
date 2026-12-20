const mongoose = require('mongoose');

const serviceRequestSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
    description: { type: String, required: true, maxlength: 1000 },
    preferredDate: { type: Date },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'completed', 'cancelled'],
      default: 'pending',
    },
    statusHistory: [
      {
        status: String,
        changedAt: { type: Date, default: Date.now },
      },
    ],
    completedAt: { type: Date },
  },
  { timestamps: true }
);

serviceRequestSchema.index({ customer: 1, status: 1 });
serviceRequestSchema.index({ provider: 1, status: 1 });

module.exports = mongoose.model('ServiceRequest', serviceRequestSchema);
