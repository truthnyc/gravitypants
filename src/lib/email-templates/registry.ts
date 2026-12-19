import type { ComponentType } from 'react'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
  /** Sender display name; defaults to the site name. */
  fromName?: string
}

import { template as welcome } from './welcome'
import { template as planStarted } from './plan-started'
import { template as paymentFailed } from './payment-failed'
import { template as planCancelled } from './plan-cancelled'
import { template as invite } from './team-invite'
import { template as supportTicket } from './support-ticket'
import { template as supportReply } from './support-reply'
import { template as brandRequest } from './brand-request'
import { template as weeklyReport } from './weekly-report'
import { template as clientInviteCopy } from './client-invite-copy'
import { template as directoryNotice } from './directory-notice'
import { template as brandApplication } from './brand-application'
import { template as trialSignup } from './trial-signup'
import { template as storageWarning } from './storage-warning'
import { template as businessPlanOptions } from './business-plan-options'
import { template as newsletterConfirmation, aimanteTemplate as aimanteNewsletterConfirmation } from './newsletter-confirmation'

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'storage-warning': storageWarning,
  'business-plan-options': businessPlanOptions,
  welcome,
  'plan-started': planStarted,
  'payment-failed': paymentFailed,
  'plan-cancelled': planCancelled,
  invite,
  'support-ticket': supportTicket,
  'support-reply': supportReply,
  'brand-request': brandRequest,
  'weekly-report': weeklyReport,
  'client-invite-copy': clientInviteCopy,
  'directory-notice': directoryNotice,
  'brand-application': brandApplication,
  'trial-signup': trialSignup,
  'newsletter-confirmation': newsletterConfirmation,
  'aimante-newsletter-confirmation': aimanteNewsletterConfirmation,
}
