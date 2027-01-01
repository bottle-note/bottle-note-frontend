import { isPublicReview } from '@/shared/seo/reviewMetadata';
import { getReviewSeoData } from '@/shared/seo/seoData';
import ReviewDetailClient from './_components/ReviewDetailClient';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ReviewDetailPage({ params }: Props) {
  const { id } = await params;
  const result = await getReviewSeoData(id);
  const publicReview =
    result.status === 'ok' && isPublicReview(result.data)
      ? result.data
      : undefined;

  return (
    <ReviewDetailClient key={id} reviewId={id} initialData={publicReview} />
  );
}
