import {
  ApiResponse,
  ProjectDTO,
  TransparencySummaryDTO,
} from '../../../packages/shared/src/types/index';
import {
  ContentMap,
  DEFAULT_CONTENT,
  resolveContent,
} from '../../../packages/shared/src/content/registry';
import { prisma } from './prisma';

// The API lives in this same Next app (`app/api/[...slug]/route.ts`), so both the
// browser and server-side rendering talk to it. Never point this at a different port
// unless you have deliberately opted into the API_REWRITE_ENABLED proxy.
function resolveApiBaseUrl(): string {
  if (typeof window !== 'undefined') return '/api';
  const configured = process.env.NEXT_PUBLIC_SITE_URL || process.env.API_INTERNAL_URL;
  if (configured) return `${configured.replace(/\/+$/, '')}/api`;
  return `http://127.0.0.1:${process.env.WEB_PORT || 3000}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_COOKIE = 'ds_csrf';
const CSRF_HEADER = 'x-csrf-token';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

let csrfTokenFallback: string | null = null;

/**
 * The session's CSRF token. It is mirrored in the readable `ds_csrf` cookie at
 * sign-in; when the cookie is missing (older session, private mode) we ask
 * /auth/me once. Returns null for anonymous visitors, who need no token.
 */
async function loadCsrfToken(force = false): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (!force) {
    const fromCookie = readCookie(CSRF_COOKIE);
    if (fromCookie) return fromCookie;
    if (csrfTokenFallback) return csrfTokenFallback;
  }
  try {
    const res = await fetch(`${API_BASE_URL.replace(/\/+$/, '')}/auth/me`, {
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { csrfToken?: string | null } };
    csrfTokenFallback = json?.data?.csrfToken ?? null;
    return csrfTokenFallback;
  } catch {
    return null;
  }
}

async function sendRequest(
  url: string,
  options: RequestInit,
  method: string,
  withFreshToken: boolean
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...((options.headers as Record<string, string> | undefined) || {}),
  };

  if (!SAFE_METHODS.has(method)) {
    const token = await loadCsrfToken(withFreshToken);
    if (token) headers[CSRF_HEADER] = token;
  }

  return fetch(url, {
    ...options,
    method,
    credentials: 'include',
    cache: options.cache ?? 'no-store',
    headers,
  });
}

async function parseResponse<T>(res: Response): Promise<ApiResponse<T>> {
  if (!res.ok) {
    const errorText = await res.text();
    try {
      return JSON.parse(errorText) as ApiResponse<T>;
    } catch {
      return {
        success: false,
        error: {
          code: `HTTP_${res.status}`,
          message: `সার্ভার রেসপন্স ত্রুটি: ${res.status}`,
        },
      };
    }
  }
  return (await res.json()) as ApiResponse<T>;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = endpoint.startsWith('http')
    ? endpoint
    : `${API_BASE_URL.replace(/\/+$/, '')}/${endpoint.replace(/^\/+/, '')}`;
  const method = (options.method || 'GET').toUpperCase();

  try {
    let parsed = await parseResponse<T>(await sendRequest(url, options, method, false));

    // A stale CSRF token (the session was rotated in another tab) is refreshed
    // once and the request replayed, so the user never sees a confusing failure.
    if (!parsed.success && parsed.error?.code === 'CSRF_INVALID' && !SAFE_METHODS.has(method)) {
      parsed = await parseResponse<T>(await sendRequest(url, options, method, true));
    }

    return parsed;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: msg,
      },
    };
  }
}

export async function fetchPublicProjects(category?: string): Promise<ProjectDTO[]> {
  // If running on the server (SSR on Vercel), query NeonDB directly via Prisma
  if (typeof window === 'undefined') {
    try {
      const records = await prisma.donationProject.findMany({
        where: {
          status: 'ACTIVE',
          ...(category ? { category: category as any } : {}),
        },
        orderBy: { createdAt: 'asc' },
      });

      if (records && records.length > 0) {
        return records.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          category: p.category,
          imageUrl: p.imageUrl || '/assets/banner.jpg',
          targetAmountBdt: Number(p.targetAmountBdt),
          collectedBdt: Number(p.collectedBdt),
          status: p.status,
        }));
      }
    } catch {
      // Fallback to initial projects if DB query fails
    }
    return [];
  }

  // Client-side fetch
  const qs = category ? `?category=${encodeURIComponent(category)}` : '';
  const res = await apiRequest<ProjectDTO[]>(`/projects${qs}`, { cache: 'no-store' });
  return res.success && res.data ? res.data : [];
}

export async function fetchProjectBySlug(slug: string): Promise<ProjectDTO | null> {
  if (typeof window === 'undefined') {
    try {
      const p = await prisma.donationProject.findUnique({
        where: { slug },
        include: { updates: true },
      });
      if (p) {
        return {
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          category: p.category,
          imageUrl: p.imageUrl || '/assets/banner.jpg',
          targetAmountBdt: Number(p.targetAmountBdt),
          collectedBdt: Number(p.collectedBdt),
          status: p.status,
          updates: p.updates.map((u) => ({
            id: u.id,
            title: u.title,
            content: u.content,
            publishedAt: u.createdAt.toISOString(),
          })),
        };
      }
    } catch {
      // Fallback
    }
    return null;
  }

  const res = await apiRequest<ProjectDTO>(`/projects/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
  });
  return res.success ? res.data : null;
}

