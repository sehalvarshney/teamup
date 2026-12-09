import mongoose from 'mongoose';
import { BUILDER_ROLES } from '../utils/constants.js';

const inviteSchema = new mongoose.Schema(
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
    inviterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    inviteeId: {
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
      enum: ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED'],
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

inviteSchema.index(
  { teamId: 1, inviteeId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'PENDING' }
  }
);
inviteSchema.index({ inviteeId: 1, status: 1, createdAt: -1 });
inviteSchema.index({ teamId: 1, status: 1 });

export const Invite = mongoose.model('Invite', inviteSchema);
