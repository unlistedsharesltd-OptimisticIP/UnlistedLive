import { Suspense } from "react";
import { ComplianceBanner } from "@/components/site/ComplianceBanner";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { PageViewTracker } from "@/components/site/PageViewTracker";
import { SiteJsonLd } from "@/components/site/SiteJsonLd";
import { SourceTracker } from "@/components/site/SourceTracker";
import { WhatsAppButton } from "@/components/site/WhatsAppButton";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteJsonLd />
      <ComplianceBanner />
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <WhatsAppButton />
      <SourceTracker />
      {/* The pathname is runtime data, so the tracker sits behind Suspense. */}
      <Suspense fallback={null}>
        <PageViewTracker />
      </Suspense>
    </>
  );
}
