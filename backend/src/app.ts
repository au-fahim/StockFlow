import express from 'express';
import cors from 'cors'
import { BusinessRoutes } from './app/modules/business/business.route';
import { CategoryRoutes } from './app/modules/categories/category.route';
import errorHandler from './app/middlewares/globalErrorHandler';
import config from './app/config';

const app = express();

app.use(
  cors({
    origin: config.frontend_url,
    credentials: true,
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: 'Stockflow server is running'
  });
});

app.use(["/api/v1/business", "/api/v1/businesses"], BusinessRoutes);
app.use('/api/v1/businesses/:businessId/categories', CategoryRoutes);


app.use(errorHandler)

export default app;