export async function fetchSiteContent(): Promise<ContentMap> {
  // Server-side render: read straight from Postgres so pages never wait on a fetch.
  if (typeof window === 'undefined') {
    try {
      const rows = await prisma.siteContent.findMany({ select: { key: true, value: true } });
      const overrides: ContentMap = {};
      for (const row of rows) overrides[row.key] = row.value;
      return resolveContent(overrides);
    } catch {
      return { ...DEFAULT_CONTENT };
    }
  }

  const res = await apiRequest<ContentMap>('/site-content', { cache: 'no-store' });
  return res.success && res.data ? resolveContent(res.data) : { ...DEFAULT_CONTENT };
}

export async function fetchTransparencySummary(): Promise<TransparencySummaryDTO | null> {
  const bkash = process.env.BKASH_RECEIVING_NUMBER || '01681253714';
  const nagad = process.env.NAGAD_RECEIVING_NUMBER || '01681253714';

  if (typeof window === 'undefined') {
    try {
      const [donationsAgg, expensesAgg, projects, pendingCount, verifiedCount, approvedExpensesCount] =
        await Promise.all([
          prisma.donation.aggregate({
            _sum: { amountBdt: true },
            where: { status: 'VERIFIED' },
          }),
          prisma.expense.aggregate({
            _sum: { amountBdt: true },
            where: { status: 'APPROVED' },
          }),
          prisma.donationProject.findMany({
            where: { status: 'ACTIVE' },
            select: { id: true, name: true, collectedBdt: true },
          }),
          prisma.donation.count({ where: { status: 'PENDING' } }),
          prisma.donation.count({ where: { status: 'VERIFIED' } }),
          prisma.expense.count({ where: { status: 'APPROVED' } }),
        ]);

      const totalVerifiedDonationsBdt = Number(donationsAgg._sum.amountBdt || 0);
      const totalApprovedExpensesBdt = Number(expensesAgg._sum.amountBdt || 0);
      const remainingBalanceBdt = totalVerifiedDonationsBdt - totalApprovedExpensesBdt;

      return {
        totalVerifiedDonationsBdt,
        totalApprovedExpensesBdt,
        remainingBalanceBdt,
        pendingDonationsCount: pendingCount,
        verifiedDonationsCount: verifiedCount,
        approvedExpensesCount,
        receivingNumbers: { bkash, nagad },
        monthlyReport: [
          {
            month: 'অক্টোবর ২০২৬',
            donationsBdt: totalVerifiedDonationsBdt,
            expensesBdt: totalApprovedExpensesBdt,
          },
        ],
        projectAllocations: projects.map((p) => ({
          projectId: p.id,
          projectName: p.name,
          verifiedDonationsBdt: Number(p.collectedBdt),
          approvedExpensesBdt: 0,
        })),
      };
    } catch {
      // Fallback
    }

    return {
      totalVerifiedDonationsBdt: 0,
      totalApprovedExpensesBdt: 0,
      remainingBalanceBdt: 0,
      pendingDonationsCount: 0,
      verifiedDonationsCount: 0,
      approvedExpensesCount: 0,
      receivingNumbers: { bkash, nagad },
      monthlyReport: [],
      projectAllocations: [],
    };
  }

  const res = await apiRequest<TransparencySummaryDTO>('/transparency/summary', {
    cache: 'no-store',
  });
  return res.success ? res.data : null;
}
