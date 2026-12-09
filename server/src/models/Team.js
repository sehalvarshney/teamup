import mongoose from 'mongoose';
import { BUILDER_ROLES } from '../utils/constants.js';

const teamMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: BUILDER_ROLES,
      required: true
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    captainId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    members: {
      type: [teamMemberSchema],
      default: []
    },
    maxSize: {
      type: Number,
      required: true,
      min: 2,
      max: 10
    },
    openRoles: {
      type: [{ type: String, enum: BUILDER_ROLES }],
      default: []
    },
    status: {
      type: String,
      enum: ['FORMING', 'FULL', 'LOCKED', 'DISBANDED'],
      default: 'FORMING'
    }
  },
  {
    timestamps: true
  }
);

// Enforces one active team per builder per event atomically at the DB level
teamSchema.index(
  { eventId: 1, 'members.userId': 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['FORMING', 'FULL', 'LOCKED'] }
    }
  }
);
teamSchema.index({ eventId: 1, status: 1 });
teamSchema.index({ captainId: 1 });

export const Team = mongoose.model('Team', teamSchema);
