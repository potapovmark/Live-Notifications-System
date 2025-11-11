import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
  };
}

export function auth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  const token = header.replace('Bearer ', '').trim();
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({ message: 'JWT secret is not configured' });
  }
  try {
    const payload = jwt.verify(token, secret) as jwt.JwtPayload | string;
    if (typeof payload === 'string') {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    const userId = (payload as jwt.JwtPayload).userId ?? (payload as jwt.JwtPayload).sub;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    (req as AuthenticatedRequest).user = { id: String(userId) };
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
}
