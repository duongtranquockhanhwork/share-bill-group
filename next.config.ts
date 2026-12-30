import type { NextConfig } from 'next'

/**
 * Nothing on these pages comes from another site, so nothing else may load or be contacted. Next.js starts the page
 * with small inline scripts, which is why those have to be allowed.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  // Lets the browser tests build beside a running dev server.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          // The development server runs code with eval, which this would block.
          ...(process.env.NODE_ENV === 'production'
            ? [{ key: 'Content-Security-Policy', value: CONTENT_SECURITY_POLICY }]
            : []),
          // The address of a group is its key, so it must never reach another site.
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
      {
        source: '/g/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      {
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ]
  },
}

export default config
