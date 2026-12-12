import {
  Body,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import { emailTailwindConfig } from "@/emails/theme";

export type FeedbackEmailProps = {
  message: string;
  reason?: string;
  name?: string;
  email?: string;
  path?: string;
  referrer?: string;
  ip: string;
  userAgent: string;
};

function MetaRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <Row>
      <Column className="text-warm-muted w-[84px] py-1.5 align-top text-[12px]">
        {label}
      </Column>
      <Column className="text-warm-text py-1.5 text-[13px] break-words">
        {value}
      </Column>
    </Row>
  );
}

export function FeedbackEmail(props: FeedbackEmailProps) {
  const who = props.name || "Anonymous";
  return (
    <Html>
      <Tailwind config={emailTailwindConfig}>
        <Head />
        <Preview>{`New site feedback from ${who}`}</Preview>
        <Body className="bg-warm-page text-warm-text p-6 font-sans">
          <Container className="border-warm-border bg-warm-card mx-auto max-w-[540px] rounded-2xl border">
            <Section className="px-9 pt-9 pb-8">
              <Text className="text-warm-accent m-0 mb-3 text-[12px] font-semibold tracking-[1.5px] uppercase">
                New feedback
              </Text>
              <Heading className="font-display text-warm-text m-0 text-[22px] font-bold">
                {who}
              </Heading>
              {props.email ? (
                <Text className="text-warm-muted m-0 mt-1 text-[14px]">
                  Reply to{" "}
                  <Link
                    href={`mailto:${props.email}`}
                    className="text-warm-accent font-medium no-underline"
                  >
                    {props.email}
                  </Link>
                </Text>
              ) : (
                <Text className="text-warm-muted m-0 mt-1 text-[14px]">
                  No email — anonymous
                </Text>
              )}

              {props.reason ? (
                <Text className="border-warm-border bg-warm-bg text-warm-muted m-0 mt-5 mb-0 inline-block rounded-full border px-3 py-1.5 text-[12px]">
                  Looking for{" "}
                  <span className="text-warm-text font-semibold">
                    {props.reason}
                  </span>
                </Text>
              ) : null}

              <Section className="border-warm-border bg-warm-bg mt-5 rounded-xl border px-5 py-4">
                <Text className="text-warm-text m-0 text-[15px] leading-[1.65] whitespace-pre-wrap">
                  {props.message}
                </Text>
              </Section>

              <Hr className="border-warm-border my-7" />

              <Text className="text-warm-muted m-0 mb-2 text-[11px] font-semibold tracking-[0.8px] uppercase">
                Context
              </Text>
              <Section>
                <MetaRow label="Page" value={props.path} />
                <MetaRow label="Referrer" value={props.referrer} />
                <MetaRow label="IP" value={props.ip} />
                <MetaRow label="Device" value={props.userAgent} />
              </Section>
            </Section>
          </Container>
          <Text className="text-warm-muted mx-auto mt-5 max-w-[540px] text-center text-[12px] tracking-[0.3px]">
            Sent from the feedback widget at bhimraj.com.np
          </Text>
        </Body>
      </Tailwind>
    </Html>
  );
}
