import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import taxRoutes from './routes/tax';
import userRoutes from './routes/users';
import authRoutes from './routes/auth';

// Hybrid setup: PostgREST (port 3001) serves login, reads, and RLS-guarded table
// access. This Express service handles business-logic writes (tax assessment and
// payments) plus user management + password reset, validating the SAME JWT that
// login() issues.
const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/tax', taxRoutes);
app.use('/api/users', userRoutes);   // registration (public) + admin user management
app.use('/api/auth', authRoutes);    // forgot / reset via OTP

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

const port = Number(process.env.PORT ?? 4500);
app.listen(port, () => console.log(`Tax service listening on http://localhost:${port}`));
