'use client';

import { Suspense } from 'react';
import { ImportClearanceNavLayout } from './ImportClearanceNavLayout';

export function ImportClearanceLayoutWrapper({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense>
      <ImportClearanceNavLayout>{children}</ImportClearanceNavLayout>
    </Suspense>
  );
}
