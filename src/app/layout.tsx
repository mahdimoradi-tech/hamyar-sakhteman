import type { Metadata, Viewport } from "next";
import { Vazirmatn } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-vazirmatn",
  display: "swap",
});

export const metadata: Metadata = {
  title: "همیار ساختمان",
  description: "سامانه مدیریت یکپارچه خدمات فنی و نگهداری مجتمع‌های مسکونی",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "همیار ساختمان",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#2563EB",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body
        suppressHydrationWarning
        className="min-h-dvh bg-[#F1F5F9] font-sans text-slate-900 antialiased"
      >
        <PwaRegister />
        <div className="relative mx-auto min-h-dvh max-w-md bg-[#F8FAFC] pb-20 shadow-sm">
          {children}
        </div>
      </body>
    </html>
  );
}
