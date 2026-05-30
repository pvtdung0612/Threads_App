import type { RequestHandler } from 'express';
import { z } from 'zod';
import { getEnv } from '../config/env.js';
import { scrapeThreadsSearch } from '../services/threads/scrapeThreadsSearch.js';

const searchSchema = z.object({
  q: z.string().trim().min(1, 'Thiếu từ khóa'),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20)
});

export const postSearch: RequestHandler = async (req, res, next) => {
  try {
    const env = getEnv();
    const body = searchSchema.parse(req.body);
    const { items, warnings, debug } = await scrapeThreadsSearch(body.q, {
      limit: body.limit,
      timeoutMs: env.SCRAPER_TIMEOUT_MS,
      headless: env.HEADLESS,
      outboundLogContext: 'POST /api/search'
    });

    res.json({
      ok: true,
      query: body.q,
      count: items.length,
      warnings,
      debug,
      items
    });
  } catch (e) {
    next(e);
  }
};

export const getSearch: RequestHandler = async (req, res, next) => {
  try {
    const env = getEnv();
    const q = String(req.query.q || '').trim();
    const parsed = searchSchema.parse({
      q,
      limit: req.query.limit
    });
    const { items, warnings, debug } = await scrapeThreadsSearch(parsed.q, {
      limit: parsed.limit,
      timeoutMs: env.SCRAPER_TIMEOUT_MS,
      headless: env.HEADLESS,
      outboundLogContext: 'GET /api/search'
    });

    res.json({
      ok: true,
      query: parsed.q,
      count: items.length,
      warnings,
      debug,
      items
    });
  } catch (e) {
    next(e);
  }
};
