import { ABOUT_QUOTES } from "@/components/about/data";
import { Container } from "@/components/container";
import { QuoteCard } from "@/components/quote-card";
import { SectionHeading } from "@/components/section-heading";
import { OffTheClock } from "./off-the-clock";

/** The person behind the work: what others say, and life away from it. */
export default function BeyondSection() {
  return (
    <section id="beyond" className="scroll-mt-2 py-20 sm:py-24">
      <Container className="px-4 sm:px-8">
        <SectionHeading
          index="05"
          eyebrow="About"
          title="A little more about me"
          description="What people I've worked with say, and what I do when I'm not working."
          action={{ href: "/about", label: "More about me" }}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ABOUT_QUOTES.filter((quote) => quote.onHome).map((quote) => (
            <QuoteCard
              key={quote.text}
              quote={quote}
              className="flex flex-col justify-between gap-4 sm:max-lg:col-start-1"
            />
          ))}
          <OffTheClock />
        </div>
      </Container>
    </section>
  );
}
