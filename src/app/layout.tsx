import type { Metadata } from "next";
import NextTopLoader from "nextjs-toploader";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "OZYIN — Operations & E-commerce Console",
    template: "%s | OZYIN",
  },
  description:
    "OZYIN single-brand commerce, inventory, finance & fulfillment command center.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-background text-foreground selection:bg-brand/15 selection:text-brand">
        <NextTopLoader
          color="#fa5100"
          initialPosition={0.12}
          crawlSpeed={160}
          height={3}
          crawl={true}
          showSpinner={false}
          easing="ease-out"
          speed={200}
          shadow="0 0 12px rgba(250, 81, 0, 0.7), 0 0 4px rgba(250, 81, 0, 0.45)"
          zIndex={1600}
        />
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
