import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'mktViewAI — Panel del Cliente',
  description: 'Panel del cliente para monitoreo y chat con tu asistente de IA.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}