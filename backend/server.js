import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { corsOrigin } from './config/cors.js';
import { connectDB } from './config/db.js';
import { initSockets } from './sockets/index.js';
import apiRoutes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();
// Uploaded images are loaded by <img> tags from the frontend origin, so they must be allowed cross-origin.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: corsOrigin, credentials: true }));
// Images are resized in the browser first; 4 MB leaves room for the base64 overhead.
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', apiRoutes);
app.use(notFound);
app.use(errorHandler);

const server = http.createServer(app);
initSockets(server);

connectDB(env.mongoUri)
  .then(() => server.listen(env.port, env.host, () => console.log(`Rasoi API running on ${env.host}:${env.port}`)))
  .catch((err) => {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  });
