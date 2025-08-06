import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SocketProvider } from "@/context/SocketProvider";
import { SubscriptionProvider } from "@/context/SubscriptionProvider";
import { SubscriptionModal } from "@/components/ui/subscription-modal";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Video Conference App",
  description: "Modern video conferencing application with real-time communication",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased relative`}
      >
        <div className="fixed inset-0 bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-950 dark:to-purple-950 -z-10"></div>
        <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-transparent to-transparent -z-10"></div>
        <SocketProvider>
          <SubscriptionProvider userId="user-123"> {/* Replace with actual user ID */}
            {children}
            <SubscriptionModal />
          </SubscriptionProvider>
        </SocketProvider>
      </body>
    </html>
  );
}
