import type { Config } from "@netlify/functions";
import { cronSecret } from "../../src/lib/crypto";

/**
 * Calls the app's own maintenance route: retries, reminders and retention.
 * Every 3 hours, not more: each call starts the server and the database, and both free plans have a monthly limit.
 * What cannot wait is retried on the spot: e-mails in src/lib/email.ts, reports when the buyer opens the library.
 */
export default async function maintenance() {
  const res = await fetch(`${process.env.URL}/api/cron`, {
    headers: { authorization: `Bearer ${cronSecret()}` },
    signal: AbortSignal.timeout(28_000),
  });
  console.log("cron", res.status, (await res.text()).slice(0, 500));
  if (!res.ok) throw new Error(`Maintenance route answered ${res.status}.`);
}

export const config: Config = { schedule: "0 */3 * * *" };
