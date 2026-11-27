import React from 'react';
import Link from 'next/link';
import { fetchPublicProjects, fetchTransparencySummary } from '../lib/api-client';
import { getSiteContent } from '../lib/site-content';
import { HighlightedText } from '../components/HighlightedText';
import { formatBdt } from '../lib/format';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [projects, summary, content] = await Promise.all([
    fetchPublicProjects(),
    fetchTransparencySummary(),
    getSiteContent(),
  ]);

  const totalDonated = summary?.totalVerifiedDonationsBdt ?? 0;
  const totalExpenses = summary?.totalApprovedExpensesBdt ?? 0;
  const remaining = summary?.remainingBalanceBdt ?? 0;

  return (
    <div className="space-y-12 pb-16">
      {/* 1. Hero Banner Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/70 via-white to-surfaceBg border-b border-emerald-900/10 py-10 md:py-16">
        <div className="max-w-6xl mx-auto px-4 grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold/15 border border-gold/40 text-darkGreen font-bold text-xs uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-gold animate-pulse" />
              <span>{content['home.heroBadge']}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-darkGreen leading-[1.2] tracking-tight">
              <HighlightedText
                text={content['home.heroTitle']}
                highlight={content['home.heroTitleHighlight']}
                highlightClassName="text-primary underline decoration-gold/60 decoration-wavy"
              />
            </h1>

            <p className="text-base sm:text-lg text-textMuted leading-relaxed max-w-xl">
              {content['home.heroDescription']}
            </p>

            {/* Quick Send Money Pill Banner */}
            <div className="p-3 rounded-xl bg-white border border-emerald-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3 max-w-xl">
              <div className="flex items-center gap-2.5">
                <div className="flex -space-x-1">
                  <span className="w-6 h-6 rounded-full bg-[#E2136E] text-white flex items-center justify-center font-bold text-[10px]">bK</span>
                  <span className="w-6 h-6 rounded-full bg-[#F7941D] text-white flex items-center justify-center font-bold text-[10px]">ন</span>
                </div>
                <div className="text-xs">
                  <span className="text-textMuted block text-[10px]">{content['donate.numberLabel']}</span>
                  <span className="font-mono font-bold text-darkGreen text-sm select-all">{content['donate.bkashNumber']}</span>
                </div>
              </div>
              <Link
                href="/donate"
                className="text-xs px-3 py-1.5 rounded-lg bg-emerald-100/80 text-darkGreen font-bold hover:bg-emerald-200 transition-colors"
              >
                {content['donate.sendMoneyButton']} →
              </Link>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/donate"
                className="px-6 py-3 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-base shadow-sm hover:shadow transition-all flex items-center gap-2"
              >
                <span>{content['home.ctaDonate']}</span>
                <span>৳</span>
              </Link>
              <Link
                href="/projects"
                className="px-5 py-3 rounded-xl bg-white border border-gray-300 hover:border-primary text-darkGreen font-bold text-base transition-colors"
              >
                {content['home.ctaProjects']}
              </Link>
              <Link
                href="/transparency"
                className="px-4 py-3 text-primary font-semibold text-sm hover:underline"
              >
                {content['home.ctaTransparency']} →
              </Link>
            </div>
          </div>

          {/* Hero Banner Image */}
          <div className="md:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border-2 border-gold/40 shadow-lg bg-white group">
              <img
                src="/assets/banner.jpg"
                alt={`${content['site.name']} — ${content['site.tagline']}`}
                className="w-full h-auto object-cover max-h-[380px] group-hover:scale-102 transition-transform duration-300"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-4 text-white">
                <span className="text-xs bg-gold text-darkGreen px-2 py-0.5 rounded font-bold">{content['home.heroImageBadge']}</span>
                <p className="text-sm font-semibold mt-1">
                  &ldquo;{content['home.heroImageCaption']}&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Live Financial Transparency Summary */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="text-xs font-bold uppercase tracking-wider text-primary bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            {content['transparency.badge']}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-darkGreen mt-2 tracking-tight">
            {content['transparency.title']}
          </h2>
          <p className="text-textMuted text-xs sm:text-sm mt-1">
            {content['transparency.description']}
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-5">
          {/* Total Verified Donations */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs border-t-4 border-t-primary relative overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-textMuted uppercase tracking-wider">{content['transparency.donationsLabel']}</span>
              <span className="text-xl">🤲</span>
            </div>
            <div className="text-3xl font-extrabold text-darkGreen tracking-tight">
              {formatBdt(totalDonated)}
            </div>
            <p className="text-[11px] text-emerald-700 font-medium mt-2 flex items-center gap-1">
              <span>✓</span>
              <span>{content['transparency.donationsNote']}</span>
            </p>
          </div>

          {/* Total Approved Expenses */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs border-t-4 border-t-gold relative overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-textMuted uppercase tracking-wider">{content['transparency.expensesLabel']}</span>
              <span className="text-xl">📋</span>
            </div>
            <div className="text-3xl font-extrabold text-darkGreen tracking-tight">
              {formatBdt(totalExpenses)}
            </div>
            <p className="text-[11px] text-amber-800 font-medium mt-2 flex items-center gap-1">
              <span>✓</span>
              <span>{content['transparency.expensesNote']}</span>
            </p>
          </div>

          {/* Remaining Balance */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-xs border-t-4 border-t-emerald-600 relative overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-textMuted uppercase tracking-wider">{content['transparency.balanceLabel']}</span>
              <span className="text-xl">💰</span>
            </div>
            <div className="text-3xl font-extrabold text-primary tracking-tight">
              {formatBdt(remaining)}
            </div>
            <p className="text-[11px] text-textMuted mt-2 flex items-center gap-1">
              <span>=</span>
              <span>{content['transparency.balanceNote']}</span>
            </p>
          </div>
        </div>

        <div className="text-center mt-6">
          <Link
            href="/transparency"
            className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:text-darkGreen bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-200/60 hover:border-primary transition-all"
          >
            <span>{content['transparency.auditLink']}</span>
            <span>→</span>
          </Link>
        </div>
      </section>

      {/* 3. Donation Projects Grid */}
      <section className="bg-white border-y border-gray-200/80 py-12">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primary bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                {content['projects.badge']}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-darkGreen mt-2 tracking-tight">
                {content['projects.title']}
              </h2>
              <p className="text-textMuted text-xs sm:text-sm mt-1">
                {content['projects.description']}
              </p>
            </div>
            <Link
              href="/projects"
              className="text-xs font-bold text-primary hover:underline shrink-0"
            >
              {content['projects.browseAll']} →
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.length === 0 ? (
              <div className="sm:col-span-2 lg:col-span-3 bg-white rounded-2xl border-2 border-dashed border-emerald-200 p-10 text-center space-y-2">
                <span className="text-3xl" aria-hidden="true">🌱</span>
                <p className="text-sm font-semibold text-textMuted leading-relaxed max-w-md mx-auto">
                  {content['projectsPage.emptyMessage']}
                </p>
                <Link
                  href="/donate"
                  className="inline-block mt-1 px-4 py-2 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-xs transition-colors"
                >
                  {content['home.ctaDonate']} →
                </Link>
              </div>
            ) : (
            projects.map((p) => {
              const pct = Math.min(
                100,
                Math.round((p.collectedBdt / Math.max(1, p.targetAmountBdt)) * 100)
              );
              return (
                <div
                  key={p.id}
                  className="bg-surfaceBg rounded-2xl border border-gray-200 p-5 flex flex-col hover:border-primary/50 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-darkGreen">
                      {p.category}
                    </span>
                    <span className="text-xs font-bold text-primary">{pct}% {content['projects.progressSuffix']}</span>
                  </div>

                  <h3 className="text-lg font-bold text-darkGreen mb-1.5">{p.name}</h3>
                  <p className="text-xs text-textMuted mb-4 flex-1 line-clamp-3 leading-relaxed">
                    {p.description}
                  </p>

                  {/* Progress Bar */}
                  <div className="space-y-1.5 mb-4 bg-white p-3 rounded-xl border border-gray-100">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-textMain">{content['projects.collectedLabel']}: {formatBdt(p.collectedBdt)}</span>
                      <span className="text-textMuted">{content['projects.targetLabel']}: {formatBdt(p.targetAmountBdt)}</span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="bg-primary h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      href={`/projects/${p.slug}`}
                      className="flex-1 text-center py-2 rounded-xl border border-primary/40 text-darkGreen font-bold text-xs hover:bg-emerald-50 transition-colors"
                    >
                      {content['projects.detailButton']}
                    </Link>
                    <Link
                      href={`/donate?project=${encodeURIComponent(p.id)}`}
                      className="flex-1 text-center py-2 rounded-xl bg-primary hover:bg-darkGreen text-white font-bold text-xs transition-colors"
                    >
                      {content['projects.donateButton']}
                    </Link>
                  </div>
                </div>
              );
            })
            )}
          </div>
        </div>
      </section>

      {/* 4. Daily Sadaqah Habit Section */}
      <section className="max-w-4xl mx-auto px-4">
        <div className="bg-gradient-to-r from-emerald-900 to-darkGreen text-white p-6 sm:p-10 rounded-3xl border-2 border-gold/60 shadow-md relative overflow-hidden">
          <div className="max-w-xl space-y-4">
            <span className="inline-block bg-gold text-darkGreen font-extrabold text-xs px-3 py-1 rounded-full uppercase tracking-wider">
              {content['donate.habitBadge']}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {content['donate.habitTitle']}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
              {content['donate.habitDescription']}
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/account"
                className="px-6 py-2.5 rounded-xl bg-gold hover:bg-yellow-400 text-darkGreen font-extrabold text-sm shadow-sm transition-all"
              >
                {content['donate.habitCta']} →
              </Link>
              <Link
                href="/donate"
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/20 transition-all"
              >
                {content['home.ctaDonate']}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Community Welfare Links: Blood Donors & Help Requests */}
      <section className="max-w-6xl mx-auto px-4 grid sm:grid-cols-2 gap-6">
        {/* Blood Donors Teaser */}
        <div className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-200/90 shadow-xs flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center font-bold text-xl mb-3">
              🩸
            </div>
            <h3 className="text-xl font-bold text-darkGreen mb-1.5">
              {content['bloodDonors.teaserTitle']}
            </h3>
            <p className="text-xs sm:text-sm text-textMuted leading-relaxed mb-4">
              {content['bloodDonors.teaserDescription']}
            </p>
          </div>
          <div className="flex items-center gap-3 pt-2 border-t border-gray-100">
            <Link
              href="/blood-donors"
              className="text-xs font-bold text-primary hover:text-darkGreen flex items-center gap-1"
            >
              <span>{content['bloodDonors.teaserLink']}</span>
              <span>→</span>
            </Link>
            <span className="text-gray-300">|</span>
            <Link
              href="/account"
              className="text-xs font-medium text-textMuted hover:text-darkGreen"
            >
              {content['bloodDonors.teaserRegisterLink']}
            </Link>
          </div>
        </div>

        {/* Community Help Requests Teaser */}
        <div className="bg-white p-6 sm:p-7 rounded-2xl border border-gray-200/90 shadow-xs flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-primary flex items-center justify-center font-bold text-xl mb-3">
              🤝
            </div>
            <h3 className="text-xl font-bold text-darkGreen mb-1.5">
              {content['helpRequests.teaserTitle']}
            </h3>
            <p className="text-xs sm:text-sm text-textMuted leading-relaxed mb-4">
              {content['helpRequests.teaserDescription']}
            </p>
          </div>
          <div className="flex items-center gap-3 pt-2 border-t border-gray-100">
            <Link
              href="/help-requests"
              className="text-xs font-bold text-primary hover:text-darkGreen flex items-center gap-1"
            >
              <span>{content['helpRequests.teaserLink']}</span>
              <span>→</span>
            </Link>
            <span className="text-gray-300">|</span>
            <Link
              href="/account"
              className="text-xs font-medium text-textMuted hover:text-darkGreen"
            >
              {content['helpRequests.teaserSubmitLink']}
            </Link>
          </div>
        </div>
      </section>

      {/* 6. Quranic Ayah & Hadith Inspiration */}
      <section className="max-w-4xl mx-auto px-4">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border-2 border-gold/50 shadow-xs text-center space-y-3">
          <span className="text-2xl">✨</span>
          <blockquote className="text-base sm:text-lg font-bold text-darkGreen leading-relaxed max-w-2xl mx-auto">
            &ldquo;{content['home.quote']}&rdquo;
          </blockquote>
          <div className="text-xs font-semibold text-gold">
            {content['home.quoteSource']}
          </div>
        </div>
      </section>
    </div>
  );
}
