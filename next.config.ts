import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://va.vercel-scripts.com https://apis.google.com https://pagead2.googlesyndication.com https://*.adtrafficquality.google https://*.google.com https://*.googlesyndication.com https://ep2.adtrafficquality.google",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: blob: https://images.unsplash.com https://*.googleusercontent.com https://lh3.googleusercontent.com https://avatars.githubusercontent.com https://res.cloudinary.com https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://stats.g.doubleclick.net https://www.googletagmanager.com https://pagead2.googlesyndication.com https://tpc.googlesyndication.com https://googleads.g.doubleclick.net https://www.google.com https://www.google.com.pk https://*.adtrafficquality.google",
      "font-src 'self' https://fonts.gstatic.com",
      "connect-src 'self' https://api.crushsvg.net https://staging.api.crushsvg.net https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://stats.g.doubleclick.net https://www.googletagmanager.com https://region1.google-analytics.com https://va.vercel-scripts.com https://vitals.vercel-insights.com https://firebaseauth.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://ep1.adtrafficquality.google https://*.google.com https://*.doubleclick.net https://*.googlesyndication.com https://*.googleapis.com https://*.vercel-scripts.com https://*.vercel-insights.com https://ep2.adtrafficquality.google",
      "frame-src 'self' https://accounts.google.com https://crushsvg-b306d.firebaseapp.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.adtrafficquality.google https://www.google.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "upgrade-insecure-requests",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  trailingSlash: false,
  skipTrailingSlashRedirect: true,
  serverExternalPackages: [
    "@visioncortex/vtracer",
    "sharp",
    "@huggingface/transformers",
    "onnxruntime-node",
    "onnxruntime-web",
  ],
  outputFileTracingIncludes: {
    "/api/v1/background-remove": [
      "./node_modules/@huggingface/transformers/**/*",
      "./node_modules/onnxruntime-common/**/*",
      "./node_modules/onnxruntime-node/package.json",
      "./node_modules/onnxruntime-node/dist/**/*",
      "./node_modules/onnxruntime-web/package.json",
      "./node_modules/onnxruntime-web/dist/ort.js",
      "./node_modules/onnxruntime-web/dist/ort.mjs",
      "./node_modules/onnxruntime-web/dist/ort.min.*",
      "./node_modules/onnxruntime-web/dist/ort.wasm.*",
      "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
      "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
    ],
    // PNG-to-SVG runs the same background-removal pipeline inside this route.
    "/api/v1/vectorize": [
      "./node_modules/@huggingface/transformers/**/*",
      "./node_modules/onnxruntime-common/**/*",
      "./node_modules/onnxruntime-node/package.json",
      "./node_modules/onnxruntime-node/dist/**/*",
      "./node_modules/onnxruntime-web/package.json",
      "./node_modules/onnxruntime-web/dist/ort.js",
      "./node_modules/onnxruntime-web/dist/ort.mjs",
      "./node_modules/onnxruntime-web/dist/ort.min.*",
      "./node_modules/onnxruntime-web/dist/ort.wasm.*",
      "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
      "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
    ],
  },
  outputFileTracingExcludes: {
    "*": [
      "./node_modules/onnxruntime-node/bin/**/*",
      "./node_modules/onnxruntime-web/dist/*.map",
      "./node_modules/onnxruntime-web/dist/*.jsep.*",
      "./node_modules/onnxruntime-web/dist/*.asyncify.*",
      "./node_modules/onnxruntime-web/dist/*.jspi.*",
      "./node_modules/onnxruntime-web/dist/ort.all*",
      "./node_modules/onnxruntime-web/dist/ort.webgl*",
      "./node_modules/onnxruntime-web/dist/ort.webgpu*",
    ],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "*.googleusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, follow" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, follow" },
        ],
      },
      {
        source: "/(sitemap\\.xml|robots\\.txt|llms\\.txt|llms-full\\.txt|68434d213b77fa63ae8ffaa76729dcee\\.txt)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/sitemap.xml",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=0, must-revalidate",
          },
        ],
      },
      {
        source: "/(CrushSVG-logo\\.svg|icon\\.svg|icon-192\\.png|icon-512\\.png|favicon-48x48\\.png|favicon-32x32\\.png|favicon\\.ico|manifest\\.webmanifest|site\\.webmanifest|.*\\.(?:webp|png|jpg|jpeg|gif|ico|svg|woff2|woff|ttf))",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'crushsvg.net',
          },
        ],
        destination: 'https://www.crushsvg.net/:path*',
        permanent: true,
      },
      { source: "/privacy", destination: "/privacy-policy", permanent: true },
      { source: "/contact", destination: "/contact-us", permanent: true },
      { source: "/tools", destination: "/#converter", permanent: true },
      { source: "/svg-cleaner", destination: "/svg-optimizer", permanent: true },
      { source: "/svg-converter", destination: "/", permanent: true },
      { source: "/pricing", destination: "/#converter", permanent: true },
      { source: "/dashboard", destination: "/profile", permanent: true },
      { source: "/history", destination: "/profile", permanent: true },
      { source: "/settings", destination: "/profile", permanent: true },
    ];
  },
};

export default withSentryConfig(withNextIntl(nextConfig), {
  // Sentry organization & project (set in your Sentry dashboard)
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,

  // Upload source maps to Sentry for readable stack traces in production
  silent: true,

  webpack: {
    // Automatically instrument Next.js server functions
    autoInstrumentServerFunctions: true,
    // Tree-shake Sentry debug code from client bundles
    treeshake: { removeDebugLogging: true },
  },

  // Tunnel Sentry requests through your own domain (avoids ad-blockers)
  tunnelRoute: "/monitoring",
});
