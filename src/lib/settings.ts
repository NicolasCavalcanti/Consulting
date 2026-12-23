import { eq } from "drizzle-orm";
import { cache } from "react";
import { db, settings } from "@/db";
import type { L } from "@/content/types";

export type FounderEntry = { period: string; title: L; org: string; text: L };
export type SettingsShape = {
  company: { legalName: string; taxId: string; address: string; linkedin: string; email: string };
  scoring: { investment: number; urgency: number; authority: number; intent: number; high: number; qualifying: number };
  booking: {
    enabled: boolean; qualifiedOnly: boolean; timezone: string; durationMin: number; bufferMin: number;
    maxPerDay: number; minNoticeHours: number; horizonDays: number; weekly: Record<string, [string, string][]>;
    blockedDates: string[]; meetingUrl: string;
  };
  founder: {
    openToWork: boolean; bio: L; experience: FounderEntry[]; education: FounderEntry[]; certifications: string[];
    technologies: string[]; languages: L[]; photoUrl: string; cvPtFileId: string; cvEnFileId: string;
  };
  upsell: Record<string, string>;
};

export const DEFAULT_SETTINGS: SettingsShape = {
  company: { legalName: "", taxId: "", address: "", linkedin: "https://www.linkedin.com/in/nicolascavalcanti/", email: "contato@cavalcanticonsulting.com" },
  scoring: { investment: 30, urgency: 25, authority: 25, intent: 20, high: 70, qualifying: 40 },
  booking: {
    enabled: false, qualifiedOnly: true, timezone: "America/Sao_Paulo", durationMin: 30, bufferMin: 15, maxPerDay: 2,
    minNoticeHours: 24, horizonDays: 21,
    weekly: { "1": [], "2": [["14:00", "17:00"]], "3": [], "4": [["14:00", "17:00"]], "5": [], "6": [], "0": [] },
    blockedDates: [], meetingUrl: "",
  },
  founder: {
    openToWork: true,
    // Restricted to what the founder stated in the PRD. Anything else is added in the admin panel.
    bio: {
      pt: "Nicolas Cavalcanti lidera a Cavalcanti Consulting e atua na interseção entre Economia, Tecnologia, Gestão de Projetos e Transformação Corporativa. Seu trabalho é ajudar organizações a proteger investimentos estratégicos, reduzir riscos de transformação e converter iniciativas corporativas em valor financeiro mensurável.",
      en: "Nicolas Cavalcanti leads Cavalcanti Consulting and works at the intersection of Economics, Technology, Project Management and Corporate Transformation. The work: helping organizations protect strategic investments, reduce transformation risk and convert corporate initiatives into measurable financial value.",
    },
    experience: [], education: [], certifications: [], technologies: [], languages: [], photoUrl: "", cvPtFileId: "", cvEnFileId: "",
  },
  upsell: {
    "project-health-check": "project-intelligence-report",
    "project-intelligence-report": "project-x-ray",
    "project-x-ray": "executive-assurance",
    "value-governance-kit": "value-blueprint",
    "value-blueprint": "executive-assurance",
  },
};

export const getSetting = cache(async <K extends keyof SettingsShape>(key: K): Promise<SettingsShape[K]> => {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  return { ...DEFAULT_SETTINGS[key], ...((row?.value as object) ?? {}) } as SettingsShape[K];
});

export async function saveSetting<K extends keyof SettingsShape>(key: K, value: SettingsShape[K]) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}
