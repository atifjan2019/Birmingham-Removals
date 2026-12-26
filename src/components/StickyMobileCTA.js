"use client";

import { useEffect, useRef, useState } from "react";
import { Phone, ArrowRight } from "lucide-react";
import Link from "next/link";
import { SITE_SETTINGS_FALLBACK, telHref } from "@/lib/siteSettings";
import { useQuoteModal } from "@/components/QuoteModalProvider";

export default function StickyMobileCTA({ settings }) {
  const { openQuote } = useQuoteModal();
  const s = { ...SITE_SETTINGS_FALLBACK, ...(settings || {}) };
  const phoneHref = telHref(s.phone);
  const [visible, setVisible] = useState(false);
  const bar = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 480);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Its height while it shows, for the cookie banner to sit above (globals.css).
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--sticky-cta-h", visible && bar.current ? `${bar.current.offsetHeight}px` : "0px");
    return () => root.style.setProperty("--sticky-cta-h", "0px");
  }, [visible]);

  return (
    <div
      ref={bar}
      aria-hidden={!visible}
      inert={!visible}
      className={`fixed bottom-0 inset-x-0 z-40 lg:hidden transition-transform duration-300 ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <div className="mx-3 mb-3 rounded-2xl bg-white/95 backdrop-blur border border-slate-200 shadow-[0_-8px_24px_rgba(11,30,63,0.18)] p-2 flex items-center gap-2">
        {s.showPhone && (
          <a
            href={phoneHref}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-[#0B1E3F] text-white font-bold text-sm"
          >
            <Phone className="w-4 h-4" />
            Call
          </a>
        )}
        {openQuote ? (
          <button
            onClick={openQuote}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-[#F97316] text-white font-bold text-sm hover:bg-[#EA580C] transition-colors"
          >
            Get Quote
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <Link
            href="/quote"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-[#F97316] text-white font-bold text-sm hover:bg-[#EA580C] transition-colors"
          >
            Get Quote
            <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
