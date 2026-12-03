"use client";

import { useState } from "react";
import { formatINR } from "@/lib/format";

export const ENQUIRE_EVENT = "oip:enquire";
export type EnquireDetail = { side: "buy" | "sell"; quantity: number };

/** Lot size × lots = total. Buy/Sell open and pre-fill the enquiry form (no online payment). */
export function LotCalculator({
  price,
  lotSize,
  onEnquire,
}: {
  price: number | null;
  lotSize: number | null;
  onEnquire: (detail: EnquireDetail) => void;
}) {
  const [lots, setLots] = useState(1);
  const shares = lots * (lotSize ?? 1);

  const enquire = (side: EnquireDetail["side"]) => {
    const detail = { side, quantity: shares };
    onEnquire(detail);
    window.dispatchEvent(new CustomEvent<EnquireDetail>(ENQUIRE_EVENT, { detail }));
  };

  const buttons = (
    <div className="mt-4 grid grid-cols-2 gap-2">
      <button type="button" onClick={() => enquire("buy")} className="btn-accent py-3">
        Buy
      </button>
      <button type="button" onClick={() => enquire("sell")} className="btn-outline py-3">
        Sell
      </button>
    </div>
  );

  if (!price || price <= 0 || !lotSize) {
    return (
      <div className="card p-5">
        <p className="text-lg font-bold text-brand">{price && price > 0 ? formatINR(price) : "Price on request"}</p>
        <p className="mt-1 text-sm text-muted">
          Send an enquiry and our team will share the current {price && price > 0 ? "lot size" : "price and lot size"}.
        </p>
        {buttons}
      </div>
    );
  }

  const lotPrice = price * lotSize;

  return (
    <div className="card p-5">
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Indicative price / share</dt>
          <dd className="font-semibold">{formatINR(price)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Lot size</dt>
          <dd className="font-semibold">{lotSize.toLocaleString("en-IN")} shares</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Lot price</dt>
          <dd className="font-semibold">{formatINR(lotPrice)}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-muted">Lots</dt>
          <dd className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Decrease lots"
              onClick={() => setLots((l) => Math.max(1, l - 1))}
              disabled={lots <= 1}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-lg font-semibold disabled:opacity-40"
            >
              −
            </button>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              aria-label="Number of lots"
              value={lots}
              onChange={(e) => setLots(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
              className="h-8 w-14 rounded-lg border border-border text-center text-sm font-semibold"
            />
            <button
              type="button"
              aria-label="Increase lots"
              onClick={() => setLots((l) => l + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-lg font-semibold"
            >
              +
            </button>
          </dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-border pt-3">
          <dt className="font-semibold">Total ({shares.toLocaleString("en-IN")} shares)</dt>
          <dd className="text-xl font-bold text-brand">{formatINR(lots * lotPrice)}</dd>
        </div>
      </dl>
      {buttons}
      <p className="mt-3 text-center text-xs text-muted">
        Indicative total. Our team confirms the final price before any transaction.
      </p>
    </div>
  );
}
