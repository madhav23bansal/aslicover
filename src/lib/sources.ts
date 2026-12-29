export type Source = { label: string; url: string };

/** Pages the rules and rights were checked against in December 2026. */
export const SOURCES = {
  faq: { label: 'IRDAI health insurance FAQ', url: 'https://irdai.gov.in/health-dept' },
  circular: {
    label: 'IRDAI master circular, May 2024',
    url: 'https://taxguru.in/corporate-law/master-circular-irdai-insurance-productsregulations-2024health-insurance.html',
  },
  deduction: { label: 'IRDAI circular, June 2020', url: 'https://taxguru.in/?p=725992' },
  ombudsman: { label: 'Council for Insurance Ombudsmen', url: 'https://www.cioins.co.in/' },
  consumables: {
    label: 'Business Standard, April 2021',
    url: 'https://www.business-standard.com/amp/article/pf/low-sum-insured-sub-limits-give-rise-to-partial-payouts-experts-121041301412_1.html',
  },
} satisfies Record<string, Source>;
