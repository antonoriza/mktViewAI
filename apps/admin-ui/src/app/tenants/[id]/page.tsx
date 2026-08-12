import { TenantDetailClient } from './TenantDetailClient';

export function generateStaticParams() {
  return [
    { id: 'demo-user-alpha' },
    { id: 'acme-corp-support-bot' },
    { id: 'research-assistant' },
  ];
}

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TenantDetailClient id={id} />;
}
