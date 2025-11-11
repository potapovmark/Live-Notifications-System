import { Types } from 'mongoose';
import { Notification, NotificationDocument } from '../models/Notification';
import { User, NotificationSettings as UserNotificationSettings, UserDevice } from '../models/User';
import { EmailService } from './EmailService';
import { PushService } from './PushService';
import { SocketService } from './SocketService';
import { NotificationPayload, NotificationChannel, NotificationQuery } from '../types/notifications';

export class NotificationService {
  private emailService?: EmailService;
  private pushService?: PushService;

  private getEmailService() {
    if (!this.emailService) {
      this.emailService = new EmailService();
    }
    return this.emailService;
  }

  private getPushService() {
    if (!this.pushService) {
      this.pushService = new PushService();
    }
    return this.pushService;
  }

  async sendNotification(recipientId: string, payload: NotificationPayload, methods: NotificationChannel[] = ['inApp']) {
    const user = await User.findById(recipientId);
    if (!user) {
      throw new Error('User not found');
    }
    const allowedMethods = this.filterMethods(user.notificationSettings, payload.category, methods);
    const scheduledFor = payload.scheduledFor ? new Date(payload.scheduledFor) : undefined;
    const expiresAt = payload.expiresAt ? new Date(payload.expiresAt) : undefined;
    const notification = await Notification.create({
      recipient: new Types.ObjectId(recipientId),
      title: payload.title,
      message: payload.message,
      type: payload.type ?? 'info',
      category: payload.category,
      priority: payload.priority ?? 'low',
      channels: allowedMethods,
      data: payload.data,
      actionUrl: payload.actionUrl,
      imageUrl: payload.imageUrl,
      deliveryMethods: {
        inApp: { sent: false },
        email: { sent: false },
        push: { sent: false }
      },
      scheduledFor,
      expiresAt,
      retryCount: 0,
      maxRetries: payload.maxRetries ?? 3
    });
    if (allowedMethods.length === 0) {
      return notification;
    }
    if (scheduledFor && scheduledFor > new Date()) {
      return notification;
    }
    await this.deliverNotification(user.id, user.email, user.devices, notification, payload, allowedMethods);
    await notification.save();
    return notification;
  }

  async sendBulkNotification(recipientIds: string[], payload: NotificationPayload, methods: NotificationChannel[] = ['inApp']) {
    const results: NotificationDocument[] = [];
    for (const recipientId of recipientIds) {
      try {
        const notification = await this.sendNotification(recipientId, payload, methods);
        results.push(notification);
      } catch (error) {
        continue;
      }
    }
    return results;
  }

