import 'dotenv/config';
import { getEnv } from './config/env.js';
import { createApp } from './server.js';

const env = getEnv();
const app = createApp();

app.listen(env.PORT, () => {
  console.log(`BE http://localhost:${env.PORT}`);
  console.log('  POST/GET /api/search');
  console.log('  POST/GET /api/profile/posts  (body/query: username, limit)');
});
