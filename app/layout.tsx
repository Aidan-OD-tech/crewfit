import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

// Exposed as --font-archivo; styles/tokens.css builds --font-sans from it. The wdth axis
// gives the expanded display cut (.font-display in globals.css).
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: "CrewFit",
  description:
    "Turn a vendor's size chart into an order that fits your crew, and see who it leaves out.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
