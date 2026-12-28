import type { DeploySucceededEvent } from "@netlify/functions";

/**
 * Each deploy empties the CDN, and the first visitor of a page would wait up to five seconds for a cold server.
 * This opens every page of the sitemap once, so visitors and search engines get the stored copy.
 */
const warmCache = {
  async deploySucceeded({ deploy }: DeploySucceededEvent) {
    if (deploy.context !== "production") return;
    const sitemap = await fetch(`${process.env.URL}/sitemap.xml`);
    const pages = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const answers: string[] = [];
    while (pages.length) {
      answers.push(...(await Promise.all(pages.splice(0, 8).map(async (url) => {
        try {
          const res = await fetch(url);
          await res.arrayBuffer();
          return `${res.status}`;
        } catch { return "failed"; } // A page left cold only costs its first visitor some seconds.
      }))));
    }
    console.log(`Opened ${answers.length} pages, ${answers.filter((a) => a !== "200").length} without success.`);
  },
};
export default warmCache;
