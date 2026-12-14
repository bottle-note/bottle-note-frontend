'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import ImportClearanceList from './_components/ImportClearanceList';
import ImporterList from './_components/ImporterList';

export default function ImportClearancePage() {
  return (
    <Suspense>
      <ImportClearanceContent />
    </Suspense>
  );
}

function ImportClearanceContent() {
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab');

  return tab === 'importer' ? <ImporterList /> : <ImportClearanceList />;
}
