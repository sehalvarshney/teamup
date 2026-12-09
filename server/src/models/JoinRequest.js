import mongoose from 'mongoose';
import { BUILDER_ROLES } from '../utils/constants.js';

const joinRequestSchema = new mongoose.Schema(
  {
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true
    },
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: BUILDER_ROLES,
      required: true
    },
    message: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING'
    },
    respondedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

joinRequestSchema.index(
  { teamId: 1, requesterId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'PENDING' }
  }
);
joinRequestSchema.index({ teamId: 1, status: 1 });
joinRequestSchema.index({ requesterId: 1, status: 1 });

export const JoinRequest = mongoose.model('JoinRequest', joinRequestSchema);
