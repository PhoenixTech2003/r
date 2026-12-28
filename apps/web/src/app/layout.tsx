import type { Metadata, Viewport } from "next";
import { Figtree, Gloock } from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const gloock = Gloock({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-gloock",
  display: "swap",
});

const figtree = Figtree({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
});

const IOS_SPLASH_SPECS = [
  { file: "1179x2556", w: 393, h: 852, r: 3 },
  { file: "1290x2796", w: 430, h: 932, r: 3 },
  { file: "1170x2532", w: 390, h: 844, r: 3 },
  { file: "1206x2622", w: 402, h: 874, r: 3 },
  { file: "1320x2868", w: 440, h: 956, r: 3 },
  { file: "750x1334", w: 375, h: 667, r: 2 },
  { file: "1640x2360", w: 820, h: 1180, r: 2 },
  { file: "1284x2778", w: 428, h: 926, r: 3 },
  { file: "1125x2436", w: 375, h: 812, r: 3 },
  { file: "828x1792", w: 414, h: 896, r: 2 },
  { file: "1668x2388", w: 834, h: 1194, r: 2 },
] as const;

const appleStartupImages = IOS_SPLASH_SPECS.flatMap(({ file, w, h, r }) => [
  {
    url: `/splash/apple-splash-${file}-light.png`,
    media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait) and (prefers-color-scheme: light)`,
  },
  {
    url: `/splash/apple-splash-${file}-dark.png`,
    media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait) and (prefers-color-scheme: dark)`,
  },
]);

export const metadata: Metadata = {
  title: {
    default: "R — Questions that bring you closer",
    template: "%s — R",
  },
  description:
    "Join a live video room with up to 3 friends or your partner and talk through AI-generated questions, one card at a time.",
  applicationName: "R",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "R",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBEDEC" },
    { media: "(prefers-color-scheme: dark)", color: "#1E0D16" },
  ],
};

// Runs synchronously before React hydrates to prevent light/dark flash on launch.
const THEME_INIT_SCRIPT = `(function(){try{var a=localStorage.getItem("r_appearance");var d=a==="dark"||(a!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var t=d?"dark":"light";var bg=d?"#1E0D16":"#FBEDEC";var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t;r.style.backgroundColor=bg;var ms=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<ms.length;i++){ms[i].setAttribute("content",bg);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${gloock.variable} ${figtree.variable}`} suppressHydrationWarning>
      <head>
        {appleStartupImages.map((img) => (
          <link key={img.url} rel="apple-touch-startup-image" href={img.url} media={img.media} />
        ))}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
