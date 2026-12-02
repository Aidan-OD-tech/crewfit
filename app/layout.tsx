import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Exposed as --font-inter; styles/tokens.css builds --font-sans from it.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CrewFit",
  description:
    "Turn a vendor's size chart into an order that fits your crew, and see who it leaves out.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
