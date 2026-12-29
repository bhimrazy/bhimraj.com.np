import type { Metadata, Viewport } from "next";
import { DM_Sans, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { Suspense } from "react";
import { ActiveTabBar, TabBar } from "@/components/header/tab-bar";
import { Pwa } from "@/components/pwa";
import { ThemeProvider } from "@/components/theme-provider";
import { blog } from "@/config/blog";
import { siteConfig } from "@/config/site";
import { BRAND_COLORS } from "@/lib/brand";
import { startupImages } from "@/lib/ios-splash";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: siteConfig.name,
    template: `%s · ${siteConfig.author.name}`,
  },
  metadataBase: new URL(siteConfig.url),
  description: siteConfig.description,
  keywords: [
    "Bhimraj Yadav",
    "Software Engineer",
    "OSS Contributor",
    "PyTorch Lightning",
    "LitServe",
    "AI Engineer",
    "Python Developer",
    "Kathmandu Nepal",
  ],
  authors: [{ name: siteConfig.author.name, url: siteConfig.url }],
  creator: siteConfig.author.username,
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteConfig.url,
    title: siteConfig.name,
    description: siteConfig.description,
    siteName: siteConfig.author.name,
  },
  appleWebApp: {
    capable: true,
    title: "bhimraj",
    statusBarStyle: "default",
    startupImage: startupImages,
  },
  // Next only emits the unprefixed tag; iOS ignores startup images without this one.
  other: { "apple-mobile-web-app-capable": "yes" },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
    site: siteConfig.author.handle,
    creator: siteConfig.author.handle,
  },
};

/* next/font variables — use unique names to avoid conflict with @theme entries */
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-space-grotesk",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-dm-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

export const viewport: Viewport = {
  // Matches the OS before hydration; <Pwa /> then follows the site's theme.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BRAND_COLORS.paper },
    { media: "(prefers-color-scheme: dark)", color: BRAND_COLORS.night },
  ],
  // Draw under notches and the home indicator; fixed bars pad with
  // env(safe-area-inset-*).
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // scroll-pt clears the fixed header (4rem) plus a little air, so anchor
    // jumps and keyboard focus never land under it. scroll-mt values on
    // sections and headings add to it.
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${dmSans.variable} ${jetbrainsMono.variable} scroll-pt-[calc(4.5rem+env(safe-area-inset-top))]`}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
    >
      <head>
        {/* Rendered here, not via `alternates.types`: every page sets its own
            `alternates` (canonical), which replaces the root one wholesale. */}
        <link
          rel="alternate"
          type="application/rss+xml"
          title={blog.feed.title}
          href={blog.feed.path}
        />
        {/* Older iOS home-screen apps don't match display-mode: standalone;
            flag them before paint for the `installed` CSS variant. */}
        <script
          // eslint-disable-next-line react/no-danger -- static string
          dangerouslySetInnerHTML={{
            __html:
              'if(navigator.standalone)document.documentElement.dataset.standalone=""',
          }}
        />
      </head>
      <body className="flex min-h-dvh flex-col pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] antialiased installed:pb-[calc(var(--tab-bar-space)+0.5rem)]">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Suspense fallback={<TabBar />}>
            <ActiveTabBar />
          </Suspense>
          <Pwa />
        </ThemeProvider>
      </body>
    </html>
  );
}
