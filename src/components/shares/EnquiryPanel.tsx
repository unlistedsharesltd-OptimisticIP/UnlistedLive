"use client";

import { useEffect, useRef, useState } from "react";
import { LeadForm } from "@/components/forms/LeadForm";
import { LotCalculator, type EnquireDetail } from "./LotCalculator";

/** Lot calculator whose Buy / Sell buttons open the enquiry form right below them. */
export function EnquiryPanel({ share }: { share: { id: string; name: string; price: number | null; lotSize: number | null } }) {
  const [enquiry, setEnquiry] = useState<EnquireDetail | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (enquiry) formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [enquiry]);

  return (
    <>
      <LotCalculator price={share.price} lotSize={share.lotSize} onEnquire={setEnquiry} />
      {enquiry && (
        <div ref={formRef} className="mt-3 scroll-mt-28">
          <LeadForm
            enquiryType="share_enquiry"
            title={`Enquire about ${share.name}`}
            submitLabel="Send enquiry"
            shareId={share.id}
            companyName={share.name}
            showQuantity
            showSide
            initial={enquiry}
          />
        </div>
      )}
    </>
  );
}
