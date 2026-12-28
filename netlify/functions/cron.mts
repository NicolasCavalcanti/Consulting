import type { Config } from "@netlify/functions";

/**
 * Calls the app's own maintenance route: retries, reminders and retention.
 * Every 30 minutes, not more: each call wakes the database, and the free plan has a monthly compute limit.
 */
export default async function maintenance() {
  const res = await fetch(`${process.env.URL}/api/cron`, {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
    signal: AbortSignal.timeout(28_000),
  });
  console.log("cron", res.status, (await res.text()).slice(0, 500));
  if (!res.ok) throw new Error(`Maintenance route answered ${res.status}.`);
}

export const config: Config = { schedule: "*/30 * * * *" };
