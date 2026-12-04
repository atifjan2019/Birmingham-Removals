import { BUSINESS } from "@/config/business";

/**
 * An area page title that fits a search result: the keyword, the fixed-price
 * promise and the brand when they fit in about 65 characters (Google cuts the
 * brand first), otherwise the keyword and the brand. Rendered as an absolute
 * title, because the brand is already in it.
 */
// Search Console (Oct to Dec 2026): area pages earned impressions but almost
// no clicks, and longer town names fell back to a bare "Removals X |
// Birmingham Removals". The title now leads with the two claims the pages
// already make, a fixed price and a quote in 30 minutes, and keeps to the
// 60 characters Google shows, dropping the longest options first.
export function areaTitle(name) {
  const options = [
    `Removals ${name} | Fixed Price, Free Quote in 30 Mins`,
    `Removals ${name} | Fixed Price, Quote in 30 Mins`,
    `Removals ${name} | Fixed Price, Fully Insured`,
    `Removals ${name} | Fixed-Price Movers`,
  ];
  return options.find((t) => t.length <= 60) || `Removals ${name}`;
}

export function makeMeta({ title, description, path, image, noindex, keywords, absoluteTitle }) {
  const url = `${BUSINESS.url}${path}`;
  const ogImage = image || BUSINESS.ogImage;
  return {
    // `absoluteTitle` bypasses the root layout's "%s | Birmingham Removals"
    // template so the title renders exactly as given (avoids a doubled brand
    // when the brand is already part of the title).
    title: absoluteTitle ? { absolute: title } : title,
    description,
    // The keywords meta tag is intentionally not emitted: Google has ignored it
    // since 2009 and it needlessly exposes targeting. `keywords` is accepted for
    // backwards compatibility with callers but deliberately not rendered.
    alternates: { canonical: url },
    robots: noindex
      ? { index: false, follow: true }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
    openGraph: {
      title,
      description,
      url,
      siteName: BUSINESS.name,
      images: [{ url: ogImage, width: 1200, height: 630 }],
      locale: "en_GB",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}
