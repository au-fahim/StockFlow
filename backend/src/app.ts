import express from 'express';

const app = express();

app.get('/', (_request, response) => {
  response.type('text/plain').send('server is running');
});

export default app;
