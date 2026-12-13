'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Loading from '@/components/ui/Loading/Loading';
import { ROUTES } from '@/constants/routes';
import { useSocialLogin } from '@/hooks/useSocialLogin';

export default function OauthKakaoCallbackPage() {
  return (
    <Suspense fallback={<Loading />}>
      <OauthKakaoCallback />
    </Suspense>
  );
}

function OauthKakaoCallback() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const authCode = searchParams.get('code');
  const { completeKakaoWebLogin, cancelMbtiLogin } = useSocialLogin();

  const loginHandler = async (code: string) => {
    try {
      await completeKakaoWebLogin(code);
    } catch (e) {
      console.error(e);
      if (!cancelMbtiLogin()) router.replace(ROUTES.ERROR);
    }
  };

  useEffect(() => {
    if (authCode) {
      loginHandler(authCode);
      return;
    }

    if (!cancelMbtiLogin()) router.replace(ROUTES.ERROR);
  }, [authCode]);

  return <Loading />;
}
