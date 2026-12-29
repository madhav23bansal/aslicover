/**
 * claims: retail (family floater + individual, excluding group and government) incurred claims ratio in %,
 *   calculated as claims / premium from Table 62, IRDAI Handbook on Indian Insurance Statistics 2024-25,
 *   for 2022-23, 2023-24 and 2024-25.
 * complaints: complaints per 10,000 claims, 2025-26, from insurers' NL-45 filings as collected by Ditto.
 */
export type Insurer = {
  name: string;
  match: RegExp;
  claims: [number, number, number] | null;
  complaints: number | null;
};

export const CLAIMS_SOURCE = {
  label: 'IRDAI Handbook 2024-25, Table 62 (individual and family floater policies)',
  url: 'https://irdai.gov.in/document-detail?documentId=8658868',
};
export const COMPLAINTS_SOURCE = {
  label: 'Insurer NL-45 filings for 2025-26, as collected by Ditto (second-hand)',
  url: 'https://joinditto.in/health-insurance/data-lab/',
};

const i = (name: string, match: RegExp, claims: Insurer['claims'], complaints: number | null): Insurer => ({
  name,
  match,
  claims,
  complaints,
});

export const INSURERS: Insurer[] = [
  i('HDFC ERGO', /hdfc\s*ergo/i, [83.1, 81.8, 89.9], 4.99),
  i('ICICI Lombard', /icici\s*lombard/i, [73.0, 71.6, 68.3], 20.64),
  i('Tata AIG', /tata\s*aig/i, [66.6, 71.1, 75.6], 12.56),
  i('Bajaj General', /bajaj/i, [77.7, 78.2, 77.1], 5.25),
  i('Star Health', /star\s*health/i, [65.1, 66.1, 69.0], 54.02),
  i('Care Health', /\bcare\s*health|religare/i, [52.1, 59.1, 70.3], 42),
  i('Niva Bupa', /niva\s*bupa|max\s*bupa/i, [58.1, 60.9, 67.6], 29.19),
  i('Aditya Birla Health', /aditya\s*birla/i, [57.3, 56.8, 64.9], 18),
  i('ManipalCigna', /manipal\s*cigna/i, [74.1, 67.3, 74.4], 45.4),
  i('Acko', /acko/i, [50.6, 81.5, 86.4], 13.32),
  i('Go Digit', /digit/i, [56.2, 66.4, 70.9], 21.69),
  i('Zurich Kotak', /kotak/i, [71.7, 73.5, 77.0], 33.33),
  i('Generali Central', /generali/i, [111.3, 97.2, 88.0], 13.56),
  i('Cholamandalam MS', /chola/i, [93.3, 99.4, 102.5], 51.84),
  i('IFFCO Tokio', /iffco/i, [99.3, 91.0, 96.9], 63.88),
  i('Liberty General', /liberty/i, [73.9, 67.2, 85.9], 16.88),
  i('Magma', /magma/i, [68.2, 75.7, 72.3], 24),
  i('Navi', /\bnavi\b/i, [93.1, 86.4, 120.7], 42.56),
  i('Raheja QBE', /raheja/i, [61.0, 100.2, 79.8], 53.14),
  i('IndusInd General (Reliance)', /reliance\s*general|indusind\s*general/i, [86.7, 83.3, 82.2], 4.59),
  i('Royal Sundaram', /royal\s*sundaram/i, [80.7, 81.5, 87.4], 32.72),
  i('SBI General', /sbi\s*general/i, [63.7, 96.0, 112.0], 4.17),
  i('Universal Sompo', /universal\s*sompo/i, [131.1, 130.1, 150.8], 4.6),
  i('Zuno', /zuno|edelweiss/i, [88.0, 77.0, 79.1], 24.92),
  i('National Insurance', /national\s*insurance/i, [95.1, 90.4, 91.6], 49.81),
  i('New India Assurance', /new\s*india/i, [97.7, 97.3, 89.7], 6.62),
  i('Oriental Insurance', /oriental/i, [114.9, 94.8, 106.6], 7.1),
  i('United India Insurance', /united\s*india/i, [104.7, 102.4, 98.6], 18.31),
  i('Galaxy Health', /galaxy\s*health/i, null, 25.9),
  i('Narayana Health', /narayana/i, null, 9),
];

export const findInsurer = (name: string | null) =>
  name ? INSURERS.find((x) => x.match.test(name)) : undefined;
