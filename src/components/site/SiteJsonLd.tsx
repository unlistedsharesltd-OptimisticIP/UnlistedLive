import { siteConfig } from "@/config/site";

/** Organization + WebSite schema for every public page (name, logo, contact, site search). */
export function SiteJsonLd() {
  const base = siteConfig.url.replace(/\/$/, "");
  const { office } = siteConfig;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${base}/#organization`,
      name: siteConfig.name,
      url: base,
      logo: `${base}/logo.png`,
      email: office.email,
      telephone: office.phone,
      address: {
        "@type": "PostalAddress",
        streetAddress: office.address,
        addressLocality: "Navi Mumbai",
        addressRegion: "Maharashtra",
        postalCode: "400708",
        addressCountry: "IN",
      },
      contactPoint: { "@type": "ContactPoint", contactType: "customer service", telephone: office.phone, email: office.email, areaServed: "IN" },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${base}/#website`,
      name: siteConfig.name,
      url: base,
      publisher: { "@id": `${base}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${base}/shares?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
  ];
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />;
}
