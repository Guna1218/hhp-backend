import app from './app';
import { env } from './config/env';
import { logger } from './utils/logger';
import { missedSelfieJob, gpsAlertJob } from './jobs/alerts.job';

const PORT = env.port;

// Listen on 0.0.0.0 so the server is reachable from other devices
// on the same network (e.g. your phone over WiFi)
app.listen(PORT, '0.0.0.0', () => {
  logger.info(`🚀 Server running on port ${PORT} [${env.nodeEnv}]`);
  logger.info(`📱 LAN access: http://192.168.0.138:${PORT}/api/v1`);

  // Start background jobs
  missedSelfieJob.start();
  gpsAlertJob.start();
  logger.info('✅ Background jobs started');
});