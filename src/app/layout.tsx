import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/PwaRegister";
import InspectGuard from "@/components/InspectGuard";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: "Web IDE — browser-এই code লেখো",
  description:
    "Browser-এই code লেখো, চালাও, preview দেখো। JavaScript, Python, C++, React — login করে project save, share link, GitHub import আর terminal সহ।",
  applicationName: "Web IDE",
  appleWebApp: { capable: true, title: "Web IDE", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Web IDE",
    description: "Browser-এই code লেখো, চালাও, preview দেখো।",
    type: "website",
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512 }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#181818",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="bn"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <PwaRegister />
        <InspectGuard />
      </body>
    </html>
  );
}
