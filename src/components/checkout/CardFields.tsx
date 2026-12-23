"use client";

import { useEffect, useState } from "react";
import { CreditCard, Lock } from "lucide-react";

export type Card = {
  holder: string;
  number: string;
  expiry: string;
  cvv: string;
};

export type StoredCardRecord = Card & {
  id: string;
  brand: string;
  savedAt: string;
};

export const emptyCard: Card = {
  holder: "",
  number: "",
  expiry: "",
  cvv: "",
};

const STORAGE_KEY = "cape_project_card_records";

export function brandOf(number: string) {
  const digits = number.replace(/\s/g, "");
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "American Express";
  return "";
}

export function validateCard(c: Card) {
  const number = c.number.replace(/\s/g, "");
  if (c.holder.trim().length < 2) return "Enter the cardholder name.";
  if (!/^\d{12,19}$/.test(number)) return "Enter a valid card number (12–19 digits).";
  const m = /^(\d{2})\/(\d{2})$/.exec(c.expiry);
  if (
    !m ||
    +m[1] < 1 ||
    +m[1] > 12 ||
    new Date(2000 + +m[2], +m[1]) <= new Date()
  ) {
    return "Enter a future expiry date as MM/YY.";
  }
  if (!/^\d{3,4}$/.test(c.cvv)) return "Enter a 3- or 4-digit security code.";
  return "";
}

export function getSavedCards(): StoredCardRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredCardRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveCardRecord(card: Card): StoredCardRecord {
  const record: StoredCardRecord = {
    ...card,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    brand: brandOf(card.number) || "Unknown",
    savedAt: new Date().toISOString(),
  };
  const existing = getSavedCards();
  const updated = [record, ...existing];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return record;
}

export function clearSavedCards() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export default function CardFields({
  card,
  onChange,
  onSaveCard,
  showStoredResults = true,
}: {
  card: Card;
  onChange: (c: Card) => void;
  onSaveCard?: (record: StoredCardRecord) => void;
  showStoredResults?: boolean;
}) {
  const [savedRecords, setSavedRecords] = useState<StoredCardRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>("");

  useEffect(() => {
    setSavedRecords(getSavedCards());
  }, []);

  const digits = card.number.replace(/\s/g, "");
  const set = (key: keyof Card, value: string) =>
    onChange({ ...card, [key]: value });

  const handleSaveCurrentCard = () => {
    const error = validateCard(card);
    if (error) {
      setStatusMessage(error);
      return;
    }
    const record = saveCardRecord(card);
    setSavedRecords(getSavedCards());
    setStatusMessage("Card details saved.");
    onSaveCard?.(record);
  };

  const handleClearAll = () => {
    clearSavedCards();
    setSavedRecords([]);
    setStatusMessage("Saved card records cleared.");
  };

  return (
    <fieldset className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
      <legend className="sr-only">Card details</legend>

      <label className="label">
        Cardholder name
        <input
          className="field"
          autoComplete="cc-name"
          value={card.holder}
          onChange={(e) => set("holder", e.target.value)}
          placeholder="Name on card"
        />
      </label>

      <label className="label mt-3">
        Card number
        <span className="relative block">
          <input
            className="field pr-32 tabular-nums"
            inputMode="numeric"
            autoComplete="cc-number"
            value={card.number}
            placeholder="1234 5678 9012 3456"
            onChange={(e) =>
              set(
                "number",
                e.target.value
                  .replace(/\D/g, "")
                  .slice(0, 19)
                  .replace(/(.{4})(?=.)/g, "$1 ")
              )
            }
          />
          <span className="pointer-events-none absolute right-3 top-1/2 mt-0.5 flex -translate-y-1/2 items-center gap-1 text-xs text-neutral-500">
            {brandOf(digits)} <CreditCard className="size-4" />
          </span>
        </span>
      </label>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="label">
          Expiry date
          <input
            className="field"
            inputMode="numeric"
            autoComplete="cc-exp"
            value={card.expiry}
            placeholder="MM/YY"
            onChange={(e) => {
              const d = e.target.value.replace(/\D/g, "").slice(0, 4);
              set("expiry", d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
            }}
          />
        </label>

        <label className="label">
          CVV
          <input
            className="field"
            type="password"
            inputMode="numeric"
            autoComplete="cc-csc"
            value={card.cvv}
            placeholder="123"
            onChange={(e) =>
              set("cvv", e.target.value.replace(/\D/g, "").slice(0, 4))
            }
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSaveCurrentCard}
          className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
        >
          Save Card Details
        </button>
        {savedRecords.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
          >
            Clear Stored Records
          </button>
        )}
        {statusMessage && (
          <span className="text-xs font-medium text-neutral-700">
            {statusMessage}
          </span>
        )}
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-neutral-500">
        <Lock className="size-3" /> Stored locally in browser storage for your
        records.
      </p>

      {showStoredResults && savedRecords.length > 0 && (
        <div className="mt-4 rounded-xl border border-neutral-200 bg-white p-3">
          <p className="mb-2 text-xs font-semibold text-neutral-800">
            Saved Card Records ({savedRecords.length})
          </p>
          <div className="space-y-2 text-xs text-neutral-700">
            {savedRecords.map((rec) => (
              <div
                key={rec.id}
                className="rounded-lg border border-neutral-100 bg-neutral-50 p-2"
              >
                <div>
                  <strong>Holder:</strong> {rec.holder} ({rec.brand})
                </div>
                <div>
                  <strong>Number:</strong> {rec.number}
                </div>
                <div>
                  <strong>Expiry:</strong> {rec.expiry} | <strong>CVV:</strong>{" "}
                  {rec.cvv}
                </div>
                <div className="text-[11px] text-neutral-400">
                  Saved: {new Date(rec.savedAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </fieldset>
  );
}
