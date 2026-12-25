import 'dotenv/config';
import app from './app.js';
import config from './app/config/index.js';
import { startRealtime } from './app/lib/realtime';
import { startOrderExpiry } from './app/modules/orders/order.expiry';

const port = Number(config.port);

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const server = app.listen(port, () => {
  console.log(`StockFlow backend listening on port ${port}`);
});

startRealtime(server);
startOrderExpiry();

server.on('error', (error: Error) => {
  console.error('Failed to start the StockFlow backend:', error);
  process.exitCode = 1;
});
