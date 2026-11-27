"use client";

import { useState } from "react";
import { Users, User, ArrowRight, ArrowLeft } from "lucide-react";

// Who loads and unloads the van. The answer travels with the enquiry as one
// of its extras, so the admin, both emails and the move details PDF show it
// with no other change. It carries no price of its own (quoteCalculator only
// prices the extras it names), so it never moves the estimate.
export const LOADING_HELP_OPTIONS = [
  {
    id: "crew",
    icon: Users,
    label: "Yes, load and unload for me",
    note: "Our team carries everything to the van, loads it safely and unloads at the new address.",
    extra: "Loading help: our team loads and unloads",
  },
  {
    id: "self",
    icon: User,
    label: "No, I'll load and unload myself",
    note: "We bring the van and driver. You and your helpers do the lifting.",
    extra: "Loading help: customer loads and unloads",
  },
];

export const loadingHelpExtra = (id) => LOADING_HELP_OPTIONS.find((o) => o.id === id)?.extra;

export default function StepLoadingHelp({ value, onChange, onNext, onBack }) {
  const [error, setError] = useState("");

  const handleContinue = () => {
    if (!value) {
      setError("Please choose one option");
      return;
    }
    setError("");
    onNext();
  };

  return (
    <div>
      <h2 className="font-[family-name:var(--font-space)] text-2xl font-bold text-gray-900 mb-1">
        Do you need help loading and unloading?
      </h2>
      <p className="text-muted text-sm mb-6">
        This tells us how many people to send with the van.
      </p>

      <div className="grid gap-3" role="radiogroup" aria-label="Loading and unloading">
        {LOADING_HELP_OPTIONS.map((option) => {
          const selected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                onChange(option.id);
                setError("");
              }}
              className={`flex items-start gap-4 p-5 rounded-xl border-2 text-left transition-all duration-200 cursor-pointer ${
                selected
                  ? "border-primary bg-primary/5 shadow-md shadow-primary/10"
                  : "border-gray-200 bg-gray-50/50 hover:border-gray-300 hover:bg-gray-50"
              }`}
            >
              <div
                className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center transition-colors ${
                  selected ? "bg-primary/10" : "bg-gray-100"
                }`}
              >
                <option.icon className={`w-6 h-6 ${selected ? "text-primary" : "text-gray-500"}`} />
              </div>
              <div>
                <div className={`text-sm font-semibold ${selected ? "text-primary" : "text-gray-900"}`}>
                  {option.label}
                </div>
                <div className="text-sm text-muted mt-1">{option.note}</div>
              </div>
            </button>
          );
        })}
      </div>

      {error && <p className="text-red-500 text-sm mt-3">{error}</p>}

      <div className="flex items-center justify-between mt-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-muted hover:text-gray-900 transition-colors text-sm font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <button
          type="button"
          onClick={handleContinue}
          className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-primary text-white font-semibold rounded-xl hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 cursor-pointer"
        >
          Continue
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
