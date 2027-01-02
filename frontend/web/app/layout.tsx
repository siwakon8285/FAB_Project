import type { Metadata } from "next";
import "./status.css";

export const metadata: Metadata = {
  title: "สถานะ API • FAB",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="th"><body>{children}</body></html>;
}
