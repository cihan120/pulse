import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Fredoka } from "next/font/google";
import Header from "@/components/header/Header";
import InlineScript from "@/components/ui/InlineScript";
import { themeScript } from "@/lib/theme";
import "./globals.css";

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

const fredoka = Fredoka({
  variable: "--font-wordmark",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Pulse",
  description: "Share what's on your mind and see what's happening.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jakartaSans.variable} ${fredoka.variable}`}
      // The theme script sets data-theme before hydration.
      suppressHydrationWarning
    >
      <head>
        <InlineScript html={themeScript} />
      </head>
      <body>
        <Header />
        {children}
      </body>
    </html>
  );
}
