import mongoose from 'mongoose';
import { REPORT_REASONS } from '../utils/constants.js';

const reportSchema = new mongoose.Schema(
  {
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reportedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reason: {
      type: String,
      enum: REPORT_REASONS,
      required: true
    },
    details: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    status: {
      type: String,
      enum: ['OPEN', 'REVIEWED', 'RESOLVED', 'DISMISSED'],
      default: 'OPEN'
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    actionTaken: {
      type: String,
      enum: ['NONE', 'WARNING', 'BANNED'],
      default: 'NONE'
    }
  },
  {
    timestamps: true
  }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ reportedUserId: 1 });

export const Report = mongoose.model('Report', reportSchema);
