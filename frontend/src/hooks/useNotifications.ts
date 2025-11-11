import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

type ServerNotification = {
  id: string;
  title: string;
  message: string;
  type?: string;
  category?: string;
  priority?: string;
  actionUrl?: string;
  imageUrl?: string;
  data?: Record<string, unknown>;
  createdAt?: string | Date;
  isRead?: boolean;
  readAt?: Date | string;
};

type NotificationReadPayload = {
  notificationId: string;
};

type HookResult = {
  notifications: ServerNotification[];
  unreadCount: number;
  connected: boolean;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  requestPermission: () => Promise<boolean>;
};

const SOCKET_URL = 'http://localhost:3000';

export const useNotifications = (token: string | null | undefined): HookResult => {
  const [notifications, setNotifications] = useState<ServerNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token) {
      return;
    }
    const newSocket = io(SOCKET_URL);

    newSocket.on('connect', () => {
      setConnected(true);
      newSocket.emit('identify', getUserId(token));
    });

    newSocket.on('new-notification', (notification: ServerNotification) => {
      setNotifications(prev => [notification, ...prev]);
      setUnreadCount(prev => prev + 1);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(notification.title, {
          body: notification.message,
          icon: '/icon-192x192.png',
          tag: notification.id
        });
      }
    });

    newSocket.on('notification-read', ({ notificationId }: NotificationReadPayload) => {
      setNotifications(prev =>
        prev.map(item =>
          item.id === notificationId ? { ...item, isRead: true, readAt: new Date() } : item
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    });

    newSocket.on('all-notifications-read', () => {
      setNotifications(prev => prev.map(item => ({ ...item, isRead: true, readAt: new Date() })));
      setUnreadCount(0);
    });

    return () => {
      newSocket.close();
      setConnected(false);
    };
  }, [token]);

  const markAsRead = async (notificationId: string) => {
    if (!token) {
      return;
    }
    await fetch(`/api/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
  };

  const markAllAsRead = async () => {
    if (!token) {
      return;
    }
    await fetch('/api/notifications/read-all', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
  };

  const requestPermission = async () => {
    if (typeof Notification === 'undefined') {
      return false;
    }
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  };

  return {
    notifications,
    unreadCount,
    connected,
    markAsRead,
    markAllAsRead,
    requestPermission
  };
};

const getUserId = (token: string) => {
  const [, payload] = token.split('.');
  if (!payload) {
    return '';
  }
  try {
    const decoded = JSON.parse(atob(payload));
    return decoded.userId ?? decoded.sub ?? '';
  } catch (error) {
    console.error('Failed to decode token', error);
    return '';
  }
};
