export const APP_CONFIG = {
  NAME: "MRM Outreach AI",
  VERSION: "1.0.0",
  API_PREFIX: "/api",
  DEFAULT_PAGE_SIZE: 25,
  MAX_PAGE_SIZE: 100,
  DEFAULT_DAILY_LIMIT: 50,
  MAX_DAILY_LIMIT: 2000,
  SUPPORT_EMAIL: "support@mrminfotech.com",
} as const;

export const REDIS_STREAMS = {
  WEBSITE_AUDIT: "outreach:website-audit",
  AI_ANALYSIS: "outreach:ai-analysis",
  DATA_PROCESSING: "outreach:data-processing",
  RESULTS: "outreach:results",
  DEAD_LETTER: "outreach:dead-letter",
} as const;
