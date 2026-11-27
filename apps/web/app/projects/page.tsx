import React from 'react';
import Link from 'next/link';
import { fetchPublicProjects } from '../../lib/api-client';
import { getSiteContent } from '../../lib/site-content';
import { formatBdt } from '../../lib/format';

export const dynamic = 'force-dynamic';

export default async function ProjectsPage() {
  const [projects, content] = await Promise.all([fetchPublicProjects(), getSiteContent()]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-darkGreen font-bold text-xs uppercase tracking-wider">
          {content['projectsPage.badge']}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-darkGreen tracking-tight">
          {content['projectsPage.title']}
        </h1>
        <p className="text-textMuted text-sm leading-relaxed">
          {content['projectsPage.description']}
        </p>
      </div>

      {/* Manual Send Money Notice Banner */}
      <div className="bg-white rounded-2xl p-4 border border-emerald-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-2xl">📱</span>
          <div>
            <div className="font-bold text-darkGreen text-sm">
              {content['projectsPage.numberLabel']} <span className="font-mono text-primary text-base font-extrabold select-all">{content['donate.bkashNumber']}</span>
            </div>
            <div className="text-xs text-textMuted">
              {content['donate.notice']}
            </div>
          </div>
        </div>
        <Link
          href="/donate"
          className="px-4 py-2 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-xs shadow-xs transition-all"
        >
          {content['projectsPage.sendMoneyButton']} →
        </Link>
      </div>

      {/* Projects Grid */}
      {projects.length === 0 ? (
        <div className="bg-white rounded-2xl border-2 border-dashed border-emerald-200 p-10 text-center space-y-2">
          <span className="text-3xl">🌱</span>
          <p className="text-sm font-semibold text-textMuted leading-relaxed max-w-md mx-auto">
            {content['projectsPage.emptyMessage']}
          </p>
        </div>
      ) : (
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((p) => {
          const pct = Math.min(
            100,
            Math.round((p.collectedBdt / Math.max(1, p.targetAmountBdt)) * 100)
          );
          return (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-gray-200/90 p-5 shadow-xs flex flex-col justify-between hover:border-primary/50 hover:shadow-md transition-all"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-darkGreen border border-emerald-200">
                    {p.category}
                  </span>
                  <span className="text-xs font-bold text-primary bg-emerald-50/50 px-2 py-0.5 rounded">
                    {pct}% {content['projectsPage.percentSuffix']}
                  </span>
                </div>

                <h2 className="text-xl font-bold text-darkGreen mb-2 leading-snug">{p.name}</h2>
                <p className="text-xs text-textMuted mb-5 leading-relaxed">{p.description}</p>
              </div>

              <div>
                {/* Progress Details */}
                <div className="bg-surfaceBg p-3 rounded-xl border border-gray-100 mb-4">
                  <div className="flex justify-between text-xs font-bold mb-1.5">
                    <span className="text-textMain">{content['projects.collectedLabel']}: {formatBdt(p.collectedBdt)}</span>
                    <span className="text-textMuted">{content['projects.targetLabel']}: {formatBdt(p.targetAmountBdt)}</span>
                  </div>
                  <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="bg-primary h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="flex items-center gap-2">
                  <Link
                    href={`/projects/${p.slug}`}
                    className="flex-1 text-center py-2.5 rounded-xl border border-primary/40 text-darkGreen font-bold text-xs hover:bg-emerald-50 transition-colors"
                  >
                    {content['projectsPage.detailButton']}
                  </Link>
                  <Link
                    href={`/donate?project=${encodeURIComponent(p.id)}`}
                    className="flex-1 text-center py-2.5 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-xs transition-colors shadow-xs"
                  >
                    {content['projects.donateButton']}
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}
