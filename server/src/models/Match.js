import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true
    },
    users: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 2,
        message: 'A match must contain exactly two users'
      }
    },
    pairKey: {
      type: String,
      required: true,
      unique: true
    },
    compatibilityScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0
    },
    compatibilityBreakdown: {
      complementarity: { type: Number, default: 0 },
      interests: { type: Number, default: 0 },
      availability: { type: Number, default: 0 },
      experience: { type: Number, default: 0 },
      proximity: { type: Number, default: 0 }
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'HIDDEN_BY_BLOCK', 'UNMATCHED'],
      default: 'ACTIVE'
    },
    lastMessageAt: {
      type: Date,
      default: null
    },
    lastMessagePreview: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

matchSchema.index({ users: 1, status: 1, lastMessageAt: -1 });
matchSchema.index({ eventId: 1, status: 1 });

export const Match = mongoose.model('Match', matchSchema);
