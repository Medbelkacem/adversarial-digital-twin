import type { Metadata } from "next";
import "./globals.css";
import AnimatedBackground from "@/components/AnimatedBackground";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";

export const metadata: Metadata = {
  title: "Adversarial Digital Twin — Synthetic Failure Generator",
  description:
    "Train predictive-maintenance AI on physics-based synthetic machine failures before they ever happen.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans text-slate-200 antialiased">
        <AnimatedBackground />
        <div className="flex min-h-screen w-full">
          <Sidebar />
          <div className="flex min-h-screen w-full flex-1 flex-col">
            <TopBar />
            <main className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
