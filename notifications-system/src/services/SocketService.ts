import { Server, Socket } from 'socket.io';

class SocketServiceClass {
  private io?: Server;
  private userSockets: Map<string, Set<string>> = new Map();

  init(io: Server) {
    this.io = io;
    this.io.on('connection', socket => {
      socket.on('identify', (userId: string) => {
        if (!userId) {
          return;
        }
        const sockets = this.userSockets.get(userId) ?? new Set<string>();
        sockets.add(socket.id);
        this.userSockets.set(userId, sockets);
        socket.data.userId = userId;
      });
      socket.on('disconnect', () => {
        const userId = socket.data.userId as string | undefined;
        if (!userId) {
          return;
        }
        const sockets = this.userSockets.get(userId);
        if (!sockets) {
          return;
        }
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          this.userSockets.delete(userId);
        } else {
          this.userSockets.set(userId, sockets);
        }
      });
    });
  }

  private get ioInstance(): Server {
    if (!this.io) {
      throw new Error('SocketService is not initialized');
    }
    return this.io;
  }

  sendToUser(userId: string, event: string, payload: unknown) {
    const sockets = this.userSockets.get(userId);
    if (!sockets) {
      return;
    }
    sockets.forEach(socketId => {
      this.ioInstance.to(socketId).emit(event, payload);
    });
  }

  sendToAll(event: string, payload: unknown) {
    this.ioInstance.emit(event, payload);
  }

  sendToRoom(room: string, event: string, payload: unknown) {
    this.ioInstance.to(room).emit(event, payload);
  }

  isUserOnline(userId: string): boolean {
    return this.userSockets.has(userId);
  }

  getOnlineUsers(): string[] {
    return Array.from(this.userSockets.keys());
  }
}

export const SocketService = new SocketServiceClass();
