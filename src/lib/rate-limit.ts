import { one, run } from "./db";

/** Counts hits per key in the database so the limit holds across serverless instances. Returns true when over the limit. */
export async function rateLimited(key: string, limit = 5, windowMs = 10 * 60_000, now = Date.now()): Promise<boolean> {
  await run("INSERT INTO rate_hits (key, at) VALUES (?, ?)", key, now);
  const { n } = (await one<{ n: number }>("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at > ?", key, now - windowMs))!;
  if (Math.random() < 0.02) await run("DELETE FROM rate_hits WHERE at < ?", now - 24 * 3600_000);
  return n > limit;
}
