import type { Metadata, Viewport } from "next";
import {
  Corben,
  Geist_Mono,
  Nunito_Sans,
  Quicksand,
} from "next/font/google";
import "./globals.css";

/*
  Fonturile din ghidul de brand: Quicksand Bold la subtitluri, Nunito Sans la
  text. La titluri ghidul cere „Keep on Truckin", dar el n-are ș, ț și ă -
  „Pulsiști" ar ieși cu două litere din alt font. Corben Bold are același aer
  (gras, rotund, cu tălpi moi) și toate diacriticele.

  `latin-ext` aduce ș, ț, ă.
*/
const corben = Corben({
  variable: "--font-corben",
  weight: "700",
  subsets: ["latin", "latin-ext"],
});

const quicksand = Quicksand({
  variable: "--font-quicksand",
  subsets: ["latin", "latin-ext"],
});

const nunito = Nunito_Sans({
  variable: "--font-nunito",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Puls · Grupe mici",
  description: "Prezența la grupele mici din lucrarea cu tineri Puls.",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Grupe mici",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  // Ca fundalul să intre și sub bara de jos, pe telefoanele cu ecran „lung".
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ro"
      className={`${corben.variable} ${quicksand.variable} ${nunito.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <div aria-hidden className="fasie-sus" />
        {children}
      </body>
    </html>
  );
}
