import { NextResponse } from "next/server";
import { t } from "@/content/ui";
import { consumeLoginToken, startSession } from "@/lib/auth";
import { esc } from "@/lib/email";
import { SITE_URL } from "@/lib/env";
import { allow } from "@/lib/ratelimit";
import { safeRedirect, toPublic } from "@/lib/routes";

/** GET only shows a button. The token is spent by the POST, so link scanners cannot burn or use it. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const pt = t("pt").login, en = t("en").login;
  const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>${pt.confirmTitle}</title><body style="margin:0;background:#FBF7F2;color:#23292C;font-family:Lato,Arial,sans-serif;display:grid;place-items:center;min-height:100vh"><main style="padding:24px;max-width:420px"><img src="/brand/logo-horizontal.png" width="220" alt="Cavalcanti Consulting"><h1 style="color:#02294F;font-size:30px;margin:28px 0 8px">${pt.confirmTitle}</h1><p style="line-height:1.6">${pt.confirmText}<br><span lang="en" style="color:#526777">${en.confirmText}</span></p><form method="post"><input type="hidden" name="token" value="${esc(token)}"><button style="background:#02294F;color:#fff;border:0;border-radius:8px;font:700 16px Lato,Arial,sans-serif;padding:14px 24px;min-height:48px;cursor:pointer">${pt.title} / <span lang="en">${en.title}</span></button></form></main></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
export async function POST(req: Request) {
  const go = (p: string) => NextResponse.redirect(SITE_URL() + p, 303);
  if (!(await allow("verify", 30, 900))) return go(`${toPublic("pt", "/login")}?expired=1`);
  const token = String((await req.formData()).get("token") ?? "");
  const r = token ? await consumeLoginToken(token) : null;
  if (!r) return go(`${toPublic("pt", "/login")}?expired=1`);
  await startSession(r.user);
  return go(safeRedirect(r.redirectTo, r.user.role === "admin" ? "/admin" : toPublic(r.locale, "/workspace")));
}
