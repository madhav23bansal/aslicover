<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo.svg" alt="Asli Cover" height="72">
  </picture>
</p>

<h3 align="center">Hospital ka bill aaya. Policy kitna degi?</h3>

<p align="center">
  Upload your Indian health insurance policy. Estimate your share of a hospital bill and check the policy clauses behind it.
</p>

<p align="center">
  <a href="https://aslicover.vercel.app"><b>Try it</b></a> &nbsp;|&nbsp;
  <a href="https://aslicover.vercel.app/sample">Sample report</a> &nbsp;|&nbsp;
  <a href="docs/demo.mp4">Short video</a>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="Four common clauses switch on one by one, and your share of a ₹5 lakh hospital bill climbs from ₹0 to ₹2,60,000" width="330">
</p>

## What you get

| | |
|---|---|
| **A score out of 100** | Fixed rules, not the AI, decide it. Room limits, illness limits, co-pay and deductibles can each hold it under 60. |
| **What to fix first** | The biggest problems on top. Switch on a fix and watch the score move. |
| **The exact line** | Every finding is highlighted in your own PDF, which you can read page by page like a book, or scroll and pinch to zoom on a phone. |
| **Your share of a bill** | Compare two room rates and edit the hospital bill to estimate your share. |
| **Which add-ons** | Worth having, depends on you, or usually skip. |
| **Questions to ask** | Whatever your policy doesn't say, ready to copy and send to your insurer. |

![A report on a fictional policy, open on what to fix first](docs/report.png)

## Run it yourself

You need [Node 24](https://nodejs.org), [pnpm](https://pnpm.io/installation) and a key from an AI provider with an
OpenAI-compatible API.

```sh
git clone https://github.com/madhav23bansal/aslicover.git
cd aslicover
pnpm install
cp .env.example .env.local   # add your provider's address and key
pnpm dev
```

Open http://127.0.0.1:4330. The sample report works without a key.

## How it works

1. **Your browser reads the PDF** and hides the names, ID numbers and contact details it spots.
2. **AI finds each term** and must name the passage that proves it. If the number isn't in that passage, the answer is
   thrown out.
3. **Fixed rules give the score.** They live in [`src/lib/score.ts`](src/lib/score.ts). Key terms and limits were checked
   against IRDAI's rules. Targets, such as ₹25 lakh of cover, and the points for each rule are this project's own judgement.

The AI models are listed in [`src/lib/ai.ts`](src/lib/ai.ts). Claude reads the policy, and Gemini joins in when Claude is slow
or busy. Set `AI_MODELS` to use others.

Uploading the same policy again opens the report already saved in your browser, without asking the AI.

## Privacy

- **PDFs and reports stay in your browser.** Reports are in localStorage and PDFs in IndexedDB. Deleting a report deletes both.
- **The policy's text is sent to an AI provider** after you review your files and select **Analyse policy** for a new check. That includes any health conditions
  printed on it. This app's server passes it on without storing or logging it.
- **Hiding personal details relies on patterns**, so it can miss some.

## Security

- **The PDF never leaves your browser.** Only its text is sent. Scripts, links, forms and attachments inside it are never run.
- **A document can't give the AI orders.** Its text is marked as evidence, and it can't fake the tags around it.
- **The AI can't set the score.** Its answers must fit a fixed list, and its numbers and quotes must be in the policy.
- **Links, emails and phone numbers are removed** from anything the AI writes.
- **Files that aren't health policies are refused** before they reach the AI.

Found a hole? [Report it privately](https://github.com/madhav23bansal/aslicover/security/advisories/new).

## Limits

- Scanned PDFs don't work. Use the e-policy from your insurer.
- Upload the full policy wording as well as the schedule, or many terms will be missing.
- Claims ratios are from IRDAI's 2024-25 handbook. Complaint figures are Ditto's copy of insurers' 2025-26 filings. Both need a
  yearly update in [`src/lib/insurers.ts`](src/lib/insurers.ts).
- This is information, not insurance advice.

## Host it

Any host that runs Next.js will do. Set `AI_BASE_URL` and `AI_API_KEY`, with the key as a secret. There is no database.

- A check takes about half a minute, so the host must allow requests that long.
- Each visitor can start 10 checks an hour, and the whole site 200. The counts are kept in memory, so they are only a light
  brake. Set a spending limit with your AI provider and a rate limit in your host's firewall too.

## Contribute

Issues and pull requests are welcome, especially for policies it misreads. **Never attach a real policy.** Describe the clause or
make up a similar one.

```sh
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm check-ai   # compares 34 terms in a fictional policy with a hand-written answer key
```

Built with [Next.js](https://nextjs.org), [shadcn/ui](https://ui.shadcn.com), [Tailwind CSS](https://tailwindcss.com),
[Zustand](https://zustand.docs.pmnd.rs), [Motion](https://motion.dev), [PDF.js](https://github.com/mozilla/pdf.js) and
[StPageFlip](https://github.com/Nodlik/StPageFlip).

[MIT licence](LICENSE)
