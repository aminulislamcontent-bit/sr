import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/components/providers/auth-provider";
import { UIProvider } from "@/components/providers/ui-provider";
import { QueryProvider } from "@/components/providers/query-provider";

export const metadata: Metadata = {
  title: "TourGarageBD — Premium Travel Booking & Holidays | Flights, Hotels, Tours, Visa, Hajj & Umrah",
  description: "TourGarageBD is Bangladesh's premium travel agency. Book flights, hotels, domestic & international tour packages, visa assistance, Hajj & Umrah, medical tourism and corporate travel.",
  keywords: ["TourGarageBD", "Bangladesh travel agency", "flight booking Bangladesh", "Hajj package", "tour packages Dhaka", "visa assistance", "Cox's Bazar tour", "Maldives package", "Dubai tour"],
  authors: [{ name: "TourGarageBD" }],
  metadataBase: new URL("https://www.tourgaragebd.com"),
  alternates: { canonical: "https://www.tourgaragebd.com" },
  openGraph: {
    title: "TourGarageBD — Premium Travel Booking & Holidays",
    description: "Flights, hotels, tours, visa, Hajj & Umrah and corporate travel — all in one platform.",
    url: "https://www.tourgaragebd.com",
    siteName: "TourGarageBD",
    type: "website",
    locale: "en_US",
  },
  robots: { index: true, follow: true },
};

export const viewport = { themeColor: "#0D2A6B", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased bg-background text-foreground">
        <QueryProvider><AuthProvider><UIProvider>
          {children}
          <Toaster />
          <SonnerToaster position="top-right" richColors closeButton />
        </UIProvider></AuthProvider></QueryProvider>
      </body>
    </html>
  );
}
