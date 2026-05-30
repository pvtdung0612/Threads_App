import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import { getImageProxy } from '../controllers/imageProxyController.js';
import { getProfilePosts, postProfilePosts } from '../controllers/profileController.js';
import { getSearch, postSearch } from '../controllers/searchController.js';

export function createApiRouter(): Router {
  const router = Router();

  router.get('/health', getHealth);
  router.get('/image-proxy', getImageProxy);
  router.post('/search', postSearch);
  router.get('/search', getSearch);
  router.post('/profile/posts', postProfilePosts);
  router.get('/profile/posts', getProfilePosts);

  return router;
}
