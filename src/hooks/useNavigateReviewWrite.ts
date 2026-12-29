'use client';

import { useRouter } from 'next/navigation';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import useModalStore from '@/store/modalStore';
import { enterReview } from '@/lib/motion/reviewEntry';

export const useNavigateReviewWrite = () => {
  const router = useRouter();
  const { isLoggedIn } = useAuthSession();
  const { handleLoginModal } = useModalStore();

  const handleReviewWrite = (alcoholId: string | number) => {
    if (!isLoggedIn || !alcoholId) {
      handleLoginModal();
      return;
    }
    enterReview((href) => router.push(href), alcoholId);
  };

  return {
    handleReviewWrite,
    isLoggedIn,
  };
};
