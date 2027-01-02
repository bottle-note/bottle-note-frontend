import { getCurationSeoData } from '@/shared/seo/seoData';
import CurationDetailClient from './_components/CurationDetailClient';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CurationDetailPage({ params }: Props) {
  const { id } = await params;
  const result = await getCurationSeoData(id);

  return (
    <CurationDetailClient
      curationId={id}
      initialData={result.status === 'ok' ? result.data : undefined}
    />
  );
}
