import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { serverApiBaseUrl } from './src/core/api/config';

const withNextIntl = createNextIntlPlugin('./src/core/i18n/request.ts');

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Security headers on every response (DECISIONS.md, "Security headers"). Next.js writes inline
 * scripts for hydration, so script-src keeps 'unsafe-inline' (a nonce would force every page to be
 * rendered per request); the rest of the policy still stops framing, plugins, base-tag and form
 * hijacking, and any request to another site.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isProduction ? '' : ' ws: wss:'}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // `page.dev.tsx` routes (e.g. /dev/ui) exist only in development.
  pageExtensions: isProduction ? ['tsx', 'ts'] : ['dev.tsx', 'tsx', 'ts'],
  poweredByHeader: false,
  /**
   * Same-site API proxy (DECISIONS.md, "Session"): the browser calls /api/v1/* on this site and
   * Next forwards it to jesan-api, passing Set-Cookie back untouched. Rewrites are resolved at
   * BUILD time, so API_INTERNAL_URL must be set before `next build` in every deployment.
   * Real route files (e.g. /api/v1/auth/resume) are matched before these rewrites.
   */
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async rewrites() {
    const api = serverApiBaseUrl();
    return [
      { source: '/api/v1/:path*', destination: `${api}/:path*` },
      { source: '/uploads/:path*', destination: `${api}/uploads/:path*` },
    ];
  },
};

export default withNextIntl(nextConfig);
