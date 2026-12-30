'use client';

import React, { ReactNode, useEffect, useLayoutEffect, useState } from 'react';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { observeHistoryTraversal } from '@/utils/historyTraversal';
import { trackInternalHistory } from '@/utils/headerBack';
import { useAuthInitializer } from '@/hooks/useAuthInitializer';
import Modal from '@/components/ui/Modal/Modal';
import { AuthProvider } from '@/lib/auth/AuthProvider';
import { ThemeProvider } from '@/lib/theme/ThemeProvider';
import { NotificationPollingBridge } from '@/components/domain/notification/NotificationPollingBridge';
import { FocusScrollProvider } from './FocusScrollProvider';

interface Props {
  children: ReactNode;
}

function AuthInitializer() {
  useAuthInitializer();
  return null;
}

export const Providers = ({ children }: Props) => {
  useLayoutEffect(observeHistoryTraversal, []);
  useEffect(trackInternalHistory, []);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
          },
        },
      }),
  );

  return (
    <ThemeProvider>
      <AuthProvider>
        <QueryClientProvider client={queryClient}>
          <FocusScrollProvider>
            <AuthInitializer />
            <NotificationPollingBridge />
            {children}
            <Modal />
            {process.env.NODE_ENV === 'development' && <ReactQueryDevtools />}
          </FocusScrollProvider>
        </QueryClientProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};
