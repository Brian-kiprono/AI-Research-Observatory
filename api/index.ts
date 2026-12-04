import express from 'express';
import { securityHeadersMiddleware } from '../server/http.ts';
import { createApiRouter } from '../server/router.ts';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeadersMiddleware);
app.use(express.json({ limit: '256kb' }));
app.use('/api', createApiRouter());

export default app;
