import { Metadata } from 'next';
import { buildCurationMetadata } from '@/shared/seo/curationMetadata';
import { getCurationSeoData } from '@/shared/seo/seoData';

interface Props {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return buildCurationMetadata(id, await getCurationSeoData(id));
}

export default function Layout({ children }: Props) {
  return <>{children}</>;
}
