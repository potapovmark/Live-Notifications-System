export type NotificationChannel = 'inApp' | 'email' | 'push';
export type NotificationCategory = 'message' | 'update' | 'marketing' | 'security';
export type NotificationType = 'info' | 'success' | 'warning' | 'error';
export type NotificationPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface NotificationPayload {
  title: string;
  message: string;
  type?: NotificationType;
  category: NotificationCategory;
  priority?: NotificationPriority;
  actionUrl?: string;
  imageUrl?: string;
  data?: Record<string, unknown>;
  scheduledFor?: Date;
  expiresAt?: Date;
  maxRetries?: number;
}

export interface NotificationQuery {
  page?: number;
  limit?: number;
  category?: NotificationCategory;
  isRead?: boolean;
}
