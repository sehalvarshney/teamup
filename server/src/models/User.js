import mongoose from 'mongoose';
import { BUILDER_ROLES, ORGANISER_STATUSES, USER_ROLES } from '../utils/constants.js';

const userSkillSchema = new mongoose.Schema(
  {
    skill: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Skill'
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    level: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      default: 3
    }
  },
  { _id: false }
);

const userWarningSchema = new mongoose.Schema(
  {
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report'
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    message: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    issuedAt: {
      type: Date,
      default: Date.now
    },
    acknowledged: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 2,
      maxlength: 40
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: false,
      select: false
    },
    authProviders: {
      type: [{ type: String, enum: ['local', 'google', 'github'] }],
      default: ['local']
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true
    },
    githubId: {
      type: String,
      unique: true,
      sparse: true
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'BUILDER'
    },
    organiserStatus: {
      type: String,
      enum: ORGANISER_STATUSES,
      default: 'NONE'
    },
    isBanned: {
      type: Boolean,
      default: false
    },
    banReason: {
      type: String,
      default: ''
    },
    warningCount: {
      type: Number,
      default: 0,
      min: 0
    },
    warnings: {
      type: [userWarningSchema],
      default: []
    },
    tokenVersion: {
      type: Number,
      default: 0
    },
    avatarUrl: {
      type: String,
      default: '',
      validate: {
        validator: (val) => !val || /^https?:\/\/.+/i.test(val),
        message: 'Avatar URL must use http:// or https://'
      }
    },
    headline: {
      type: String,
      trim: true,
      maxlength: 140,
      default: ''
    },
    skills: {
      type: [userSkillSchema],
      default: []
    },
    roles: {
      type: [{ type: String, enum: BUILDER_ROLES }],
      default: []
    },
    requiredRoles: {
      type: [{ type: String, enum: BUILDER_ROLES }],
      default: []
    },
    interests: {
      type: [String],
      default: []
    },
    availability: {
      type: [String],
      default: []
    },
    experienceLevel: {
      type: Number,
      min: 1,
      max: 4,
      default: 2
    },
    college: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ''
    },
    city: {
      type: String,
      trim: true,
      maxlength: 80,
      default: ''
    },
    githubUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (val) => !val || /^https?:\/\/.+/i.test(val),
        message: 'GitHub URL must use http:// or https://'
      }
    },
    linkedinUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (val) => !val || /^https?:\/\/.+/i.test(val),
        message: 'LinkedIn URL must use http:// or https://'
      }
    },
    portfolioUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (val) => !val || /^https?:\/\/.+/i.test(val),
        message: 'Portfolio URL must use http:// or https://'
      }
    },
    buildingGoal: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    onboardingCompleted: {
      type: Boolean,
      default: false
    },
    lastUndoAt: {
      type: Date,
      default: null
    },
    dailySwipeCount: {
      type: Number,
      default: 0
    },
    dailySwipeDate: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

userSchema.index({ role: 1, isBanned: 1 });
userSchema.index({ organiserStatus: 1, role: 1 });
userSchema.index({ roles: 1 });

export const User = mongoose.model('User', userSchema);
