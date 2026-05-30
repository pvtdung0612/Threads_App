import type { RequestHandler } from 'express';
import { z } from 'zod';
import { getEnv } from '../config/env.js';
import { scrapeUserPosts } from '../services/threads/scrapeUserPosts.js';

const profileSchema = z.object({
  username: z.string().trim().min(1, 'Thiếu username / user id'),
  limit: z.coerce.number().int().min(1).max(60).optional().default(25)
});

export const postProfilePosts: RequestHandler = async (req, res, next) => {
  try {
    const env = getEnv();
    const body = profileSchema.parse(req.body);
    const { items, analysis, dashboard, warnings, debug } = await scrapeUserPosts(body.username, {
      limit: body.limit,
      timeoutMs: env.SCRAPER_TIMEOUT_MS,
      headless: env.HEADLESS,
      outboundLogContext: 'POST /api/profile/posts'
    });

    res.json({
      ok: true,
      username: body.username.replace(/^@+/, ''),
      count: items.length,
      analysis,
      dashboard,
      warnings,
      debug,
      items
    });
  } catch (e) {
    next(e);
  }
};

export const getProfilePosts: RequestHandler = async (req, res, next) => {
  try {
    const env = getEnv();
    const username = String(req.query.username || req.query.user || '').trim();
    const parsed = profileSchema.parse({
      username,
      limit: req.query.limit
    });
    const { items, analysis, dashboard, warnings, debug } = await scrapeUserPosts(parsed.username, {
      limit: parsed.limit,
      timeoutMs: env.SCRAPER_TIMEOUT_MS,
      headless: env.HEADLESS,
      outboundLogContext: 'GET /api/profile/posts'
    });

    res.json({
      ok: true,
      username: parsed.username.replace(/^@+/, ''),
      count: items.length,
      analysis,
      dashboard,
      warnings,
      debug,
      items
    });
  } catch (e) {
    next(e);
  }
};
