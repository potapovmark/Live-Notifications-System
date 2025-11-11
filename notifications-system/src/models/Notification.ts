import { Schema, model, Document, Types } from 'mongoose';
import { NotificationChannel } from '../types/notifications';

export type NotificationType = 'info' | 'success' | 'warning' | 'error';
export type NotificationCategory = 'message' | 'update' | 'marketing' | 'security';
export type NotificationPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface DeliveryStatus {
  sent: boolean;
  sentAt?: Date;
  error?: string;
}

export interface NotificationDocument extends Document {
  recipient: Types.ObjectId;
  title: string;
  message: string;
  type: NotificationType;
  category: NotificationCategory;
  priority: NotificationPriority;
  channels: NotificationChannel[];
  data?: Record<string, unknown>;
  actionUrl?: string;
  imageUrl?: string;
  deliveryMethods: {
    inApp: DeliveryStatus;
    email: DeliveryStatus;
    push: DeliveryStatus;
  };
  isRead: boolean;
  readAt?: Date;
  scheduledFor?: Date;
  expiresAt?: Date;
  retryCount: number;
  maxRetries: number;
  createdAt: Date;
  updatedAt: Date;
}

const deliveryStatusSchema = new Schema<DeliveryStatus>(
  {
    sent: { type: Boolean, default: false },
    sentAt: { type: Date },
    error: { type: String }
  },
  { _id: false }
);

const notificationSchema = new Schema<NotificationDocument>(
  {
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['info', 'success', 'warning', 'error'], default: 'info' },
    category: { type: String, enum: ['message', 'update', 'marketing', 'security'], required: true },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'low' },
    channels: { type: [String], default: [] },
    data: { type: Schema.Types.Mixed },
    actionUrl: { type: String },
    imageUrl: { type: String },
    deliveryMethods: {
      inApp: { type: deliveryStatusSchema, default: () => ({}) },
      email: { type: deliveryStatusSchema, default: () => ({}) },
      push: { type: deliveryStatusSchema, default: () => ({}) }
    },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
    scheduledFor: { type: Date, index: true },
    expiresAt: { type: Date, index: true },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 }
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });

export const Notification = model<NotificationDocument>('Notification', notificationSchema);
