import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Receta médica",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function RecetaLayout({ children }: LayoutProps<"/r/[token]">) {
  return children;
}
