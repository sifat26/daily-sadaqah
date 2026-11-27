// ============================================================================
// Daily Sadaqah — Session & CSRF helpers
// ----------------------------------------------------------------------------
// One place that knows how a signed-in visitor is recognised:
//   • the httpOnly `ds_session` cookie holds a random token, only its sha256 is
//     stored in the database, so a database leak cannot be replayed as a login;
//   • every session row also carries a `csrfToken`. The same value is mirrored in
//     the readable `ds_csrf` cookie so the browser can echo it in the
//     `x-csrf-token` header on mutating requests (double-submit check).
//
// The API route, the /admin layout and the /account layout all read sessions
// through this module so the rules can never drift apart.
// ============================================================================

import crypto from 'crypto';
import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME || 'ds_session';
export const CSRF_COOKIE = 'ds_csrf';
export const CSRF_HEADER = 'x-csrf-token';

/** How long a new session stays valid. Override with SESSION_TTL_DAYS. */
export function sessionTtlDays(): number {
  const configured = Number(process.env.SESSION_TTL_DAYS);
  if (Number.isFinite(configured) && configured >= 1 && configured <= 365) {
    return Math.floor(configured);
  }
  return 30;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Constant-time string compare that also tolerates different lengths. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export type SessionUser = Prisma.UserGetPayload<{ include: { role: true } }>;

export interface SessionContext {
  session: {
    id: string;
    csrfToken: string;
    expiresAt: Date;
  };
  user: SessionUser;
  tokenHash: string;
}

/**
 * Looks a raw cookie token up in the database. Expired, revoked, deleted and
 * non-active accounts are treated exactly like "not signed in".
 */
export async function loadSessionByToken(rawToken: string | undefined | null): Promise<SessionContext | null> {
  if (!rawToken || rawToken.length < 20) return null;
  try {
    const tokenHash = hashSessionToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: { include: { role: true } } },
    });
    if (!session) return null;
    if (session.revokedAt) return null;
    if (session.expiresAt.getTime() <= Date.now()) return null;
    if (session.user.deletedAt) return null;
    if (session.user.status !== 'ACTIVE') return null;
    return {
      session: { id: session.id, csrfToken: session.csrfToken, expiresAt: session.expiresAt },
      user: session.user,
      tokenHash,
    };
  } catch {
    return null;
  }
}

/** Session for an API route (reads the cookie off the incoming request). */
export async function getRequestSession(request: NextRequest): Promise<SessionContext | null> {
  return loadSessionByToken(request.cookies.get(SESSION_COOKIE)?.value);
}

/** Session for a server component / layout (reads the cookie jar). */
export async function getServerSession(): Promise<SessionContext | null> {
  return loadSessionByToken(cookies().get(SESSION_COOKIE)?.value);
}

/**
 * True when the request carries the session's CSRF token. Anonymous requests pass
 * (they hold no ambient authority); every request that rides on a session cookie
 * must present the matching token.
 */
export function hasValidCsrfToken(request: NextRequest, ctx: SessionContext | null): boolean {
  if (!ctx) return true;
  const provided = request.headers.get(CSRF_HEADER) || '';
  if (provided.length < 16) return false;
  return safeEqual(provided, ctx.session.csrfToken);
}

/** Writes both cookies after a successful sign-in / registration. */
export function applySessionCookies(
  response: NextResponse,
  { rawToken, csrfToken, ttlDays = sessionTtlDays() }: { rawToken: string; csrfToken: string; ttlDays?: number }
): void {
  const secure = process.env.NODE_ENV === 'production';
  const maxAge = Math.floor(ttlDays * 86400);
  response.cookies.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge,
    path: '/',
  });
  response.cookies.set(CSRF_COOKIE, csrfToken, {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    maxAge,
    path: '/',
  });
}

/** Clears both cookies on sign-out. */
export function clearSessionCookies(response: NextResponse): void {
  for (const name of [SESSION_COOKIE, CSRF_COOKIE]) {
    response.cookies.set(name, '', {
      httpOnly: name === SESSION_COOKIE,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    });
  }
}
