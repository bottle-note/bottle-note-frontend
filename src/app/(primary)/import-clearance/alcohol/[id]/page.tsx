import { getImportClearanceAlcoholSeoData } from '@/shared/seo/seoData';
import ImportClearanceDetailClient from './_components/ImportClearanceDetailClient';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ImportClearanceDetailPage({ params }: Props) {
  const { id } = await params;
  const result = await getImportClearanceAlcoholSeoData(id);

  return (
    <ImportClearanceDetailClient
      key={id}
      id={id}
      initialData={result.status === 'ok' ? result.data : undefined}
    />
  );
}
