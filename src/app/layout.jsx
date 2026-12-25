import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ServiceWorker from "@/components/layout/ServiceWorker";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// The icons (favicon.ico, icon.svg, apple-icon.png in this folder) are added to
// every page by Next.js itself, because of their file names.
// Make them again from public/icons/icon.svg with: bash scripts/make-icons.sh
export const metadata = {
  title: "Orbit",
  applicationName: "Orbit",
  description: "Your day in one place: tasks, calendar, reminders, notes, habits and an AI assistant",
  manifest: "/manifest.json",
  // Added to an iPhone's home screen, Orbit opens full screen, named "Orbit".
  appleWebApp: { capable: true, title: "Orbit", statusBarStyle: "default" },
  // Stops iPhones turning numbers (like times) into phone-call links.
  formatDetection: { telephone: false },
};

// The colour of the phone's status bar and browser bar, light or dark like the page.
// public/manifest.json has no theme_color on purpose: it can only hold one colour, and
// Android would paint its button bar (back, home) with it in light and dark mode alike.
// viewportFit "cover" lets the page reach under an iPhone's rounded corners and
// home bar; the bottom menu keeps clear of them (see MobileNav).
export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
