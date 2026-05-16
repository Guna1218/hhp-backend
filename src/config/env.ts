import dotenv from 'dotenv';
dotenv.config();

export const env = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  storageBaseUrl: process.env.STORAGE_BASE_URL || 'http://localhost:3000/uploads',
  officeDefaultRadius: parseInt(process.env.OFFICE_DEFAULT_RADIUS || '100', 10),
  fcmServerKey: process.env.FCM_SERVER_KEY || '',
};
