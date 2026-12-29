'use client';

import React from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { backOrHome } from '@/utils/headerBack';
import { SubHeader } from '@/components/ui/Navigation/SubHeader';
import NavLayout from '@/components/ui/Layout/NavLayout';

export default function NotFound() {
  const router = useRouter();
  return (
    <NavLayout>
      <SubHeader>
        <SubHeader.Left onClick={() => backOrHome(router)}>
          <Image
            src="/icon/arrow-left-subcoral.svg"
            alt="arrowIcon"
            width={23}
            height={23}
          />
        </SubHeader.Left>
        <SubHeader.Center>ERROR</SubHeader.Center>
      </SubHeader>
      <div className="h-screen flex flex-col justify-center items-center gap-20">
        <Image
          src="/icon/logo-subcoral.svg"
          alt="bottle_logo"
          width={73}
          height={125}
          style={{ width: 73, height: 125 }}
          priority
        />
        <div className="text-center space-y-8">
          <p className="text-mainGray text-20">어이쿠!</p>
          <p className="text-mainGray text-15">
            에러가 발생했어요.
            <br />
            다시 시도해주세요.
          </p>
        </div>
      </div>
    </NavLayout>
  );
}
