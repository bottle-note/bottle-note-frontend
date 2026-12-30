'use client';

import { useEffect } from 'react';
import PrimaryNavigation from '@/components/ui/Layout/PrimaryNavigation';
import RouteMotionObserver from '@/lib/motion/RouteMotionObserver';
import useModalStore from '@/store/modalStore';
import { useWebViewInit } from '@/hooks/useWebViewInit';
import LoginModal from '@/components/domain/auth/LoginModal';
import AppStorePrompt from '@/components/feature/AppStorePrompt/AppStorePrompt';

export default function Layout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { loginState, handleLoginState } = useModalStore();
  const { initWebView, isMobile } = useWebViewInit();

  useEffect(() => {
    initWebView();
  }, [isMobile]);

  return (
    <div className="bg-bg-layer-default text-fg-neutral flex flex-col w-full mx-auto min-h-safe-screen">
      <RouteMotionObserver />
      <PrimaryNavigation>{children}</PrimaryNavigation>
      <AppStorePrompt />
      {loginState.isShowLoginModal && (
        <LoginModal
          handleClose={() => handleLoginState(false)}
          returnTo={loginState.returnTo}
        />
      )}
    </div>
  );
}
