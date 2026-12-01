import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiService, captureApiRequestScope } from '../../services/api';
import type { AdmissionEnquiry, AdmissionEnquiryNote, EnquiryReplyDelivery } from '../../types';
import { enquiryStatus } from '../../utils/enquiries';

const field = 'mt-1.5 w-full rounded-xl border border-outline-variant/40 bg-surface px-3 py-2.5 text-sm text-on-surface focus:outline-primary disabled:opacity-60';
const deliveryLabel = (status?: EnquiryReplyDelivery) => status === 'SENT' ? 'Sent' : status === 'FAILED' ? 'Not sent' : status === 'UNKNOWN' ? 'Unconfirmed' : 'Sending / confirmation pending';

export const EnquiryReplyComposer: React.FC<{
  enquiry: AdmissionEnquiry; disabled: boolean; onUpdated: (enquiry: AdmissionEnquiry) => void; onBusyChange: (busy: boolean) => void;
}> = ({ enquiry, disabled, onUpdated, onBusyChange }) => {
  const { user } = useAuth();
  const pending = [...enquiry.notes].reverse().find(note => note.kind === 'EMAIL_REPLY' && note.authorId === user?.id && ['SENDING', 'UNKNOWN'].includes(note.deliveryStatus || ''));
  const [subject, setSubject] = useState(pending?.subject || 'Re: Your school admissions enquiry');
  const [message, setMessage] = useState(pending?.body || '');
  const [afterReply, setAfterReply] = useState<'AWAITING_PARENT' | 'RESOLVED'>(pending?.statusAfterReply || 'AWAITING_PARENT');
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<'SENT' | 'FAILED' | 'UNKNOWN' | null>(pending ? 'UNKNOWN' : null);
  const [feedback, setFeedback] = useState(pending ? 'A previous reply is awaiting confirmation. Check its status before starting another reply.' : '');
  const requestId = useRef<string | undefined>(pending?.requestId);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const uncertain = outcome === 'UNKNOWN';
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending || disabled || !subject.trim() || !message.trim()) return;
    const scope = captureApiRequestScope();
    requestId.current ||= crypto.randomUUID();
    setSending(true); onBusyChange(true); setFeedback('');
    try {
      const response = await apiService.replyToAdmissionsEnquiry(enquiry.id, { version: enquiry.version, requestId: requestId.current,
        subject: subject.trim(), message: message.trim(), statusAfterReply: afterReply });
      if (!response.success || !response.data) throw new Error(response.message || 'The reply could not be confirmed.');
      if (!mounted.current || !scope()) return;
      const result = response.data;
      setOutcome(result.deliveryStatus);
      onUpdated(result.enquiry);
      if (result.deliveryStatus === 'SENT') {
        setFeedback(`Email sent to ${enquiry.email}. Enquiry status: ${enquiryStatus(result.enquiry.status).label}.`);
        setMessage(''); requestId.current = undefined;
      } else if (result.deliveryStatus === 'FAILED') {
        setFeedback('The email service did not accept this reply. Your draft is kept below. You can retry after checking the school email settings.');
        requestId.current = undefined;
      } else setFeedback('Sending is unconfirmed. Check the reply history and school sent mailbox. Checking this attempt again will not send a duplicate email.');
    } catch (caught: any) {
      if (mounted.current && scope()) { setOutcome('UNKNOWN'); setFeedback(caught.message || 'Sending could not be confirmed. Check the history before trying again.'); }
    } finally {
      if (mounted.current && scope()) { setSending(false); onBusyChange(false); }
    }
  };
  return <section className="rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5" aria-labelledby="enquiry-reply-title">
    <h3 id="enquiry-reply-title" className="font-bold text-on-surface">Reply to enquirer</h3>
    <p className="mt-1 text-xs text-on-surface-variant">Send an email from the school’s email service. This message goes to the enquirer; internal follow-up notes stay private.</p>
    <p className="mt-3 break-all text-sm"><span className="font-semibold">To:</span> {enquiry.name} &lt;{enquiry.email}&gt;</p>
    <form onSubmit={send} className="mt-3 space-y-3" aria-busy={sending}>
      <label className="block text-xs font-semibold text-on-surface-variant">Subject<input required maxLength={180} value={subject} onChange={event => { setSubject(event.target.value); setOutcome(null); setFeedback(''); }} disabled={disabled || sending || uncertain} className={field} /></label>
      <label className="block text-xs font-semibold text-on-surface-variant">Email response<textarea required rows={6} maxLength={10000} placeholder="Answer their question, share the next steps, or invite them to visit the school…" value={message} onChange={event => { setMessage(event.target.value); setOutcome(null); setFeedback(''); }} disabled={disabled || sending || uncertain} className={field} /></label>
      <p className="text-xs text-on-surface-variant">The school signature and their original enquiry are included automatically.</p>
      <label className="block text-xs font-semibold text-on-surface-variant">Status after a successful reply<select value={afterReply} onChange={event => setAfterReply(event.target.value as typeof afterReply)} disabled={disabled || sending || uncertain} className={field}><option value="AWAITING_PARENT">Awaiting parent — a response or next step is needed</option><option value="RESOLVED">Resolved — their question has been answered</option></select></label>
      {feedback && <p role={outcome === 'SENT' ? 'status' : 'alert'} className={`rounded-xl border p-3 text-sm ${outcome === 'SENT' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>{feedback}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        {uncertain && <button type="button" disabled={disabled || sending} onClick={() => { requestId.current = undefined; setOutcome(null); setMessage(''); setFeedback('Check the school sent mailbox before composing another reply to avoid sending the same answer twice.'); }} className="rounded-xl border border-outline-variant/30 px-4 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-40">Start a new reply</button>}
        <button type="submit" disabled={disabled || sending || !subject.trim() || !message.trim()} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">{sending ? 'Sending…' : uncertain ? 'Retry / check send status' : outcome === 'FAILED' ? 'Retry email reply' : 'Send email reply'}</button>
      </div>
    </form>
  </section>;
};

export function EnquiryHistory({ notes }: { notes: AdmissionEnquiryNote[] }) {
  if (!notes.length) return <p className="mt-3 text-sm text-on-surface-variant">No follow-ups recorded yet.</p>;
  return <ol className="mt-3 space-y-3">{[...notes].reverse().map(item => <li key={item.id} className="rounded-xl border border-outline-variant/30 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold break-all">{item.kind === 'EMAIL_REPLY' ? 'Email reply' : 'Internal note'} · {item.author}</p>{item.kind === 'EMAIL_REPLY' && <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${item.deliveryStatus === 'SENT' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>{deliveryLabel(item.deliveryStatus)}</span>}</div>
    {item.kind === 'EMAIL_REPLY' && <div className="mt-2 text-xs text-on-surface-variant"><p className="break-all">To: {item.to}</p><p className="mt-1 font-semibold text-on-surface">Subject: {item.subject}</p></div>}
    <p className="mt-2 whitespace-pre-wrap break-words text-sm">{item.body}</p>
    {item.kind === 'EMAIL_REPLY' && ['SENDING', 'UNKNOWN'].includes(item.deliveryStatus || '') && <p className="mt-2 text-xs text-amber-800">Sending has not been confirmed. Check the school sent mailbox before resending.</p>}
    <p className="mt-2 text-[11px] text-on-surface-variant">{new Date(item.completedAt || item.createdAt).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' })}{item.status ? ` · ${enquiryStatus(item.status).label}` : ''}</p>
  </li>)}</ol>;
}
