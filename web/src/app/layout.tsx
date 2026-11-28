import type { Metadata } from "next";
import { ToastProvider } from "@/components/ui/Toast";
import { SessionProvider } from "@/features/auth/useSession";
import "./globals.css";

export const metadata: Metadata = {
  title: "Catálogo de Productos UPC",
  description: "Administración del catálogo de productos con código UPC",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body className="min-h-screen font-sans">
        <ToastProvider>
          <SessionProvider>{children}</SessionProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
