import type { Metadata } from "next";
import { Inter, Nunito, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ConvexProvider } from "@/components/convex-provider";
import { getToken } from "@/lib/auth-server";

const sans = Inter({ variable: "--font-sans", subsets: ["latin"], display: "swap" });
const heading = Nunito({
  variable: "--font-heading",
  subsets: ["latin"],
  display: "swap",
  weight: ["600", "700", "800"],
});
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "NFVCB Admin", template: "%s · NFVCB Admin" },
  description: "Content management for the NFVCB website",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // If Convex can't be reached for a moment, render anyway: the client asks for
  // the token again once it loads, instead of every page failing with a 500.
  const token = await getToken().catch(() => undefined);
  return (
    <html lang="en" className={`${sans.variable} ${heading.variable} ${mono.variable} h-full`} suppressHydrationWarning>
      <body className="min-h-full">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <ConvexProvider initialToken={token}>{children}</ConvexProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
