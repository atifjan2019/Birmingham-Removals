"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Phone, Shield, Star, Award } from "lucide-react";
import Link from "next/link";
import Step1MoveType from "./Step1MoveType";
import Step2Bedrooms from "./Step2Bedrooms";
import Step2FromPostcode from "./Step2FromPostcode";
import Step3ToPostcode from "./Step3ToPostcode";
import Step4MoveDate from "./Step4MoveDate";
import StepLoadingHelp, { loadingHelpExtra } from "./StepLoadingHelp";
import Step5Loading from "./Step5Loading";
import Step6LeadCapture from "./Step6LeadCapture";
import Step7Success from "./Step7Success";
import { SITE_SETTINGS_FALLBACK, telHref } from "@/lib/siteSettings";
import { captureAbandonedLead } from "@/app/actions/booking";

// Steps: 1=MoveType, 2=Bedrooms(conditional), 3=FromPostcode, 4=ToPostcode, 5=MoveDate,
// 6=LoadingHelp (who loads and unloads), 7=Loading, 8=LeadCapture, 9=Success

const slideVariants = {
  enter: (dir) => ({ x: dir > 0 ? 300 : -300, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir) => ({ x: dir > 0 ? -300 : 300, opacity: 0 }),
};

const trustItems = [
  { icon: Shield, label: "Fully Insured" },
  { icon: Star, label: "500+ Moves" },
  { icon: Award, label: "5-Star Rated" },
];

function normalizePostcodeParam(value) {
  return String(value || "").trim().toUpperCase();
}

function getStoredQuoteLead(key) {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(key) || "";
}

function setStoredQuoteLead(key, value) {
  if (typeof window === "undefined") return;
  if (value) window.sessionStorage.setItem(key, value);
  else window.sessionStorage.removeItem(key);
}

function createLeadId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function hasMeaningfulField(data) {
  return Boolean(
    data.moveType ||
      data.fromPostcode ||
      data.toPostcode ||
      data.moveDate ||
      data.fullName ||
      data.phone ||
      data.email ||
      data.flexibleDates ||
      data.loadingHelp,
  );
}

function abandonedSignature(data) {
  return JSON.stringify({
    moveType: data.moveType || "",
    bedrooms: data.bedrooms || 0,
    fromPostcode: data.fromPostcode || "",
    toPostcode: data.toPostcode || "",
    moveDate: data.moveDate || "",
    flexibleDates: Boolean(data.flexibleDates),
    loadingHelp: data.loadingHelp || "",
    fullName: data.fullName || "",
    phone: data.phone || "",
    email: data.email || "",
  });
}

export default function QuoteFunnel({ settings }) {
  const s = { ...SITE_SETTINGS_FALLBACK, ...(settings || {}) };
  const phoneHref = telHref(s.phone);
  const searchParams = useSearchParams();
  const router = useRouter();
  const typeParam = searchParams.get("type");
  const hasValidType =
    typeParam && ["house", "office", "flat", "items"].includes(typeParam);
  const fromParam = normalizePostcodeParam(searchParams.get("from"));
  const toParam = normalizePostcodeParam(searchParams.get("to"));
  const [prefilledRoute] = useState({
    from: Boolean(fromParam),
    to: Boolean(toParam),
  });

  // For house/flat with type param, start at bedrooms (step 2). For office/items, skip to step 3.
  const getInitialStep = () => {
    if (!hasValidType) return 1;
    if (typeParam === "house" || typeParam === "flat") return 2;
    if (!prefilledRoute.from) return 3;
    if (!prefilledRoute.to) return 4;
    return 5; // office/items skip bedrooms and any postcodes already sent from the hero form
  };

  const [step, setStep] = useState(getInitialStep());
  const [detailsToken, setDetailsToken] = useState("");
  const [direction, setDirection] = useState(1);
  const [abandonedLeadId] = useState(() => {
    const existing = getStoredQuoteLead("br_quote_abandoned_lead_id");
    const next = existing || createLeadId();
    setStoredQuoteLead("br_quote_abandoned_lead_id", next);
    return next;
  });
  const [abandonedBookingId, setAbandonedBookingId] = useState(() =>
    getStoredQuoteLead("br_quote_abandoned_booking_id"),
  );
  const [isCompletingBooking, setIsCompletingBooking] = useState(false);
  const [data, setData] = useState({
    moveType: hasValidType ? typeParam : "",
    bedrooms: 1,
    fromPostcode: fromParam,
    toPostcode: toParam,
    moveDate: "",
    flexibleDates: false,
    loadingHelp: "",
    // Sent with the enquiry; holds the loading help answer as a readable label.
    extras: [],
    fullName: "",
    phone: "",
    email: "",
  });
  const hasUserInteracted = useRef(false);
  const captureDisabled = useRef(false);
  const lastCapturedSignature = useRef("");

  const needsBedrooms = data.moveType === "house" || data.moveType === "flat";

  const isStepEnabled = (stepId) => {
    if (stepId === 2) return needsBedrooms;
    if (stepId === 3) return !prefilledRoute.from;
    if (stepId === 4) return !prefilledRoute.to;
    return true;
  };

  const getNextStep = (currentStep) => {
    for (let next = currentStep + 1; next <= 9; next += 1) {
      if (isStepEnabled(next)) return next;
    }
    return currentStep;
  };

  const getPreviousStep = (currentStep) => {
    for (let prev = currentStep - 1; prev >= 1; prev -= 1) {
      if (prev === 7) continue;
      if (isStepEnabled(prev)) return prev;
    }
    return currentStep;
  };

  const replaceQuoteParams = (updates) => {
    const params = new URLSearchParams(searchParams.toString());
    const routeParams = {
      from: data.fromPostcode,
      to: data.toPostcode,
      ...updates,
    };

    Object.entries(routeParams).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });

    const query = params.toString();
    router.replace(query ? `/quote?${query}` : "/quote", { scroll: false });
  };

  const goNext = () => {
    setDirection(1);
    // Clean up URL param when leaving step 1, update to reflect actual selection
    if (step === 1 && data.moveType) {
      replaceQuoteParams({ type: data.moveType });
    }
    setStep(getNextStep(step));
  };

  const goBack = () => {
    setDirection(-1);
    const previousStep = getPreviousStep(step);
    // When going back to step 1, clear the URL param
    if (previousStep === 1) {
      replaceQuoteParams({ type: null });
    }
    setStep(previousStep);
  };

  const completeBooking = (result) => {
    captureDisabled.current = true;
    setIsCompletingBooking(true);
    // The enquiry's own link to the move details form, shown on the success step.
    setDetailsToken(result?.detailsToken || "");
    setStoredQuoteLead("br_quote_abandoned_lead_id", "");
    setStoredQuoteLead("br_quote_abandoned_booking_id", "");
    setDirection(1);
    setStep(getNextStep(step));
  };

  const update = (fields) => {
    hasUserInteracted.current = true;
    setData((prev) => ({ ...prev, ...fields }));
  };

  useEffect(() => {
    if (
      captureDisabled.current ||
      isCompletingBooking ||
      !hasUserInteracted.current ||
      step >= 9 ||
      !hasMeaningfulField(data)
    ) {
      return undefined;
    }

    const signature = abandonedSignature(data);
    if (signature === lastCapturedSignature.current) return undefined;

    const timeout = setTimeout(async () => {
      try {
        const result = await captureAbandonedLead({
          ...data,
          abandonedLeadId,
          abandonedBookingId,
        });

        if (result?.success && result.bookingId) {
          lastCapturedSignature.current = signature;
          if (!abandonedBookingId || abandonedBookingId !== result.bookingId) {
            setAbandonedBookingId(result.bookingId);
            setStoredQuoteLead("br_quote_abandoned_booking_id", result.bookingId);
          }
        }
      } catch (error) {
        console.error("Failed to capture abandoned quote:", error);
      }
    }, 1200);

    return () => clearTimeout(timeout);
  }, [data, step, abandonedLeadId, abandonedBookingId, isCompletingBooking]);

  // Calculate progress (exclude loading step from count)
  const getProgressPercent = () => {
    const visibleSteps = [1, 2, 3, 4, 5, 6, 8].filter(isStepEnabled);
    const progressStep = step === 7 ? 6 : step;
    const index = visibleSteps.indexOf(progressStep);

    if (index === -1) return 100;

    return Math.min(Math.round(((index + 1) / visibleSteps.length) * 100), 100);
  };

  const getStepLabel = () => {
    const visibleSteps = [1, 2, 3, 4, 5, 6, 8].filter(isStepEnabled);
    const index = visibleSteps.indexOf(step);

    if (step === 7) return ""; // loading step
    if (step === 8) return "Almost there";
    if (step === 9) return "";
    return `Step ${index + 1} of ${visibleSteps.length}`;
  };

  const progressPercent = getProgressPercent();

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-red-50/30 flex flex-col">
      {/* Mini header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-200/60 shadow-sm">
        <div className="max-w-2xl mx-auto px-4 flex items-center justify-between h-14">
          <Link href="/" className="flex items-center">
            {/* Plain <img> (not next/image) so the versioned
                /api/site-image/logo?v=… route works — next/image rejects a
                local src with a query string unless images.localPatterns is
                configured, which crashed this page. Matches Navbar/AdminShell. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={s.logoUrl || "/images/logo.webp"}
              alt="Birmingham Removals"
              width={180}
              height={58}
              className="h-10 w-auto"
            />
          </Link>
          {s.showPhone && (
            <a
              href={phoneHref}
              className="flex items-center gap-1.5 text-muted hover:text-gray-900 transition-colors text-sm"
            >
              <Phone className="w-4 h-4" />
              <span className="hidden sm:inline">{s.phone}</span>
            </a>
          )}
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-2xl">
          {/* Card */}
          <div className="bg-white rounded-2xl border border-gray-200/60 shadow-xl shadow-gray-200/40 overflow-hidden">
            {/* Progress bar */}
            {step <= 8 && step !== 7 && (
              <div className="px-6 pt-6 pb-0">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted">
                    {getStepLabel()}
                  </span>
                  <span className="text-xs text-primary font-semibold">
                    {Math.round(progressPercent)}%
                  </span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Step content */}
            <div className="p-6 min-h-[380px] overflow-hidden relative">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={step}
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                >
                  {step === 1 && (
                    <Step1MoveType
                      value={data.moveType}
                      onChange={(v) => update({ moveType: v })}
                      onNext={goNext}
                    />
                  )}
                  {step === 2 && (
                    <Step2Bedrooms
                      bedrooms={data.bedrooms}
                      onChange={(v) => update({ bedrooms: v })}
                      onNext={goNext}
                      onBack={goBack}
                    />
                  )}
                  {step === 3 && (
                    <Step2FromPostcode
                      value={data.fromPostcode}
                      onChange={(v) => update({ fromPostcode: v })}
                      onNext={goNext}
                      onBack={goBack}
                    />
                  )}
                  {step === 4 && (
                    <Step3ToPostcode
                      value={data.toPostcode}
                      fromPostcode={data.fromPostcode}
                      onChange={(v) => update({ toPostcode: v })}
                      onNext={goNext}
                      onBack={goBack}
                    />
                  )}
                  {step === 5 && (
                    <Step4MoveDate
                      date={data.moveDate}
                      flexible={data.flexibleDates}
                      fromPostcode={data.fromPostcode}
                      onChangeDate={(v) => update({ moveDate: v })}
                      onChangeFlexible={(v) => update({ flexibleDates: v })}
                      onNext={goNext}
                      onBack={goBack}
                    />
                  )}
                  {step === 6 && (
                    <StepLoadingHelp
                      value={data.loadingHelp}
                      onChange={(v) => update({ loadingHelp: v, extras: [loadingHelpExtra(v)].filter(Boolean) })}
                      onNext={goNext}
                      onBack={goBack}
                    />
                  )}
                  {step === 7 && (
                    <Step5Loading
                      fromPostcode={data.fromPostcode}
                      moveDate={data.moveDate}
                      onComplete={goNext}
                    />
                  )}
                  {step === 8 && (
                    <Step6LeadCapture
                      data={data}
                      abandonedBookingId={abandonedBookingId}
                      abandonedLeadId={abandonedLeadId}
                      onChange={update}
                      onSubmitStart={() => setIsCompletingBooking(true)}
                      onSubmitError={() => setIsCompletingBooking(false)}
                      onSubmit={completeBooking}
                      onBack={goBack}
                    />
                  )}
                  {step === 9 && <Step7Success data={data} detailsToken={detailsToken} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Trust icons */}
          <div className="flex items-center justify-center gap-6 mt-6">
            {trustItems.map((item, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <item.icon className="w-4 h-4 text-primary" />
                <span className="text-xs text-muted">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
