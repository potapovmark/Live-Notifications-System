import webpush, { PushSubscription } from 'web-push';
import FCM from 'fcm-node';
import { NotificationPayload } from '../types/notifications';

export class PushService {
  private fcm?: FCM;

  constructor() {
    const email = process.env.VAPID_EMAIL;
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    if (!email || !publicKey || !privateKey) {
      throw new Error('VAPID configuration is missing');
    }
    webpush.setVapidDetails(`mailto:${email}`, publicKey, privateKey);
    const serverKey = process.env.FCM_SERVER_KEY;
    if (serverKey) {
      this.fcm = new FCM(serverKey);
    }
  }

  async sendWebPush(subscriptionInput: string | PushSubscription, payload: NotificationPayload): Promise<void> {
    const subscription = typeof subscriptionInput === 'string' ? JSON.parse(subscriptionInput) : subscriptionInput;
    const body = JSON.stringify({
      title: payload.title,
      message: payload.message,
      data: payload.data,
      actionUrl: payload.actionUrl,
      imageUrl: payload.imageUrl
    });
    await webpush.sendNotification(subscription, body);
  }

  async sendFcmPush(token: string, payload: NotificationPayload): Promise<void> {
    if (!this.fcm) {
      throw new Error('FCM server key is not configured');
    }
    const message = {
      to: token,
      notification: {
        title: payload.title,
        body: payload.message,
        image: payload.imageUrl,
        click_action: payload.actionUrl
      },
      data: payload.data ?? {}
    };
    await new Promise<void>((resolve, reject) => {
      this.fcm?.send(message, (error: unknown) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }

  static generateVapidKeys() {
    return webpush.generateVAPIDKeys();
  }
}
