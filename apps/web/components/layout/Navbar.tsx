'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { apiRequest } from '../../lib/api-client';
import {
  ContentMap,
  DEFAULT_CONTENT,
} from '../../../../packages/shared/src/content/registry';

export interface NavbarProps {
  content?: ContentMap;
}

interface MeResponse {
  user: { id: string; phone: string; name: string | null; role: string } | null;
  permissions: string[];
  canAccessAdmin: boolean;
  csrfToken: string | null;
}

export function Navbar({ content = DEFAULT_CONTENT }: NavbarProps) {
  const pathname = usePathname() || '/';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<MeResponse['user']>(null);
  const [canAccessAdmin, setCanAccessAdmin] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Session state comes from the server, so the navbar never guesses a role from
  // a stale client value.
  useEffect(() => {
    let cancelled = false;
    void apiRequest<MeResponse>('/auth/me')
      .then((res) => {
        if (cancelled || !res.success || !res.data) return;
        setUser(res.data.user);
        setCanAccessAdmin(res.data.canAccessAdmin);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  // Navigating away should never leave the mobile drawer hanging open.
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setMobileMenuOpen(false);
      toggleRef.current?.focus();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleLogout = useCallback(async () => {
    await apiRequest('/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    setUser(null);
    setCanAccessAdmin(false);
    setMobileMenuOpen(false);
    window.location.href = '/';
  }, []);

  const navItems = [
    { href: '/', label: content['menu.home'] },
    { href: '/projects', label: content['menu.projects'] },
    { href: '/transparency', label: content['menu.transparency'] },
    { href: '/blood-donors', label: content['menu.bloodDonors'] },
    { href: '/help-requests', label: content['menu.helpRequests'] },
    { href: '/account', label: content['menu.account'] },
  ];

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  const displayName = user?.name?.trim() || user?.phone || '';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-emerald-900/10 shadow-xs">
      <a href="#main-content" className="skip-link">
        মূল কনটেন্টে যান
      </a>

      <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-3 group shrink-0" aria-label={content['site.name']}>
          <img
            src="/assets/logo.png"
            alt={`${content['site.name']} লোগো`}
            width={46}
            height={46}
            className="w-11 h-11 rounded-xl border border-emerald-200/60 object-contain shrink-0 p-0.5 bg-white shadow-2xs group-hover:scale-102 transition-transform"
          />
          <div className="min-w-0">
            <span className="block font-bold text-lg md:text-xl text-darkGreen leading-tight tracking-tight whitespace-nowrap">
              {content['site.name']}
            </span>
            <span className="hidden xl:block text-[11px] text-textMuted font-normal leading-none mt-0.5 whitespace-nowrap">
              {content['site.tagline']}
            </span>
          </div>
        </Link>

        <nav className="hidden xl:flex items-center gap-0.5 2xl:gap-1" aria-label="প্রধান নেভিগেশন">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`px-2 xl:px-3 py-1.5 rounded-lg font-semibold text-[13px] xl:text-sm whitespace-nowrap transition-all ${
                  active
                    ? 'bg-primary/10 text-primary font-bold shadow-2xs'
                    : 'text-textMain hover:text-primary hover:bg-emerald-50/60'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {canAccessAdmin && (
            <Link
              href="/admin"
              aria-current={isActive('/admin') ? 'page' : undefined}
              className="px-2.5 py-1.5 rounded-lg font-semibold text-xs text-amber-900 bg-amber-100 border border-amber-300 hover:bg-amber-200 transition-colors whitespace-nowrap"
            >
              ★ {content['menu.adminBadge']}
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-2">
            {user ? (
              <>
                <Link
                  href="/account"
                  className="text-xs font-semibold text-darkGreen max-w-[140px] truncate hover:underline"
                  title={displayName}
                >
                  {displayName}
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-semibold whitespace-nowrap transition-colors"
                >
                  {content['menu.logout']}
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="px-3.5 py-1.5 rounded-lg border border-primary/40 text-darkGreen font-semibold text-sm whitespace-nowrap hover:bg-emerald-50 transition-colors"
              >
                {content['menu.login']}
              </Link>
            )}
            <Link
              href="/donate"
              className="px-3.5 xl:px-4 py-2 rounded-lg bg-primary hover:bg-darkGreen text-white font-bold text-sm shadow-xs hover:shadow-card transition-all inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{content['menu.donateButton']}</span>
              <span className="text-xs bg-white/20 px-1 rounded" aria-hidden="true">
                ৳
              </span>
            </Link>
          </div>

          <button
            ref={toggleRef}
            type="button"
            aria-label={mobileMenuOpen ? 'মেনু বন্ধ করুন' : 'মোবাইল মেনু খুলুন'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            className="xl:hidden inline-flex items-center justify-center p-2 rounded-lg border border-gray-300 text-darkGreen hover:bg-emerald-50 shrink-0"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="মোবাইল নেভিগেশন"
          className="xl:hidden bg-white border-t border-gray-200 px-4 py-3 space-y-1 shadow-card animate-slideDown max-h-[calc(100vh-4.5rem)] overflow-y-auto"
        >
          {user && (
            <p className="px-3 pb-2 text-xs text-textMuted">
              লগইন করা আছেন:{' '}
              <Link href="/account" className="font-bold text-darkGreen hover:underline">
                {displayName}
              </Link>
            </p>
          )}
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3 py-2.5 rounded-lg font-semibold text-sm ${
                  active ? 'bg-primary/10 text-primary font-bold' : 'text-textMain hover:bg-surfaceBg'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {canAccessAdmin && (
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-lg font-semibold text-sm text-amber-900 bg-amber-50 border border-amber-200"
            >
              ★ {content['menu.adminBadge']} {content['menu.adminBadgeMobile']}
            </Link>
          )}
          <div className="pt-3 border-t border-gray-200 flex gap-2">
            {user ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex-1 text-center py-2.5 rounded-lg border border-red-300 text-red-600 font-semibold text-sm"
              >
                {content['menu.logout']}
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2.5 rounded-lg border border-primary text-darkGreen font-semibold text-sm hover:bg-emerald-50 transition-colors"
              >
                {content['menu.login']}
              </Link>
            )}
            <Link
              href="/donate"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 text-center py-2.5 rounded-lg bg-primary text-white font-bold text-sm hover:bg-darkGreen transition-colors"
            >
              {content['menu.donateButton']}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
