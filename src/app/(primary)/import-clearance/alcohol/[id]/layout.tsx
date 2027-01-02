import type { Metadata } from 'next';
import { getImportClearanceAlcoholSeoData } from '@/shared/seo/seoData';
import { buildImportClearanceAlcoholMetadata } from './_lib/metadata';

interface Props {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return buildImportClearanceAlcoholMetadata(
    id,
    await getImportClearanceAlcoholSeoData(id),
  );
}

export default function ImportClearanceAlcoholLayout({ children }: Props) {
  return <>{children}</>;
}
