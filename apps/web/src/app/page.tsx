import type { Metadata } from "next";
import { canonicalMetadata } from "@/lib/site";

import { Hero } from "@/components/Hero";
import { FeatureGrid } from "@/components/FeatureGrid";
import { HowItWorksTeaser } from "@/components/HowItWorksTeaser";
import { SecuritySection } from "@/components/SecuritySection";
import { CTASection } from "@/components/CTASection";

export const metadata: Metadata = {
  title: "NUSARTA — Enterprise Financial Management & Accounting System",
  description:
    "NUSARTA — Your Money. Your Business. Your Control. Ekosistem manajemen keuangan enterprise: Personal, Family, Business ERP, Double-Entry Accounting, Tax Center, & NUSARTA Connect.",
  alternates: canonicalMetadata("/"),
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <FeatureGrid />
      <HowItWorksTeaser />
      <SecuritySection />
      <CTASection />
    </>
  );
}
