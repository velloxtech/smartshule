import React from 'react';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRequestGate, requireListData } from '../src/utils/pageData.ts';
import { DataLoadNotice } from '../src/components/common/DataLoadNotice.tsx';

test('a late response from an older filter cannot overwrite the selected filter', async () => {
  const gate = createRequestGate();
  const shown: string[] = [];
  let first!: (value: string) => void, second!: (value: string) => void;
  const oldCurrent = gate.begin();
  const old = new Promise<string>(resolve => { first = resolve; }).then(value => { if (oldCurrent()) shown.push(value); });
  const newCurrent = gate.begin();
  const recent = new Promise<string>(resolve => { second = resolve; }).then(value => { if (newCurrent()) shown.push(value); });
  second('new class'); await recent;
  first('old class'); await old;
  assert.deepEqual(shown, ['new class']);
  gate.invalidate();
  assert.equal(newCurrent(), false);
});
test('failed, missing and malformed list responses cannot appear as an empty school', () => {
  for (const response of [null, undefined, {success: false, data: []}, {success: true}, {success: true, data: {} as any}]) {
    assert.throws(() => requireListData(response, 'Could not load learners'), /Could not load learners/);
  }
  assert.deepEqual(requireListData({success: true, data: []}, 'error'), []);
  assert.deepEqual(requireListData({success: true, data: [{id:'learner'}]}, 'error'), [{id:'learner'}]);
});
test('loading and failure notices explain actual data state and offer an accessible retry', () => {
  assert.equal(renderToStaticMarkup(<DataLoadNotice label="Learners" />), '');
  const busy = renderToStaticMarkup(<DataLoadNotice label="Learners" loading />);
  assert.match(busy, /role="status"/);
  assert.match(busy, /Loading learners/);
  const failure = renderToStaticMarkup(<DataLoadNotice label="Learners" error="Could not load learners" onRetry={() => {}} />);
  assert.match(failure, /role="alert"/);
  assert.match(failure, /does not mean the database is empty/);
  assert.match(failure, /Retry learners/);
  const retained = renderToStaticMarkup(<DataLoadNotice label="Learners" error="Could not load learners" hasData />);
  assert.match(retained, /last loaded records are still shown/);
});
