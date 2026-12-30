import 'dotenv/config';
import app from './app.js';
import config from './app/config/index.js';
import { startRealtime } from './app/lib/realtime';
import { startPaymentExpiry } from './app/modules/payments/online.service';
import { ensureBusiness } from './app/utils/ensureBusiness';

const port = Number(config.port);

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

ensureBusiness()
  .then(() => {
    const server = app.listen(port, () => {
      console.log(`StockFlow backend listening on port ${port}`);
    });

    startRealtime(server);
    startPaymentExpiry();

    server.on('error', (error: Error) => {
      console.error('Failed to start the StockFlow backend:', error);
      process.exitCode = 1;
    });
  })
  .catch((error) => {
    console.error(
      'Failed to bootstrap the StockFlow backend:',
      error instanceof Error ? error.message : error,
    );
    process.exit(1);
  });
