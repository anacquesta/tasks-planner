import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Sprint Manager",
  description: "Planejamento e distribuição de tarefas por sprint."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}