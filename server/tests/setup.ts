// Runs before any test file imports application modules, so configuration is
// resolved against the isolated test environment and database.
process.env.NODE_ENV = 'test';
process.env.PORT = '4000';
process.env.DATABASE_URL = 'file:./test.db';
process.env.GENERATION_PROVIDER = 'template';
process.env.COOKIE_SECURE = 'false';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.SESSION_TTL_DAYS = '1';
process.env.LLM_FALLBACK_TO_TEMPLATE = 'true';
process.env.SERVE_CLIENT = 'false';
