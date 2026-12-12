import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PageTracker } from "./_components/page-tracker";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Every relative URL in metadata (canonical links, OG images) resolves
  // against this — without it they'd resolve against whatever host served
  // the request, which breaks the moment a crawler hits www or a preview.
  metadataBase: new URL("https://trenodo.com"),
  title: "Trenodo",
  description:
    "Tools for working musicians. Teaching, links and press, in one account.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <PageTracker />
      </body>
    </html>
  );
}
