import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'mktViewAI — Console de Administración',
  description: 'Console de administración y gestión de clientes mktViewAI.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}