import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import { emailTailwindConfig } from "@/emails/theme";

const TOPICS = [
  "Software engineering & what I'm building",
  "Open-source work across the PyTorch Lightning ecosystem",
  "AI & ML research worth your time",
];

export function WelcomeEmail() {
  return (
    <Html>
      <Tailwind config={emailTailwindConfig}>
        <Head />
        <Preview>
          You&apos;re in — occasional notes on engineering, OSS & AI. No spam.
        </Preview>
        <Body className="bg-warm-page text-warm-text p-6 font-sans">
          <Container className="border-warm-border bg-warm-card mx-auto max-w-[540px] rounded-2xl border">
            <Section className="px-10 pt-10 pb-9">
              <Text className="text-warm-accent m-0 mb-3 text-[12px] font-semibold tracking-[1.5px] uppercase">
                Newsletter
              </Text>
              <Heading className="font-display text-warm-text m-0 mb-4 text-[26px] font-bold">
                You&apos;re in 🎉
              </Heading>
              <Text className="text-warm-muted m-0 mb-7 text-[16px] leading-[1.7]">
                Hey 👋 Thanks for subscribing — really glad to have you here.
                You&apos;ll hear from me every now and then: no fixed schedule,
                no fluff, just things I think are worth sharing.
              </Text>

              <Text className="text-warm-text m-0 mb-3 text-[12px] font-semibold tracking-[0.8px] uppercase">
                What to expect
              </Text>
              <Section className="mb-8">
                {TOPICS.map((topic) => (
                  <Text
                    key={topic}
                    className="text-warm-muted m-0 mb-2.5 text-[15px] leading-[1.6]"
                  >
                    <span className="text-warm-accent font-bold">→</span>
                    &nbsp;&nbsp;{topic}
                  </Text>
                ))}
              </Section>

              <Hr className="border-warm-border my-0" />

              <Text className="text-warm-text m-0 mt-7 text-[16px] leading-[1.6]">
                Glad you&apos;re along for the ride.
              </Text>
              <Text className="text-warm-text m-0 mt-2 text-[16px] font-semibold">
                — Bhimraj
              </Text>
              <Text className="text-warm-muted m-0 mt-1 text-[13px]">
                Software Engineer ·{" "}
                <Link
                  href="https://bhimraj.com.np"
                  className="text-warm-accent font-medium no-underline"
                >
                  bhimraj.com.np
                </Link>
              </Text>
            </Section>
          </Container>
          <Text className="text-warm-muted mx-auto mt-5 max-w-[540px] text-center text-[12px] leading-[1.6] tracking-[0.3px]">
            You&apos;re receiving this because you subscribed at bhimraj.com.np
          </Text>
        </Body>
      </Tailwind>
    </Html>
  );
}
