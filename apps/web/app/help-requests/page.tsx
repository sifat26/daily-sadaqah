'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '../../lib/api-client';
import { formatBdt } from '../../lib/format';
import { useSiteContent } from '../../components/providers/SiteContentProvider';

interface PublicHelpRequest {
  id: string;
  title: string;
  description: string;
  category: string;
  district: string;
  area: string;
  requiredAmountBdt: number;
  applicantName: string;
  status: string;
}

export default function HelpRequestsPage() {
  const content = useSiteContent();
  const [requests, setRequests] = useState<PublicHelpRequest[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadRequests() {
    setIsLoading(true);
    setError(null);
    const res = await apiRequest<PublicHelpRequest[]>('/help-requests');
    if (res.success) {
      setRequests(res.data);
    } else {
      setError(res.error?.message ?? 'সাহায্যের আবেদনগুলো লোড করা যায়নি। আবার চেষ্টা করুন।');
    }
    setIsLoading(false);
  }

  useEffect(() => {
    void loadRequests();
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-darkGreen font-bold text-xs uppercase tracking-wider mb-2">
            {content['helpRequestsPage.badge']}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-darkGreen tracking-tight">
            {content['helpRequestsPage.title']}
          </h1>
          <p className="text-textMuted text-xs sm:text-sm mt-1 max-w-xl">
            {content['helpRequestsPage.description']}
          </p>
        </div>
        <Link
          href="/account"
          className="px-5 py-2.5 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-sm shadow-xs transition-all shrink-0 self-start md:self-auto"
        >
          + {content['helpRequestsPage.submitButton']}
        </Link>
      </div>

      {/* Requests Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-textMuted text-sm">
          {content['helpRequestsPage.loading']}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="bg-white rounded-2xl p-8 border border-red-200 text-center space-y-3"
        >
          <div className="text-3xl" aria-hidden="true">
            ⚠️
          </div>
          <div className="font-bold text-darkGreen text-base">
            সাহায্যের আবেদনগুলো লোড করা যায়নি
          </div>
          <p className="text-xs text-textMuted">{error}</p>
          <button
            type="button"
            onClick={() => void loadRequests()}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-xs shadow-xs transition-all"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-gray-200 text-center space-y-2">
          <div className="text-3xl" aria-hidden="true">
            🤝
          </div>
          <div className="font-bold text-darkGreen text-base">
            {content['helpRequestsPage.emptyTitle']}
          </div>
          <p className="text-xs text-textMuted">
            {content['helpRequestsPage.emptyDescription']}
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {requests.map((r) => (
            <div
              key={r.id}
              className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col justify-between hover:border-primary/50 hover:shadow-sm transition-all"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-darkGreen border border-emerald-200">
                    {content['helpRequestsPage.verifiedBadge']}
                  </span>
                  <span className="text-xs text-textMuted font-medium">
                    📍 {r.area}, {r.district}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-darkGreen mb-2 leading-snug">
                  {r.title}
                </h2>
                <div className="text-xs text-textMuted mb-3">
                  {content['helpRequestsPage.applicantLabel']}{' '}
                  <span className="font-semibold text-gray-800">{r.applicantName}</span>
                </div>

                <p className="text-xs text-textMain leading-relaxed mb-5 line-clamp-4">
                  {r.description}
                </p>
              </div>

              <div>
                <div className="p-3 rounded-xl bg-surfaceBg border border-gray-100 flex items-center justify-between mb-4">
                  <span className="text-xs text-textMuted font-medium">{content['helpRequestsPage.requiredLabel']}</span>
                  <span className="font-extrabold text-primary text-base">
                    {formatBdt(r.requiredAmountBdt)}
                  </span>
                </div>

                <Link
                  href={`/donate?amount=${r.requiredAmountBdt}`}
                  className="w-full block text-center py-2.5 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-xs shadow-xs transition-all"
                >
                  {content['helpRequestsPage.supportButton']}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
