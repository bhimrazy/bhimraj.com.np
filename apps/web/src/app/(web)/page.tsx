import type { Metadata } from "next";
import BeyondSection from "@/components/homepage/beyond-section";
import ContactSection from "@/components/homepage/contact-section";
import ExperienceSection from "@/components/homepage/experience-section";
import HeroSection from "@/components/homepage/hero-section";
import ResourcesSection from "@/components/homepage/resources-section";
import SelectedWork from "@/components/homepage/selected-work";
import WritingSection from "@/components/homepage/writing-section";
import { JsonLd } from "@/components/json-ld";
import { SectionSeparator } from "@/components/section-separator";
import {
  buildProfilePageJsonLd,
  buildWebSiteJsonLd,
} from "@/lib/structured-data";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/*
 * Who he is (hero), the lines of work side by side (01), the evidence across
 * all of them (02), how he thinks (03), what he learns from (04), what others say
 * and life away from work (05), and how to reach him (06).
 */
export default function Home() {
  return (
    <main>
      <JsonLd data={[buildProfilePageJsonLd(), buildWebSiteJsonLd()]} />
      <HeroSection />
      <SectionSeparator />
      <ExperienceSection />
      <SectionSeparator />
      <SelectedWork />
      <SectionSeparator />
      <WritingSection />
      <SectionSeparator />
      <ResourcesSection index="04" />
      <SectionSeparator />
      <BeyondSection />
      <ContactSection index="06" />
    </main>
  );
}
