import { Schema, model, Document } from 'mongoose';

export interface NotificationTemplateDocument extends Document {
  name: string;
  category: string;
  title: string;
  message: string;
  emailTemplate?: string;
  variables: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationTemplateSchema = new Schema<NotificationTemplateDocument>(
  {
    name: { type: String, required: true, unique: true },
    category: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    emailTemplate: { type: String },
    variables: { type: [String], default: [] },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const NotificationTemplate = model<NotificationTemplateDocument>('NotificationTemplate', notificationTemplateSchema);
