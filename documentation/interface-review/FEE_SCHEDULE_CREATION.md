# Fee schedule creation and 2027 setup

Production request logs included a successful fee-structure POST (201) on 6 December 2026 at 13:14 UTC. This establishes that creation succeeded for one request, not that every reported attempt succeeded. A question asking for the exact failing step/error remains pending.

Confirmed problems fixed locally:

- Validation and API errors were rendered inside the editor branch and disappeared in Preview. The error area now remains visible in both modes and receives focus.
- Preview could open with incomplete required line items. Both preview and saving now validate names, finite non-negative amounts, required positive amounts, dates and selected calendar fields. Unused required items have a clear removal instruction.
- The blank-date fallback used the computer year, and the preview hard-coded 2026. Due dates now come from the selected term/year calendar, and the preview shows the selected academic year.
- Saving ignored the returned schedule's scope, so existing year/term/search filters could hide it. The saved document now appears immediately; the list selects its year and clears conflicting filters, then refreshes from the API.
- The previous-balance checkbox changed only component state; it was never stored or sent to invoice generation. Removed the nonfunctional control and its misleading preview assertion. Arrears options remain in invoice generation.

Changed: `CreateFeeStructureModal.tsx`, `FeeStructureView.tsx`, new `utils/feeScheduleDraft.ts` and `tests/fee-schedule-draft.test.ts`.

Verification: draft validation tests and existing fee term/year filtering tests, button contrast, frontend TypeScript and production build. Browser interaction verification is outstanding in this environment.

No production billing records, invoices, receipts, credits or balances were changed. Production invoice cleanup remains a separate pending request. Existing deletion rules reject paid, partially paid and payment-linked invoices; a response about retaining paid history is required before defining that reset. The local backend environment points to a local database and must not be used as a substitute for the production target.
