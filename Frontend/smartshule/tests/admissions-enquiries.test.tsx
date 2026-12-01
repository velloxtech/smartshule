import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { EnquiryReplyComposer, EnquiryHistory } from '../src/components/admissions/EnquiryReplyComposer';
import { AdmissionsEnquiriesView } from '../src/components/views/AdmissionsEnquiriesView';
import { apiService, setAuthToken } from '../src/services/api';
import { ENQUIRY_STATUS_OPTIONS } from '../src/utils/enquiries';

const html = renderToStaticMarkup(<AuthProvider><AdmissionsEnquiriesView /></AuthProvider>);
assert.ok(html.includes('Enquiries'));
assert.ok(html.includes('Search enquiries'));
assert.ok(html.includes('Loading enquiries'));
for (const option of ENQUIRY_STATUS_OPTIONS) assert.ok(html.includes(option.label));
const example: any = { id: 'enquiry-1', version: 1, name: 'Parent Test', email: 'parent@example.test', notes: [] };
const composer = renderToStaticMarkup(<AuthProvider><EnquiryReplyComposer enquiry={example} disabled={false} onUpdated={() => {}} onBusyChange={() => {}} /></AuthProvider>);
assert.ok(composer.includes('Reply to enquirer'));
assert.ok(composer.includes('parent@example.test'));
assert.ok(composer.includes('Send email reply'));
assert.ok(composer.includes('Awaiting parent'));
assert.ok(composer.includes('Resolved'));
const history = renderToStaticMarkup(<EnquiryHistory notes={[
  { id: 'private', authorId: 'staff', author: 'Staff', body: 'Internal only', createdAt: '2026-12-01T09:00:00Z' },
  ...(['SENT', 'FAILED', 'UNKNOWN'] as const).map((deliveryStatus, index) => ({ id: `reply-${index}`, authorId: 'staff', author: 'Staff', body: 'A response', createdAt: '2026-12-01T09:00:00Z', kind: 'EMAIL_REPLY' as const, to: 'parent@example.test', subject: 'School enquiry', deliveryStatus }))
]} />);
for (const label of ['Internal note', 'Email reply', 'Sent', 'Not sent', 'Unconfirmed', 'To:', 'Subject:']) assert.ok(history.includes(label));
assert.ok(!history.includes('Delivered'), 'SMTP acceptance must not claim recipient delivery');
const originalFetch = globalThis.fetch;
Object.assign(globalThis, { window: Object.assign(new EventTarget(), { setTimeout, clearTimeout }) });
const requests: { url: URL; options?: RequestInit }[] = [];
setAuthToken('fixture-token');
globalThis.fetch = async (input, options) => {
  requests.push({ url: new URL(String(input), 'https://school.example'), options });
  return new Response(JSON.stringify({ success: true, data: { reference: 'saved-reference', items: [], total: 0, counts: {}, id: 'enquiry-1' } }), { status: 200 });
};
try {
  await apiService.getAdmissionsEnquiries({ page: 2, limit: 20, status: 'AWAITING_PARENT', search: 'Jane & John' });
  assert.equal(requests[0].url.searchParams.get('search'), 'Jane & John');
  assert.equal(requests[0].url.searchParams.get('status'), 'AWAITING_PARENT');
  assert.equal(requests[0].url.searchParams.get('page'), '2');
  await apiService.getAdmissionsEnquiry('enquiry-1');
  assert.ok(requests[1].url.pathname.endsWith('/enquiries/enquiry-1'));
  await apiService.updateAdmissionsEnquiry('enquiry-1', { version: 3, status: 'RESOLVED', note: 'Called the parent.' });
  assert.equal(requests[2].options?.method, 'PATCH');
  assert.deepEqual(JSON.parse(String(requests[2].options?.body)), { version: 3, status: 'RESOLVED', note: 'Called the parent.' });
  const reply = { version: 3, requestId: '11111111-1111-4111-8111-111111111111', subject: 'School enquiry', message: 'We can help.', statusAfterReply: 'RESOLVED' as const };
  await apiService.replyToAdmissionsEnquiry('enquiry-1', reply);
  assert.ok(requests[3].url.pathname.endsWith('/enquiries/enquiry-1/replies'));
  assert.equal(requests[3].options?.method, 'POST');
  assert.deepEqual(JSON.parse(String(requests[3].options?.body)), reply);
  const submitted = await apiService.sendEnquiry({ name: 'Parent Test', email: 'parent@example.test', message: 'A question' });
  assert.equal(submitted.data.reference, 'saved-reference');
  globalThis.fetch = async () => new Response(JSON.stringify({ success: false, message: 'This enquiry was updated by another staff member.' }), { status: 409 });
  await assert.rejects(apiService.updateAdmissionsEnquiry('enquiry-1', { version: 3, status: 'CLOSED' }), /another staff member/);
} finally { globalThis.fetch = originalFetch; setAuthToken(null); delete (globalThis as any).window; }
console.log('Enquiry management rendering and API request/response checks passed.');
