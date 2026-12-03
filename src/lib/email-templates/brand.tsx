import * as React from 'react'

import { Img, Section } from '@react-email/components'
import logo from '@/assets/site/gravity-pants-logo.png.asset.json'

// Exact Gravity Pants artwork, shared by every transactional email.
export const LOGO_URL =
  `https://gravitypants.com${logo.url}`

export function EmailHeader() {
  return (
    <Section style={header}>
      <Img src={LOGO_URL} alt="Gravity Pants" width={240} height={45} style={logoImg} />
    </Section>
  )
}

const header = { padding: '0 0 24px', textAlign: 'center' as const }
const logoImg = { display: 'block', margin: '0 auto', maxWidth: '100%', height: 'auto' }

export const brandMain = {
  backgroundColor: '#ffffff',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif',
}
export const brandContainer = { padding: '32px 25px 20px' }
export const brandH1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: '#1D1D1F',
  letterSpacing: '-0.02em',
  margin: '0 0 20px',
}
export const brandText = {
  fontSize: '14px',
  color: '#55575d',
  lineHeight: '1.5',
  margin: '0 0 25px',
}
export const brandLink = { color: 'inherit', textDecoration: 'underline' }
export const brandButton = {
  backgroundColor: '#0071E3',
  color: '#ffffff',
  fontSize: '14px',
  border: '1px solid #0071E3',
  borderRadius: '8px',
  padding: '12px 20px',
  textDecoration: 'none',
}
export const brandFooter = { fontSize: '12px', color: '#999999', margin: '30px 0 0' }
// Rendered as a text child, which React may HTML-escape: keep this CSS free of >, &, and quotes.
export const brandDarkModeCss = `
  @media (prefers-color-scheme: dark) {
    .dm-btn { background-color: #ffffff !important; color: #0071E3 !important; }
  }
  [data-ogsc] .dm-btn { background-color: #ffffff !important; color: #0071E3 !important; }
  [data-ogsb] .dm-btn { background-color: #ffffff !important; color: #0071E3 !important; }
`
