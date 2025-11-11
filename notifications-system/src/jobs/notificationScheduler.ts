import cron from 'node-cron';
import { Notification } from '../models/Notification';
import { NotificationService } from '../services/NotificationService';

class NotificationSchedulerClass {
  private notificationService = new NotificationService();

  init() {
    cron.schedule('* * * * *', () => {
      this.processScheduledNotifications().catch(error => {
        console.error('[NotificationScheduler] processScheduledNotifications error', error);
      });
    });
    cron.schedule('0 0 * * *', () => {
      this.cleanupExpiredNotifications().catch(error => {
        console.error('[NotificationScheduler] cleanupExpiredNotifications error', error);
      });
    });
    cron.schedule('0 9 * * *', () => {
      this.sendDailyDigest().catch(error => {
        console.error('[NotificationScheduler] sendDailyDigest error', error);
      });
    });
  }

  private async processScheduledNotifications() {
    const now = new Date();
    const notifications = await Notification.find({
      scheduledFor: { $lte: now }
    })
      .sort({ scheduledFor: 1 })
      .limit(100);
    for (const notification of notifications) {
      await this.notificationService.deliverStoredNotification(notification);
    }
  }

  private async cleanupExpiredNotifications() {
    const now = new Date();
    await Notification.deleteMany({ expiresAt: { $lt: now } });
  }

  private async sendDailyDigest() {
    const count = await Notification.countDocuments({ createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } });
    console.log(`[NotificationScheduler] Daily digest placeholder. Processed notifications: ${count}`);
  }
}

export const NotificationScheduler = new NotificationSchedulerClass();
