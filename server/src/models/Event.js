import mongoose from 'mongoose';
import { BUILDER_ROLES } from '../utils/constants.js';

const participantSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    requiredRoles: {
      type: [{ type: String, enum: BUILDER_ROLES }],
      default: []
    },
    pitch: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 140
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000
    },
    organiser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date,
      required: true
    },
    themes: {
      type: [String],
      default: []
    },
    minTeamSize: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
      default: 2
    },
    maxTeamSize: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
      default: 4
    },
    teamFormationDeadline: {
      type: Date,
      required: true
    },
    location: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'Hybrid / Online'
    },
    status: {
      type: String,
      enum: ['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'],
      default: 'UPCOMING'
    },
    participants: {
      type: [participantSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

eventSchema.index({ organiser: 1, createdAt: -1 });
eventSchema.index({ status: 1, startDate: 1 });
eventSchema.index({ 'participants.user': 1 });

export const Event = mongoose.model('Event', eventSchema);
