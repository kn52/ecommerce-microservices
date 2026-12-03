
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { createProxyMiddleware } from 'http-proxy-middleware';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  const routes = [
    { path: '/users', target: config.get<string>('USER_SERVICE_URL') },
    { path: '/auth', target: config.get<string>('USER_SERVICE_URL') },
    { path: '/products', target: config.get<string>('PRODUCT_SERVICE_URL') },
    { path: '/orders', target: config.get<string>('ORDER_SERVICE_URL') },
    { path: '/payments', target: config.get<string>('PAYMENT_SERVICE_URL') },
  ];

  // Allow React frontend
  app.enableCors({
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  const expressApp = app.getHttpAdapter().getInstance();

  for (const route of routes) {
    if (!route.target) {
      throw new Error(`Missing target URL for ${route.path}`);
    }

    expressApp.use(
      route.path,
      createProxyMiddleware({
        target: route.target,
        changeOrigin: true,
        pathRewrite: (path) => `${route.path}${path}`,
      }),
    );
  }

  const port = config.get<number>('PORT') || 3005;

  await app.listen(port);

  console.log(`API Gateway running on http://localhost:${port}`);
}

bootstrap();
