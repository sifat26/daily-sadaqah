import React from 'react';
import Link from 'next/link';
import { getSiteContent } from '../../lib/site-content';

export async function Footer() {
  const content = await getSiteContent();

  return (
    <footer className="bg-darkGreen text-white pt-12 pb-8 mt-16 border-t-4 border-gold">
      <div className="max-w-6xl mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-emerald-800/80">
          {/* Column 1: Brand Info */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-3">
              <img
                src="/assets/logo.png"
                alt={content['site.name']}
                width={40}
                height={40}
                className="w-10 h-10 rounded-lg bg-white p-0.5 object-contain"
              />
              <span className="font-bold text-lg text-white tracking-tight">{content['site.name']}</span>
            </div>
            <p className="text-xs text-emerald-100 leading-relaxed">
              {content['footer.about']}
            </p>
            <p className="text-[11px] text-gold font-medium">
              &ldquo;{content['footer.quote']}&rdquo;
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h4 className="font-bold text-sm text-gold mb-3 uppercase tracking-wider">{content['footer.quickLinksTitle']}</h4>
            <ul className="space-y-2 text-xs text-emerald-100">
              <li>
                <Link
                  href="/projects"
                  className="hover:text-gold transition-colors">
                  {content['footer.quickLink1']}
                </Link>
              </li>
              <li>
                <Link
                  href="/transparency"
                  className="hover:text-gold transition-colors">
                  {content['footer.quickLink2']}
                </Link>
              </li>
              <li>
                <Link
                  href="/blood-donors"
                  className="hover:text-gold transition-colors">
                  {content['footer.quickLink3']}
                </Link>
              </li>
              <li>
                <Link
                  href="/help-requests"
                  className="hover:text-gold transition-colors">
                  {content['footer.quickLink4']}
                </Link>
              </li>
              <li>
                <Link
                  href="/account"
                  className="hover:text-gold transition-colors">
                  {content['footer.quickLink5']}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Verified Manual Payment Details */}
          <div>
            <h4 className="font-bold text-sm text-gold mb-3 uppercase tracking-wider">
              {content['footer.paymentTitle']}
            </h4>
            <div className="space-y-2.5 text-xs">
              <div className="bg-emerald-900/60 p-2.5 rounded-lg border border-emerald-700/60">
                <div className="text-[11px] text-pink-300 font-semibold flex items-center justify-between">
                  <span>{content['footer.paymentBkashLabel']}</span>
                  <span className="text-[10px] bg-pink-950/80 text-pink-200 px-1.5 py-0.5 rounded">bKash</span>
                </div>
                <div className="font-mono text-sm font-bold text-white mt-0.5 select-all">
                  {content['donate.bkashNumber']}
                </div>
              </div>

              <div className="bg-emerald-900/60 p-2.5 rounded-lg border border-emerald-700/60">
                <div className="text-[11px] text-amber-300 font-semibold flex items-center justify-between">
                  <span>{content['footer.paymentNagadLabel']}</span>
                  <span className="text-[10px] bg-amber-950/80 text-amber-200 px-1.5 py-0.5 rounded">Nagad</span>
                </div>
                <div className="font-mono text-sm font-bold text-white mt-0.5 select-all">
                  {content['donate.nagadNumber']}
                </div>
              </div>
              <p className="text-[11px] text-emerald-200/80 leading-normal">
                * {content['footer.paymentNote']}
              </p>
            </div>
          </div>

          {/* Column 4: Trust & Transparency Guarantee */}
          <div>
            <h4 className="font-bold text-sm text-gold mb-3 uppercase tracking-wider">{content['footer.promiseTitle']}</h4>
            <ul className="space-y-2 text-xs text-emerald-100">
              <li className="flex items-start gap-2">
                <span className="text-gold font-bold">✓</span>
                <span>{content['footer.promise1']}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-gold font-bold">✓</span>
                <span>{content['footer.promise2']}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-gold font-bold">✓</span>
                <span>{content['footer.promise3']}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-gold font-bold">✓</span>
                <span>{content['footer.promise4']}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-emerald-200/90 text-center sm:text-left">
          <div>
            {content['footer.copyright']}
          </div>
          <div className="text-[11px] text-emerald-300">
            {content['footer.guarantee']}
          </div>
        </div>
      </div>
    </footer>
  );
}
