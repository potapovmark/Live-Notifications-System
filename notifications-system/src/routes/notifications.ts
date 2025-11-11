import { Router } from 'express';
import { NotificationService } from '../services/NotificationService';
import { auth, AuthenticatedRequest } from '../middleware/auth';
import { NotificationPayload, NotificationChannel } from '../types/notifications';
import { User } from '../models/User';

const router = Router();
const notificationService = new NotificationService();

router.use(auth);

router.get('/', async (req, res) => {
  const { page, limit, category, isRead } = req.query;
  try {
    const result = await notificationService.getNotifications((req as AuthenticatedRequest).user!.id, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      category: category ? String(category) as NotificationPayload['category'] : undefined,
      isRead: typeof isRead === 'string' ? isRead === 'true' : undefined
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Failed to list notifications' });
  }
});

router.patch('/:id/read', async (req, res) => {
  try {
    const notification = await notificationService.markAsRead(req.params.id, (req as AuthenticatedRequest).user!.id);
    res.json(notification);
  } catch (error) {
    res.status(404).json({ message: error instanceof Error ? error.message : 'Failed to mark as read' });
  }
});

router.patch('/read-all', async (req, res) => {
  try {
    await notificationService.markAllAsRead((req as AuthenticatedRequest).user!.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Failed to mark all as read' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await notificationService.deleteNotification(req.params.id, (req as AuthenticatedRequest).user!.id);
    res.json({ success: true });
  } catch (error) {
    res.status(404).json({ message: error instanceof Error ? error.message : 'Failed to delete notification' });
  }
});

router.post('/test', async (req, res) => {
  const payload = req.body as NotificationPayload;
  const methods = (req.body.methods as NotificationChannel[] | undefined) ?? ['inApp'];
  try {
    const notification = await notificationService.sendNotification((req as AuthenticatedRequest).user!.id, payload, methods);
    res.json(notification);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Failed to send test notification' });
  }
});

router.patch('/settings', async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      (req as AuthenticatedRequest).user!.id,
      { $set: { notificationSettings: req.body } },
      { new: true }
    );
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user.notificationSettings);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Failed to update settings' });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const stats = await notificationService.getUserStats((req as AuthenticatedRequest).user!.id);
    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Failed to get stats' });
  }
});

router.post('/register-device', async (req, res) => {
  const { type, token, userAgent } = req.body ?? {};
  if (!type || !token) {
    return res.status(400).json({ message: 'Device type and token are required' });
  }
  try {
    const user = await User.findById((req as AuthenticatedRequest).user!.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const existingIndex = user.devices.findIndex(device => device.token === token);
    if (existingIndex >= 0) {
      user.devices[existingIndex].type = type;
      user.devices[existingIndex].userAgent = userAgent;
      user.devices[existingIndex].lastUsed = new Date();
    } else {
      user.devices.push({ type, token, userAgent, lastUsed: new Date() });
    }
    await user.save();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: error instanceof Error ? error.message : 'Failed to register device' });
  }
});

export default router;
