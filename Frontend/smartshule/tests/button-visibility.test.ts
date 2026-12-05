import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { audit, contrast, color, classState } = require('../scripts/audit-button-contrast.cjs');

assert.equal(contrast(color('#000000'), color('#ffffff')), 21);
assert.ok(contrast(color('#791329'), color('#ffffff')) > 10);
assert.ok(contrast(color('#ffffff'), color('#ffffff')) < 1.01);
assert.ok(contrast(color('#94a3b8'), color('#ffffff')) < 3);
for (const [classes, background] of [
  ['ui-button', '#ffffff'], ['ui-button ui-button-primary', '#ffffff'],
  ['ui-button ui-button-success', '#ffffff'],
  ['ui-button ui-button-secondary', '#ffffff'], ['ui-button ui-button-danger', '#ffffff'],
  ['ui-button ui-button-on-dark', '#791329'],
]) {
  for (const state of ['', 'hover', 'focus-visible', 'active', 'disabled', 'disabled:hover']) {
    const appearance = classState(classes, state, { bg: color(background), fg: color('#172033') });
    assert.ok(contrast(appearance.fg, appearance.bg) >= 4.5, `${classes} ${state || 'normal'} must retain readable text`);
  }
}
const report = audit();
assert.ok(report.buttons > 0);
assert.deepEqual(report.issues, [], 'Resolvable button foreground/background pairs must have sufficient contrast');
assert.deepEqual(report.unlabelled, [], 'Icon-only buttons must have an accessible name or a tooltip');
console.log(`Button colour checks passed across ${report.buttons} controls; runtime-dependent styling still requires browser verification.`);
