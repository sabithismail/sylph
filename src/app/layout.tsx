import type { Metadata, Viewport } from "next";
import "@fontsource/dancing-script/600.css";
import "@fontsource/dancing-script/700.css";
import "@fontsource/caveat/500.css";
import "@fontsource/caveat/600.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./globals.css";
import CatGuide from "@/components/CatGuide";
import PwaRegister from "@/components/PwaRegister";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://sylphgarden.vercel.app"),
  appleWebApp: { capable: true, title: "Sylph", statusBarStyle: "black-translucent" },
  title: "Sylph",
  description:
    "A garden spirit that turns your story into poems, stories and quotes.",
};

export const viewport: Viewport = {
  themeColor: "#0f1f17",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Apply saved comfort settings before first paint so nothing flashes. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var c=JSON.parse(localStorage.getItem('sylph-comfort')||'{}'),d=document.documentElement;if(c.text==='large'||c.text==='xl')d.setAttribute('data-text',c.text);if(c.font==='readable')d.setAttribute('data-font','readable');if(c.calm)d.setAttribute('data-calm','1');if(c.quiet)d.setAttribute('data-quiet','1')}catch(e){}",
          }}
        />
      </head>
      <body>
        {children}
        <CatGuide />
        <PwaRegister />
      </body>
    </html>
  );
}
