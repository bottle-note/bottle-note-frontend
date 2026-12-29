'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { navigateWithMotion } from '@/lib/motion/routeMotion';

export default function CurationDetailLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className="block"
      onClick={(event) => {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.altKey ||
          event.shiftKey ||
          event.ctrlKey
        )
          return;
        event.preventDefault();
        navigateWithMotion('push', href, () => router.push(href));
      }}
    >
      {children}
    </Link>
  );
}
