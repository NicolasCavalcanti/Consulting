import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { BookingForm, CancelBooking } from "@/components/forms";
import { availableSlots, bookingByToken, formatWhen, opportunityForBooking } from "@/lib/booking";
import { toPublic } from "@/lib/routes";
import { HREFLANG } from "@/lib/seo";

type P = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ t?: string; b?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: t((await params).locale).booking.title, robots: { index: false, follow: false }, referrer: "no-referrer" };
}
export default async function Page({ params, searchParams }: P) {
  const [{ locale }, q] = await Promise.all([params, searchParams]);
  const d = t(locale);
  const mine = q.b ? await bookingByToken(q.b) : null;
  const open = !mine ? await opportunityForBooking(q.t) : null;
  const editable = mine?.booking.status === "confirmed" && mine.booking.startsAt > new Date();
  const slots = mine ? (editable ? await availableSlots(mine.booking.id) : []) : open ? await availableSlots() : [];
  return (
    <div className="wrap py-10 md:py-16"><h1 className="h-page">{d.booking.title}</h1><div className="mt-10 max-w-3xl">
      {mine ? (
        <div className="grid gap-12">
          <section className="panel"><h2 className="h-item">{d.booking.current}</h2><p className="mt-2 text-lg">{formatWhen(mine.booking.startsAt, mine.booking.visitorTimezone, locale)}</p><div className="mt-5">{mine.booking.status === "canceled" ? <p>{d.booking.canceled}</p> : editable ? <CancelBooking token={q.b!} d={d.booking} /> : <p>{d.booking.past}</p>}</div></section>
          {editable && <section><h2 className="h-section mb-6">{d.booking.reschedule}</h2><BookingForm locale={locale} slots={slots.map((s) => s.toISOString())} token={q.b!} mode="move" d={d.booking} f={d.form} locTag={HREFLANG[locale]} /></section>}
        </div>
      ) : open ? <><h2 className="h-section mb-6">{d.booking.choose}</h2><BookingForm locale={locale} slots={slots.map((s) => s.toISOString())} token={q.t!} mode="new" d={d.booking} f={d.form} locTag={HREFLANG[locale]} /></>
        : <div className="panel"><p className="text-lg font-bold text-navy">{d.booking.needBrief}</p><p className="mt-2">{d.booking.needBriefText}</p><Link className="btn mt-6" href={toPublic(locale, "/contact")}>{d.cta.brief}</Link></div>}
    </div></div>
  );
}
