import { z } from "zod";
import { CLIENT_EVENTS, parseAttribution, track, type EventName } from "@/lib/ops";
import { allow } from "@/lib/ratelimit";

const Body = z.object({
  name: z.enum(CLIENT_EVENTS as [EventName, ...EventName[]]), locale: z.enum(["pt", "en"]), path: z.string().max(200).regex(/^\/[^?#]*$/),
  sessionId: z.uuid().optional(), attribution: z.unknown(), props: z.record(z.string().max(40), z.union([z.string().max(80), z.number()])).refine((o) => Object.keys(o).length <= 5).default({}),
});
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > 8000) return new Response(null, { status: 413 });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return new Response(null, { status: 400 });
  if (/bot|crawl|spider|headless|lighthouse/i.test(req.headers.get("user-agent") ?? "") && process.env.APP_ENV !== "test") return new Response(null, { status: 204 });
  if (!(await allow("events", 120, 60))) return new Response(null, { status: 429 });
  await track(p.data.name, { ...p.data, attribution: parseAttribution(p.data.attribution) });
  return new Response(null, { status: 204 });
}
