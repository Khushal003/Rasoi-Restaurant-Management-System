import dotenv from 'dotenv';
dotenv.config();

for (const key of ['MONGO_URI', 'JWT_SECRET']) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}
if (process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long');
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  // 0.0.0.0 = reachable from other devices on the same network (Wi-Fi testing). Use 127.0.0.1 to keep the API local-only.
  host: process.env.HOST || '0.0.0.0',
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  timezone: process.env.TIMEZONE || 'Asia/Kolkata',
  masterUsername: (process.env.MASTER_ADMIN_USERNAME || '').trim().toLowerCase(),
  masterPassword: process.env.MASTER_ADMIN_PASSWORD || '',
};
