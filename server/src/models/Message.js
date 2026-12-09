import mongoose from 'mongoose';

const readReceiptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    readAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000
    },
    clientId: {
      type: String,
      required: true,
      trim: true
    },
    readBy: {
      type: [readReceiptSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

messageSchema.index({ matchId: 1, senderId: 1, clientId: 1 }, { unique: true });
messageSchema.index({ matchId: 1, createdAt: 1 });

export const Message = mongoose.model('Message', messageSchema);
