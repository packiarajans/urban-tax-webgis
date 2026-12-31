import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

// The JWT is issued by the Postgres login() function (HS256, shared secret).
export interface AuthUser {
  user_id: number;
  username: string;
  app_role: 'viewer' | 'assessor' | 'admin';
  role: string; // Postgres role claim (api_viewer/api_assessor/api_admin)
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      rawClaims?: string;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing token' });
  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, process.env.JWT_SECRET as string) as AuthUser;
    req.user = payload;
    // keep the exact decoded claims so we can hand them to Postgres for audit
    req.rawClaims = JSON.stringify(jwt.decode(token));
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// RBAC by the friendly app_role claim.
export function requireRole(...roles: AuthUser['app_role'][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthenticated' });
    if (!roles.includes(req.user.app_role)) return res.status(403).json({ error: 'Forbidden' });
    next();
  };
}
