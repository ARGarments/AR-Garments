'use client';

import { useState } from 'react';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useToast } from '@/context/ToastContext';

export default function FooterNewsletterForm() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to subscribe');
      }

      if (data.alreadySubscribed) {
        const msg = data.message || 'You are already subscribed to our newsletter!';
        setFeedback({ type: 'info', message: msg });
        toast.info(msg, { title: 'Newsletter' });
      } else {
        const msg = data.message || 'Thank you for joining our fashion family!';
        setFeedback({ type: 'success', message: msg });
        toast.success(msg, { title: 'Newsletter Subscribed' });
        setEmail('');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Subscription error. Please try again.';
      setFeedback({ type: 'error', message: msg });
      toast.error(msg, { title: 'Newsletter Error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-5 max-w-sm">
      <h4 className="text-xs font-semibold text-white uppercase tracking-wider mb-2">
        Subscribe to Our Newsletter
      </h4>
      <form onSubmit={handleSubmit} className="flex items-stretch overflow-hidden rounded-lg shadow-sm border border-white/15">
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (feedback) setFeedback(null);
          }}
          placeholder="Enter your email"
          required
          disabled={loading}
          aria-label="Email address for newsletter"
          className="flex-1 min-w-0 px-3 py-2.5 text-xs sm:text-sm text-gray-800 bg-white placeholder:text-gray-400 focus:outline-none disabled:bg-gray-100"
        />
        <button
          type="submit"
          disabled={loading}
          className="flex-shrink-0 px-4 py-2.5 bg-[#B8860B] hover:bg-[#9a7009] text-white font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap inline-flex items-center gap-1.5 disabled:opacity-75"
        >
          {loading ? (
            <>
              <Loader2 size={13} className="animate-spin" />
              <span>Wait...</span>
            </>
          ) : (
            <span>Subscribe</span>
          )}
        </button>
      </form>

      {feedback && (
        <p
          className={`mt-2 text-[11px] font-medium flex items-center gap-1.5 ${
            feedback.type === 'success'
              ? 'text-emerald-300'
              : feedback.type === 'info'
              ? 'text-amber-300'
              : 'text-red-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={12} className="shrink-0" />
          ) : (
            <AlertCircle size={12} className="shrink-0" />
          )}
          <span>{feedback.message}</span>
        </p>
      )}
    </div>
  );
}
