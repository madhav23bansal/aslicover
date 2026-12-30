# Asli Cover · UX and product review

**Start with the decision a family can still change.** For a planned admission, that could be choosing a room. Show the relevant limit, the potential cost of exceeding it, the actual clause, and one question to ask. Keep the score for renewal research.

## What a visitor sees today

Chrome at 390 × 844, default sample, reduced motion. Positions are approximate CSS pixels from the page top.

| Moment | Observation | Change |
| --- | --- | --- |
| Home | The ₹5 lakh example and yellow upload button fit on screen. “Try your numbers” starts at 641px. How upload works starts at 2,539px. | Keep the opening and move a short data notice up. Put the demo controls behind “Change this example”. Move GitHub to the footer. |
| File selection | Choosing or dropping files starts a check. Only the first five are taken. | Show selected files, a visible five-file limit, remove and add controls, and an explicit “Analyse policy” button. Explain schedule = your amounts, wording = rules. |
| During analysis | Progress, password recovery and retry already exist. | Preserve these. Make clear that stopping after transmission cannot recall text. Offer the sample when a scan is unreadable. |
| Report | “Needs fixing” appears twice. A score, scale and threshold explanation precede the tabs. Priorities start at 539px, category recap at 1,225px and the bill example at 1,769px. On desktop the example starts at 916px. | Replace the score block with the most consequential confirmed term. Collapse the recap and scoring method under details. |
| Evidence | “Show me the line” opens the right finding with a useful quote and page. Keyboard activation left focus on the document body. | Keep the quote. Move focus to the opened finding and restore it on return. Offer a single inline expansion before the full reader. |
| Action | The sample To do tab starts with seven hypothetical score switches. Some copied prompts tell the reader to do research. | Put a ready-to-send question at the relevant finding. Keep hypothetical upgrades under “At renewal”. |
| Sample exit and return | Sample footer offers print. Saved reports are accessed from a home popover. | End the sample with “Check my policy”. Give returning users a visible “Open last report” with a date and nearby delete control. |

## Proposed first screen on a phone

Use the existing navy, paper, yellow button and policy highlighter. Keep the figures still. Align amounts with their labels. Use the same split bar on home and report, with text for both shares. On desktop put the original clause alongside the estimate.

    Sample · Neem Shield Family, Plan B

    Room limit                     ₹8,000/day
    Your example room             ₹12,000/day

    Estimated share                ≈ ₹1.67 lakh
    On a ₹10 lakh bill                  Edit

    A higher room rate can reduce what
    the insurer pays for other charges.

    Assumes half the bill is unaffected.
    First eligible claim after waiting periods.
    Illness limits could increase your share.

    [ Compare with ₹8,000/day ]
    See policy wording · p. 2
    Copy question for insurer

Suggested question — “My hospital quoted ₹12,000 a day. My policy shows ₹8,000. Which other charges would you reduce, and which room can I choose to avoid that reduction?”

Keep the total fixed when isolating the effect of a clause and say so. If room choice changes the hospital quote, let the user edit each total. Never describe a modelled difference as guaranteed savings.

**If evidence is thin**, lead with the missing fact instead. “We found a room category but no daily price. Ask the hospital for its rate.” Show confirmed terms and an action to add documents. Do not present a guessed cap as the user's limit. If the treatment may be excluded, resolve eligibility before showing a figure.

**Before analysis**, show “Your PDF stays in this browser. We send extracted text to an AI provider. It may include medical details or names we missed.” Explain local retention and deletion beside the file list. Offer a session-only option if implemented.

## Fix before promoting the calculator

