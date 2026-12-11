import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import type { Metadata } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { IBM_Plex_Sans } from "next/font/google";
import { Tema } from "./tema";

const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SysDoctor",
  description: "Control de pacientes",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The color-scheme script sets a class on <html> before hydration, hence suppressHydrationWarning.
    <html lang="es" className={plex.variable} suppressHydrationWarning>
      <body>
        <InitColorSchemeScript attribute="class" />
        <AppRouterCacheProvider>
          <NuqsAdapter>
            <Tema>{children}</Tema>
          </NuqsAdapter>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
