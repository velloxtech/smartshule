import React, { useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, CheckCircle2, LoaderCircle, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { apiService } from '../../services/api';
import { SCHOOL_LOCATION_CONFIG as school } from '../../config/schoolLocation';

export default function EnquiryPage({ onNavigateHome }: { onNavigateHome: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    try {
      const result = await apiService.sendEnquiry({ name: name.trim(), email: email.trim(), phone: phone.trim() || undefined, message: message.trim() });
      if (!result.success) throw new Error(result.message || 'Your enquiry could not be sent. Please try again.');
      setSent(true);
      setMessage('');
    } catch (err: any) {
      setError(err.message || 'Your enquiry could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };
  const inputStyle = 'mt-2 w-full rounded-xl border border-[#e5d4d8] bg-[#fdfaf6] px-4 py-3 text-base sm:text-sm font-normal text-[#1f0a10] placeholder:text-[#a18a91] outline-none transition-colors focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10 disabled:opacity-60';
  const headingFont = { fontFamily: 'Fraunces, serif' };

  return (
    <main className="min-h-[80vh] bg-[#fdfaf6] text-[#1f0a10]">
      <div className="mx-auto max-w-6xl px-5 py-6 sm:px-6 sm:py-8 lg:px-12">
        <nav aria-label="Breadcrumb" className="flex items-center gap-3 border-b border-[#eedad7] pb-5 text-xs">
          <button type="button" onClick={onNavigateHome} className="inline-flex items-center gap-2 rounded-full border border-[#eedad7] bg-white px-3.5 py-2 font-bold text-primary-container shadow-xs transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            <ArrowLeft aria-hidden="true" size={14} /> Back to Home
          </button>
          <span aria-hidden="true" className="text-[#bda5ad]">/</span>
          <span aria-current="page" className="font-semibold text-[#805865]">Admissions Enquiries</span>
        </nav>

        <div className="my-8 overflow-hidden rounded-3xl border border-[#ead9dd] bg-white shadow-[0_16px_60px_-24px_rgba(95,13,32,0.25)] sm:my-10 lg:grid lg:grid-cols-[0.9fr_1.1fr]">
          <aside className="relative overflow-hidden bg-primary-container p-7 text-white sm:p-10 lg:flex lg:flex-col lg:p-11">
            <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-28 h-72 w-72 rounded-full border border-white/10" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full border border-white/10" />
            <div className="relative">
              <div className="mb-10 flex items-center gap-3">
                <img src="/logo.jpg" alt="" className="h-12 w-12 rounded-full border-2 border-white/20 bg-white object-cover" />
                <div>
                  <p className="text-sm font-bold tracking-wide text-white">Grace Seeds School</p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#f5c84a]">Admissions Office</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#f5c84a]">
                <MessageCircle aria-hidden="true" size={13} /> Let’s talk
              </span>
              <h1 style={headingFont} className="mt-5 text-4xl font-semibold leading-[1.12] tracking-tight text-white sm:text-5xl">A good start<br />begins with<br className="hidden lg:block" /> a conversation.</h1>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#f0d5dc]">Ask us about fees, available places, our programmes, or visiting the school. We’re here to help.</p>
            </div>

            <div className="relative mt-9 space-y-4 border-t border-white/15 pt-6 lg:mt-auto lg:pt-7">
              <a href={`tel:${school.phoneClean}`} className="group flex w-fit items-center gap-3 text-sm text-white transition-colors hover:text-[#f5c84a] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5"><Phone aria-hidden="true" size={15} /></span>
                <span>{school.phone}</span><ArrowUpRight aria-hidden="true" size={14} className="opacity-60" />
              </a>
              <a href={`mailto:${school.email}`} className="group flex w-fit items-center gap-3 break-all text-sm text-white transition-colors hover:text-[#f5c84a] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5"><Mail aria-hidden="true" size={15} /></span>
                <span>{school.email}</span>
              </a>
              <p className="flex items-center gap-3 text-xs leading-relaxed text-[#f0d5dc]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5"><MapPin aria-hidden="true" size={15} /></span>
                {school.shortAddress}
              </p>
            </div>
          </aside>

          <section aria-labelledby="enquiry-heading" className="p-6 sm:p-10 lg:p-11">
            {sent ? (
              <div role="status" className="flex min-h-[430px] flex-col items-start justify-center py-8">
                <span className="mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700"><CheckCircle2 aria-hidden="true" size={30} /></span>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700">Message delivered</p>
                <h2 id="enquiry-heading" style={headingFont} className="mt-3 text-3xl font-semibold text-primary-container">Thank you for reaching out.</h2>
                <p className="mt-4 text-sm leading-relaxed text-[#805865]">Your enquiry is with our admissions office. We’ll reply to <strong className="break-all font-semibold text-[#1f0a10]">{email}</strong>.</p>
                <button type="button" onClick={() => setSent(false)} className="mt-8 inline-flex items-center gap-2 rounded-full border border-[#e5d4d8] px-5 py-3 text-sm font-bold text-primary transition-colors hover:border-primary hover:bg-[#fdfaf6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">Send another enquiry <ArrowUpRight aria-hidden="true" size={16} /></button>
              </div>
            ) : (
              <>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Get in touch</p>
                <h2 id="enquiry-heading" style={headingFont} className="mt-2 text-3xl font-semibold text-primary-container">How can we help?</h2>
                <p id="enquiry-description" className="mt-3 text-sm leading-relaxed text-[#805865]">Leave us a message and an email address where we can reach you.</p>
                <form onSubmit={submit} aria-describedby="enquiry-description" aria-busy={sending} className="mt-7">
                  <fieldset disabled={sending} className="space-y-5">
                    <legend className="sr-only">Your contact details and enquiry</legend>
                    <label className="block text-xs font-bold text-primary-container">Your name <span className="text-primary" aria-hidden="true">*</span>
                      <input name="name" autoComplete="name" required maxLength={100} placeholder="Your full name" value={name} onChange={e => setName(e.target.value)} className={inputStyle} />
                    </label>
                    <label className="block text-xs font-bold text-primary-container">Email address <span className="text-primary" aria-hidden="true">*</span>
                      <input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} aria-describedby="enquiry-email-help" className={inputStyle} />
                      <span id="enquiry-email-help" className="mt-1.5 block text-[11px] font-normal text-[#805865]">We’ll send our reply to this address.</span>
                    </label>
                    <label className="block text-xs font-bold text-primary-container">Phone number <span className="font-normal text-[#805865]">(optional)</span>
                      <input name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="e.g. 0712 345 678" value={phone} onChange={e => setPhone(e.target.value)} className={inputStyle} />
                    </label>
                    <label className="block text-xs font-bold text-primary-container">Your enquiry <span className="text-primary" aria-hidden="true">*</span>
                      <textarea name="message" required rows={4} maxLength={3000} placeholder="What would you like to know?" value={message} onChange={e => setMessage(e.target.value)} className={`${inputStyle} min-h-32 resize-y`} />
                    </label>
                    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm leading-relaxed text-rose-800">{error}</p>}
                    <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-70">
                      {sending ? <LoaderCircle aria-hidden="true" size={17} className="animate-spin" /> : <Send aria-hidden="true" size={17} />}
                      {sending ? 'Sending your enquiry…' : 'Send Enquiry'}
                    </button>
                  </fieldset>
                  <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-[#805865]"><Check aria-hidden="true" size={14} className="mt-0.5 shrink-0 text-primary" />Your details are used to respond to your enquiry.</p>
                </form>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
