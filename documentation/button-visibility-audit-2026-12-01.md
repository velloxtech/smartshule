# Button visibility audit — 1 December 2026

Scanned 1,833 buttons and styled action links across the frontend. The source audit can resolve foreground/background colour combinations for at least one state on 1,655 controls. Another 178 depend entirely on runtime styling or component context; some partially resolved controls also have unresolved states.

Corrected faint action icons, light-background gold hover links, the payroll payment button's invalid background class, the sponsored-learner action's foreground/background pairing, and several disabled controls. Signature ink swatches now display their actual ink colours. Added accessible labels and tooltips to 176 icon-only actions, including clear-search, close, password visibility, and record actions. Expanded ambiguous coverage/scheme submission and payroll labels.

Shared buttons have readable disabled foreground/background pairs, stronger secondary boundaries and a keyboard focus indicator with a white halo and burgundy outline. Button colours are set on the affected controls rather than overriding every button's text and background globally.

Run `npm --prefix Frontend/smartshule run audit:buttons` for the static audit. JSON output, including unresolved states, is available through `node Frontend/smartshule/scripts/audit-button-contrast.cjs --json`. Run `node --import tsx tests/button-visibility.test.ts` from the frontend directory for contrast calculations and shared-button state checks.

The audit checks literal Tailwind variants and shared button classes, with thresholds of 4.5:1 for text and 3:1 for icon-only actions. It does not establish full accessibility conformance: opacity, runtime class generation, dark-mode overrides, custom-component inheritance, actual focus visibility and screen-reader behaviour still need browser verification. Chrome could not start in this environment because its socket operation was denied. No live browser-wide visual pass is claimed.
