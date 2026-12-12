import { Container } from "@/components/container";
import { Separator } from "@/components/ui/separator";

/** Hairline between sections that fades out at both ends. */
export function SectionSeparator() {
  return (
    <Container>
      <Separator
        aria-hidden
        className="via-site-border bg-transparent bg-linear-to-r from-transparent to-transparent dark:bg-transparent dark:via-white/8"
      />
    </Container>
  );
}
