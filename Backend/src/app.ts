import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp(clientUrl: string) {
  const app = express();

  app.use(
    cors({
      origin: clientUrl,
    }),
  );
  app.use(express.json());

  app.use(healthRouter);

  app.use(errorHandler);

  return app;
}
