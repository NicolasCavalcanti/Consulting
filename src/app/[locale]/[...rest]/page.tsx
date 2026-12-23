import type { Locale } from "@/content/types";
import { movedOrNotFound } from "@/lib/moved";

export const generateStaticParams = () => [];
export default async function Page({ params }: { params: Promise<{ locale: Locale; rest: string[] }> }) {
  const { locale, rest } = await params;
  await movedOrNotFound(locale, `/${rest.join("/")}`);
}
