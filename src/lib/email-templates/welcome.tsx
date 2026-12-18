import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { SALE_PLANS, TRIAL } from '@/lib/stillframe/plans-config'
import {
  EmailHeader,
  brandButton,
  brandContainer,
  brandFooter,
  brandH1,
  brandMain,
  brandText,
} from './brand'

interface Props {
  name?: string
}

const Email = ({ name }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Welcome to Gravity Pants — your Free plan is ready</Preview>
    <Body style={brandMain}>
      <Container style={brandContainer}>
        <EmailHeader />
        <Heading style={brandH1}>Welcome to Gravity Pants</Heading>
        <Text style={brandText}>{name ? `Hi ${name}` : 'Hi there'}</Text>
        <Text style={brandText}>
          Your {TRIAL.name} plan includes {TRIAL.exports} exports: the first without a watermark, then {TRIAL.exports - TRIAL.cleanExports} watermarked. No time limit and no card needed. Upload a few photos, turn them into a video ad, and
          preview it for every social channel — no editing experience needed.
        </Text>
        <Text style={brandText}>
          When you need more exports with no watermark, pick {SALE_PLANS.map((p) => p.name).join(' or ')}.
        </Text>
        <Button style={brandButton} href="https://gravitypants.com/app/reels">
          Make Your First Ad
        </Button>
        <Text style={brandFooter}>
          Gravity Pants · You're getting this because you have a Gravity Pants account.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Welcome to Gravity Pants',
  displayName: 'Welcome',
  previewData: { name: 'Jane' },
} satisfies TemplateEntry
