import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { EmailHeader, brandButton, brandContainer, brandFooter, brandH1, brandMain, brandText } from './brand'
import { OFFER, OFFER_LINES } from '@/lib/stillframe/business-offer'

interface Props {
  name?: string
  deadline?: string
}

const BILLING = 'https://gravitypants.com/app/account/billing'
const strong = { ...brandText, color: '#1D1D1F', fontWeight: 'bold' as const, margin: '0 0 6px' }
const detail = { ...brandText, margin: '0 0 14px' }
const button = { ...brandButton, display: 'inline-block', margin: '0 0 28px' }

const Email = ({ name, deadline }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Nothing changes unless you choose. Here are your two options.</Preview>
    <Body style={brandMain}>
      <Container style={brandContainer}>
        <EmailHeader />
        <Heading style={brandH1}>Your Business plan is changing</Heading>
        <Text style={brandText}>{name ? `Hi ${name},` : 'Hi there,'}</Text>
        <Text style={brandText}>
          We've simplified Gravity Pants to three plans: Free, Starter and Team. The Business plan is no longer
          offered, and you're one of the customers still on it.
        </Text>
        <Text style={brandText}>
          Nothing changes unless you choose. Your Business plan keeps working at its current price. You have two
          options:
        </Text>
        <Text style={strong}>
          Move to Team for ${OFFER.teamNow} a month for {OFFER.teamMonths} months, then ${OFFER.teamLater} a month.
        </Text>
        <Text style={detail}>{OFFER_LINES.team}</Text>
        <Button style={button} href={`${BILLING}?offer=team`}>Move to Team</Button>
        <Text style={strong}>Move to Starter for ${OFFER.starter} a month.</Text>
        <Text style={detail}>{OFFER_LINES.starter}</Text>
        <Button style={button} href={`${BILLING}?offer=starter`}>Move to Starter</Button>
        <Text style={brandText}>
          You'll see the exact amount before you confirm, and any time left on your Business plan is credited.
          {deadline ? ` Please choose by ${deadline}.` : ''} If you do nothing, you stay on Business and we'll get in
          touch.
        </Text>
        <Text style={brandText}>Questions? Reply to this email.</Text>
        <Text style={brandText}>Gravity Pants</Text>
        <Text style={brandFooter}>
          Gravity Pants · You're getting this because you have a Gravity Pants Business plan.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Your Business plan is changing. Choose what happens next',
  displayName: 'Business plan options',
  previewData: { name: 'Jane', deadline: 'January 18, 2027' },
} satisfies TemplateEntry