| Priority | Evidence in this checkout | Acceptance check |
| --- | --- | --- |
| P0 | [Report](../src/components/report.tsx) and [bill rules](../src/lib/bill.ts) default an unpriced room category to ₹8,000 for the example, can assume proportional cuts, and omit unconfirmed co-pay. When proportional cuts do not apply the note mentions extra room rent, but there is no stay length or direct excess calculation. | Distinguish confirmed, assumed and unknown. Test ₹12k room against ₹8k cap for three days with direct excess only. Account for ₹12k when applicable or explicitly exclude it from a partial estimate. Avoid double counting in proportional cases. |
| P0 | [Selection and transmission](../src/state/check.ts), [browser storage](../src/lib/files.ts) and [home](../src/components/home.tsx) put the material data decision before the explanation. | Neither drop nor file chooser sends text until confirmation. Cancel leaves no newly saved report. |
| P1 | [Summary](../src/components/report-summary.tsx) uses a preset from the report. [Costs](../src/components/bill.tsx) owns independent edits. Changing the sample bill to ₹5 lakh changes the deduction to ₹83,333. Summary still shows ₹10 lakh and ₹1,66,667. | Share one scenario across views, including print where shown. Give users “Reset example”. |
| P1 | [Demo](../src/lib/demo-bill.ts) shows savings from removing individual clauses. ₹80k + ₹40k + ₹40k + ₹60k = ₹2.2 lakh while the total is ₹2.6 lakh. Clauses interact. | Show actual sequential deductions of ₹50k consumables, ₹1 lakh room, ₹50k deductible and ₹60k co-pay. Label separate comparisons “Save if removed” and show one at a time. |
| P1 | [Amount animation](../src/components/amount.tsx) counts for 700ms while the deduction line updates immediately. [Amount input](../src/components/calculator.tsx) silently clamps on blur. | Update numbers together. Animate the bar only. Explain allowed ranges and flag adjusted inputs. |
| P2 | [Report navigation](../src/components/report-body.tsx) divides evidence, money and actions across five tabs. | Test a continuous overview with “All policy details” and “At renewal”. Preserve print, reader and add-ons. |

## Evidence and product bets

- [Beshak’s 2020 survey, pp. 7 and 31](https://www.beshak.org/insurance/health-insurance/india-health-insurance-xp-survey-2020/Beshak-India_Health_Insurance_XP%20Survey%20-%202020_Dec_2020.pdf) surveyed 530 people online and by phone. 33% reported understanding none of the deductions and 15% struggled with some. Historical, directional evidence for explaining deductions. It cannot establish current national demand or willingness to upload.
- [Lok Sabha written answer on claims](https://sansad.in/getFile/lsapps/loksabhaquestions/annex/189/AU131_gJ3jjY.pdf?source=lsapps) describes multiple reasons for partial payment. [IRDAI’s May 2024 circular, p. 6, mirrored PDF](https://www.caalley.com/irdai_mc/Master_Circular_on_Health_Insurance_Business_29052024.pdf#page=6) outlines the Customer Information Sheet. Accept this as a starting document and link each extracted limit to the wording when available. Test document recognition first.
- [ACKO](https://www.acko.com/health-insurance/policy-analyser/) and [Alice Blue](https://aliceblueonline.com/insurance/policy-analyser) already market policy scores and gap analysis. [Policy in Brief](https://policyinbrief.com/health-insurance/sum-insured) simulates claims across plans and explicitly scopes out room caps and several deductions. Test the combination of a personal clause, a changeable hospital decision and the question that resolves uncertainty. These are public product descriptions, not independent accuracy tests.

| Direction | Why pursue it | Trade-off |
| --- | --- | --- |
| Planned admission | A concrete choice, a hospital quote and a deadline. Recommended first experiment. | Needs careful uncertainty handling and hospital-specific facts. |
| Renewal review | Existing scoring, add-ons and questions fit well. | Crowded positioning. Separate project preferences from policy facts. |
| After discharge | Reconcile an actual settlement with the policy. | Requires itemised bills, settlement letters and more sensitive data. Defer. |

## Validation before a rebuild

Recruit five people planning care and five approaching renewal for a formative mobile test. Alternate which version they see first. Use fictional documents and a second case with missing room pricing. Ask what they might pay, why, where the evidence is, what remains unknown and what they would ask. Before file confirmation ask what leaves the device.

Proposed threshold for another round — at least eight of ten find the limit and explain its impact within 30 seconds, all recognise the estimate is conditional, and nobody mistakes a missing limit for unlimited cover. Track time, wrong answers and successful question copying. Do not collect policy text, filenames, amounts or medical details in analytics.

## Review scope

Local Chrome at 320, 390 and 1440px, including reduced motion, emulated touch and keyboard checks on the fictional report. No real policy, paid AI request, physical phone, screen reader or moderated user test. Manual review using public skill guidance. Impeccable's automated detector was unavailable.

Provisional heuristic ratings out of four — accessibility 2 (lost focus), responsiveness 3 (tabs fit even at 320px with little margin), theming 3 (consistent light tokens), implementation integrity 2 (scenario mismatch). Performance remains unscored pending production profiling. These observations do not certify accessibility.
