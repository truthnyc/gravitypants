import * as React from "react";
import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text } from "@react-email/components";
import type { TemplateEntry } from "./registry";
import {
  AimanteEmailHeader,
  EmailHeader,
  brandButton,
  brandContainer,
  brandFooter,
  brandH1,
  brandLink,
  brandMain,
  brandText,
} from "./brand";

type Props = {
  confirmationUrl: string;
  aimante?: boolean;
};

const Email = ({ confirmationUrl, aimante = false }: Props) => {
  const letter = aimante ? "the Aimanté letter" : "the Gravity Pants newsletter";
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Confirm your subscription to {letter}.</Preview>
      <Body style={brandMain}>
        <Container style={brandContainer}>
          {aimante ? <AimanteEmailHeader /> : <EmailHeader />}
          <Heading style={brandH1}>Confirm your subscription</Heading>
          <Text style={brandText}>
            Thanks for asking to receive {letter}. Click the button below to confirm this email address.
          </Text>
          <Button style={brandButton} href={confirmationUrl}>Confirm my subscription</Button>
          <Text style={brandText}>
            This link expires in 24 hours. If you didn’t request this, you can ignore this email.
          </Text>
          <Text style={brandText}>
            If the button doesn’t work, copy this address into your browser:<br />
            <Link href={confirmationUrl} style={brandLink}>{confirmationUrl}</Link>
          </Text>
          <Text style={brandFooter}>{aimante ? "Aimanté · aimante.co" : "Gravity Pants · gravitypants.com"}</Text>
        </Container>
      </Body>
    </Html>
  );
};

export const template = {
  component: Email,
  subject: "Confirm your Gravity Pants newsletter subscription",
  displayName: "Gravity Pants newsletter confirmation",
  previewData: {
    confirmationUrl: "https://gravitypants.com/newsletter/confirmed",
    aimante: false,
  },
} satisfies TemplateEntry;

export const aimanteTemplate = {
  component: Email,
  subject: "Confirm your Aimanté letter subscription",
  displayName: "Aimanté letter confirmation",
  fromName: "Aimanté",
  previewData: {
    confirmationUrl: "https://aimante.co/newsletter/confirmed",
    aimante: true,
  },
} satisfies TemplateEntry;
