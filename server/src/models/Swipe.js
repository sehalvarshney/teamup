import mongoose from 'mongoose';

const swipeSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true
    },
    swiperId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    action: {
      type: String,
      enum: ['LIKE', 'PASS'],
      required: true
    }
  },
  {
    timestamps: true
  }
);

swipeSchema.index({ eventId: 1, swiperId: 1, targetId: 1 }, { unique: true });
swipeSchema.index({ eventId: 1, targetId: 1, action: 1 });
swipeSchema.index({ swiperId: 1, action: 1, createdAt: -1 });

export const Swipe = mongoose.model('Swipe', swipeSchema);
