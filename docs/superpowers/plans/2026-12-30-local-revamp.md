# Local Asli Cover redesign

Use the audit in docs/ux-audit.md as the brief. Keep the existing Next.js stack and port 4330 free of changes.

- [x] Test direct excess and proportional deductions in tests/score.test.ts and implement the two cases in src/lib/bill.ts.
- [x] Gate processing on confirmation in src/state/check.ts. Test file selection, removal, cancellation and the limit.
- [x] Simplify Home and the demo. Verify deductions add up, keyboard access and responsive layout.
- [x] Share scenario inputs in ReportBody. Verify editing, comparing, resetting, printing, and incomplete evidence.
- [x] Move evidence and questions next to decisions. Test keyboard transitions and sample exit.
- [x] Run pnpm test, lint and typecheck and inspect local Chrome on a free port.
