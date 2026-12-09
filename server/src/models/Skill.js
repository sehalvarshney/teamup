import mongoose from 'mongoose';

const skillSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 60
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    category: {
      type: String,
      enum: ['Frontend', 'Backend', 'Database', 'AI/ML', 'Design', 'Mobile', 'Cloud/DevOps', 'Tools', 'Language', 'Other'],
      default: 'Other'
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

skillSchema.index({ isActive: 1, name: 1 });

export const Skill = mongoose.model('Skill', skillSchema);
