import 'dotenv/config';
import app from './app.js';

const port = Number(process.env.PORT ?? 5000);

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const server = app.listen(port, () => {
  console.log(`StockFlow backend listening on port ${port}`);
});

server.on('error', (error: Error) => {
  console.error('Failed to start the StockFlow backend:', error);
  process.exitCode = 1;
});
