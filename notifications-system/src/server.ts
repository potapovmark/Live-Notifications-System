import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import http from 'http';
import { Server } from 'socket.io';
import mongoose from 'mongoose';
import notificationsRouter from './routes/notifications';
import { SocketService } from './services/SocketService';
import { NotificationScheduler } from './jobs/notificationScheduler';

dotenv.config();

async function bootstrap() {
  const app = express();
  app.use(cors());
  app.use(helmet());
  app.use(express.json());

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: '*'
    }
  });

  SocketService.init(io);
  NotificationScheduler.init();

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      onlineUsers: SocketService.getOnlineUsers().length
    });
  });

  app.use('/api/notifications', notificationsRouter);

  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not configured');
  }

  await mongoose.connect(mongoUri);
  server.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}

bootstrap().catch(error => {
  console.error('Failed to start server', error);
  process.exit(1);
});
