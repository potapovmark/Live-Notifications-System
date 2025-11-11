import { Schema, model, Document, Types } from 'mongoose';

export type NotificationCategory = 'messages' | 'updates' | 'marketing' | 'security';

export interface NotificationSettings {
  email: boolean;
  push: boolean;
  inApp: boolean;
  categories: Record<NotificationCategory, boolean>;
}

export interface UserDevice {
  type: 'web' | 'mobile';
  token: string;
  userAgent?: string;
  lastUsed: Date;
}

export interface UserDocument extends Document {
  email: string;
  username: string;
  isOnline: boolean;
  lastSeen?: Date;
  notificationSettings: NotificationSettings;
  devices: UserDevice[];
  createdAt: Date;
  updatedAt: Date;
}

const notificationSettingsSchema = new Schema<NotificationSettings>(
  {
    email: { type: Boolean, default: true },
    push: { type: Boolean, default: true },
    inApp: { type: Boolean, default: true },
    categories: {
      messages: { type: Boolean, default: true },
      updates: { type: Boolean, default: true },
      marketing: { type: Boolean, default: false },
      security: { type: Boolean, default: true }
    }
  },
  { _id: false }
);

const deviceSchema = new Schema<UserDevice>(
  {
    type: { type: String, enum: ['web', 'mobile'], required: true },
    token: { type: String, required: true },
    userAgent: { type: String },
    lastUsed: { type: Date, default: Date.now }
  },
  { _id: false }
);

const userSchema = new Schema<UserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, required: true },
    isOnline: { type: Boolean, default: false },
    lastSeen: { type: Date },
    notificationSettings: { type: notificationSettingsSchema, default: () => ({}) },
    devices: { type: [deviceSchema], default: [] }
  },
  { timestamps: true }
);

userSchema.index({ email: 1 });
userSchema.index({ 'devices.token': 1 });

export const User = model<UserDocument>('User', userSchema);
