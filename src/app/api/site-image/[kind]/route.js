import { getWorkerSettings } from "@/lib/workerApi";

// Serves the admin-uploaded site images (stored in D1 as base64 data URLs)
// as real image responses. Pages reference these URLs instead of inlining the
// data URLs into their markup — inlining put ~1.8 MB of base64 into every
// page's HTML (plus ~1 MB into its RSC payload), multiplying Vercel ISR write
// units roughly 6× site-wide. See lib/siteSettings.js, which rewrites the
// stored data URLs to /api/site-image/<kind>?v=<updatedAt>.
//
// Caching: the settings fetch inside getWorkerSettings() is shared with every
// page (24h window + "site-settings" tag), so this handler almost never hits
// the worker. The response is immutable because the URL is versioned — an
// admin upload changes ?v=, so stale CDN/browser copies are never served.

const KIND_FIELD = {
  logo: "logoUrl",
  "footer-logo": "footerLogoUrl",
  favicon: "faviconUrl",
};

// STATIC, NOT A FUNCTION PER REQUEST (4 Dec 2026). Run per request, this
// handler read the whole settings record (about 1.8 MB of base64 images) and
// decoded one, about a second of CPU each time; the CDN cache is per region,
// so every region's first visitor paid for it again, and it drove the team's
// Fluid Active CPU over its free allowance. Each kind is now built once and
// served as a static file. An admin upload calls revalidateTag("site-settings")
// (actions/settings.js), the tag on the settings fetch, which rebuilds these.
// The ?v= on the URL is ignored here; it only busts browser caches.
export const dynamic = "force-static";
export const revalidate = 86400;

export function generateStaticParams() {
  return Object.keys(KIND_FIELD).map((kind) => ({ kind }));
}

// Shipped images to fall back on when the worker cannot be read while the
// site is being built, so a worker outage never fails a deploy.
const FALLBACK = { logo: "/images/logo.webp", "footer-logo": "/images/logo.webp", favicon: "/favicon.ico" };
const building = () => process.env.NEXT_PHASE === "phase-production-build";

export async function GET(_request, { params }) {
  const { kind } = await params;
  const field = KIND_FIELD[kind];
  if (!field) return new Response("Not found", { status: 404 });

  let value;
  try {
    const settings = await getWorkerSettings();
    value = settings?.[field];
  } catch (error) {
    // At build time, point at the shipped image so the deploy succeeds; the
    // next revalidation replaces it with the uploaded one. At runtime, throw,
    // so the cache keeps serving the last good image instead of an error.
    if (building()) {
      return new Response(null, { status: 307, headers: { Location: FALLBACK[kind] } });
    }
    throw error;
  }

  const match =
    typeof value === "string"
      ? value.match(/^data:([^;,]+)(;base64)?,(.+)$/s)
      : null;
  if (!match) return new Response("Not found", { status: 404 });

  const [, mime, isBase64, data] = match;
  const body = isBase64
    ? Buffer.from(data, "base64")
    : Buffer.from(decodeURIComponent(data), "utf8");

  return new Response(body, {
    headers: {
      "Content-Type": mime,
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
    },
  });
}
