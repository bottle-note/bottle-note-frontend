import { Metadata } from 'next';
import { buildAlcoholReviewsMetadata } from '@/shared/seo/alcoholMetadata';
import { getAlcoholSeoData } from '@/shared/seo/seoData';

interface Props {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return buildAlcoholReviewsMetadata(id, await getAlcoholSeoData(id));
}

export default function Layout({ children }: Props) {
  return children;
}
