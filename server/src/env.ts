// Load server/.env (if present) before anything reads process.env.
try {
  process.loadEnvFile();
} catch {
  // No .env file; use the real environment and built-in defaults.
}
