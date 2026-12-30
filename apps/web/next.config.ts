import { withContentCollections } from "@content-collections/next";
import type { NextConfig } from "next";

// 'unsafe-inline' for Next's inline scripts: nonces don't work with prerendered pages.
const contentSecurityPolicy = [
  "default-src 'self'",
  [
    "script-src 'self' 'unsafe-inline'",
    "https://www.googletagmanager.com",
    "https://us-assets.i.posthog.com",
    "https://www.youtube.com",
    "https://s.ytimg.com",
    "https://challenges.cloudflare.com",
  ].join(" "),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com https://i3.ytimg.com https://pbs.twimg.com https://avatars.githubusercontent.com https://img.shields.io https://www.google-analytics.com https://www.googletagmanager.com",
  "font-src 'self' data:",
  [
    "connect-src 'self'",
    "https://us.i.posthog.com",
    "https://us-assets.i.posthog.com",
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://www.googletagmanager.com",
    // Lesson code runs on the public Rust Playground.
    "https://play.rust-lang.org",
  ].join(" "),
  [
    "frame-src https://giscus.app",
    "https://www.youtube-nocookie.com",
    "https://www.youtube.com",
    "https://challenges.cloudflare.com",
  ].join(" "),
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Keep links prefetching as they did before this option existed; Next 16.5
  // warns when it's unset alongside cacheComponents.
  partialPrefetching: false,
  poweredByHeader: false,
  transpilePackages: [
    "@bhimrazy/github",
    "@bhimrazy/utils",
    "@bhimrazy/youtube",
  ],
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  images: {
    unoptimized: true,
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    remotePatterns: [
      {
        protocol: "http",
        hostname: "127.0.0.1",
      },
      {
        protocol: "https",
        hostname: "i3.ytimg.com",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
      },
      {
        protocol: "https",
        hostname: "pbs.twimg.com",
      },
    ],
  },
  experimental: {
    optimizePackageImports: ["clsx", "tailwind-merge"],
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
        },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        // Report-only until the Vercel preview shows no violations.
        {
          key: "Content-Security-Policy-Report-Only",
          value: contentSecurityPolicy,
        },
      ],
    },
    {
      // giscus loads these cross-origin from its iframe.
      source: "/giscus/:file*",
      headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
    },
    {
      // Browsers check for a new worker on each visit; a cached copy of the
      // script would hold updates back.
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" },
      ],
    },
  ],
  redirects: async () => {
    return [
      {
        source: "/blogs",
        destination: "/blog",
        permanent: true,
      },
      // Removed: the model never worked well enough to show.
      {
        source: "/projects/lung-tumours-segmentation",
        destination: "/projects",
        permanent: true,
      },
      // Four small pages, now one.
      ...[
        "chat-with-llama-3-2-vision",
        "chat-with-phi-3-vision",
        "chat-with-qwen2-vl",
        "chat-with-minicpm",
      ].map((slug) => ({
        source: `/projects/${slug}`,
        destination: "/projects/vision-llm-chat",
        permanent: true,
      })),
      // Old static brand assets: browsers still probe some of these paths.
      ...[
        ["/apple-touch-icon.png", "/apple-icon.png"],
        ["/apple-touch-icon-precomposed.png", "/apple-icon.png"],
        ["/site.webmanifest", "/manifest.webmanifest"],
        ["/opengraph-image.jpg", "/opengraph-image"],
        ["/blog-opengraph.jpg", "/opengraph-image"],
        // Addresses people and feed readers try when looking for the feed.
        ["/rss", "/feed.xml"],
        ["/rss.xml", "/feed.xml"],
        ["/feed", "/feed.xml"],
        ["/atom.xml", "/feed.xml"],
        ["/index.xml", "/feed.xml"],
      ].map(([source, destination]) => ({
        source,
        destination,
        permanent: true,
      })),
    ];
  },
};

export default withContentCollections(nextConfig);