  async markAsRead(notificationId: string, userId: string) {
    const notification = await Notification.findOne({ _id: notificationId, recipient: userId });
    if (!notification) {
      throw new Error('Notification not found');
    }
    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
      SocketService.sendToUser(userId, 'notification-read', { notificationId });
    }
    return notification;
  }

  async markAllAsRead(userId: string) {
    await Notification.updateMany({ recipient: userId, isRead: false }, { $set: { isRead: true, readAt: new Date() } });
    SocketService.sendToUser(userId, 'all-notifications-read', {});
  }

  async getNotifications(userId: string, query: NotificationQuery) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? query.limit : 20;
    const filter: Record<string, unknown> = { recipient: new Types.ObjectId(userId) };
    if (typeof query.isRead === 'boolean') {
      filter.isRead = query.isRead;
    }
    if (query.category) {
      filter.category = query.category;
    }
    const [items, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipient: userId, isRead: false })
    ]);
    return { items, total, unreadCount, page, limit };
  }

  async deleteNotification(notificationId: string, userId: string) {
    const notification = await Notification.findOneAndDelete({ _id: notificationId, recipient: userId });
    if (!notification) {
      throw new Error('Notification not found');
    }
    SocketService.sendToUser(userId, 'notification-deleted', { notificationId });
  }

  async getUserStats(userId: string) {
    const pipeline = [
      { $match: { recipient: new Types.ObjectId(userId) } },
      {
        $group: {
          _id: '$category',
          total: { $sum: 1 },
          unread: { $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] } },
          lastNotification: { $max: '$createdAt' }
        }
      }
    ];
    return Notification.aggregate(pipeline);
  }

  async deliverStoredNotification(notification: NotificationDocument) {
    const user = await User.findById(notification.recipient);
    if (!user) {
      return;
    }
    const channels = notification.channels.length > 0 ? notification.channels as NotificationChannel[] : (['inApp'] as NotificationChannel[]);
    const allowedMethods = this.filterMethods(user.notificationSettings, notification.category, channels);
    if (allowedMethods.length === 0) {
      notification.scheduledFor = undefined;
      await notification.save();
      return;
    }
    const payload: NotificationPayload = {
      title: notification.title,
      message: notification.message,
      type: notification.type,
      category: notification.category,
      priority: notification.priority,
      actionUrl: notification.actionUrl,
      imageUrl: notification.imageUrl,
      data: notification.data,
      expiresAt: notification.expiresAt,
      maxRetries: notification.maxRetries
    };
    await this.deliverNotification(user.id, user.email, user.devices, notification, payload, allowedMethods);
    const failedChannels = allowedMethods.filter(channel => !notification.deliveryMethods[channel].sent);
    if (failedChannels.length > 0 && notification.retryCount < notification.maxRetries) {
      notification.retryCount += 1;
      const delayMinutes = Math.pow(2, notification.retryCount);
      notification.scheduledFor = new Date(Date.now() + delayMinutes * 60000);
    } else {
      notification.scheduledFor = undefined;
    }
    await notification.save();
  }

  private filterMethods(settings: UserNotificationSettings, category: NotificationPayload['category'], methods: NotificationChannel[]) {
    const categoryMap: Record<string, keyof UserNotificationSettings['categories']> = {
      message: 'messages',
      update: 'updates',
      marketing: 'marketing',
      security: 'security'
    };
    const mappedCategory = categoryMap[category] ?? 'messages';
    const categoryAllowed = settings?.categories?.[mappedCategory] ?? true;
    if (!categoryAllowed) {
      return [];
    }
    return methods.filter(method => {
      if (method === 'email') {
        return settings?.email;
      }
      if (method === 'push') {
        return settings?.push;
      }
      if (method === 'inApp') {
        return settings?.inApp ?? true;
      }
      return true;
    });
  }

  private async deliverNotification(
    userId: string,
    email: string,
    devices: UserDevice[],
    notification: NotificationDocument,
    payload: NotificationPayload,
    methods: NotificationChannel[]
  ) {
    const now = new Date();
    if (methods.includes('inApp')) {
      notification.deliveryMethods.inApp.sent = true;
      notification.deliveryMethods.inApp.sentAt = now;
      SocketService.sendToUser(userId, 'new-notification', {
        id: notification.id,
        title: notification.title,
        message: notification.message,
        type: notification.type,
        category: notification.category,
        priority: notification.priority,
        actionUrl: notification.actionUrl,
        imageUrl: notification.imageUrl,
        data: notification.data,
        createdAt: notification.createdAt
      });
    }
    if (methods.includes('email')) {
      try {
        await this.getEmailService().sendNotificationEmail(email, payload);
        notification.deliveryMethods.email.sent = true;
        notification.deliveryMethods.email.sentAt = now;
      } catch (error) {
        notification.deliveryMethods.email.error = error instanceof Error ? error.message : String(error);
      }
    }
    if (methods.includes('push')) {
      const pushService = this.getPushService();
      for (const device of devices) {
        try {
          if (device.type === 'web') {
            await pushService.sendWebPush(device.token, payload);
          } else {
            await pushService.sendFcmPush(device.token, payload);
          }
        } catch (error) {
          notification.deliveryMethods.push.error = error instanceof Error ? error.message : String(error);
        }
      }
      if (!notification.deliveryMethods.push.error) {
        notification.deliveryMethods.push.sent = true;
        notification.deliveryMethods.push.sentAt = now;
      }
    }
  }
}
