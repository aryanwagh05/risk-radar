import type { Metadata } from "next";
import { Forum, Geist_Mono, Neuton } from "next/font/google";
import "./globals.css";

const forum = Forum({
  variable: "--font-forum",
  subsets: ["latin"],
  weight: "400",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const neuton = Neuton({
  variable: "--font-neuton",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "Risk Radar | AI Portfolio Risk Intelligence",
  description:
    "A polished fintech dashboard for portfolio risk analytics, allocation tracking, and educational AI insights.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${forum.variable} ${geistMono.variable} ${neuton.variable} h-full antialiased`}
    >
      <body className={`${forum.className} flex min-h-full flex-col`}>{children}</body>
    </html>
  );
}
