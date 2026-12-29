'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { backOrHome } from '@/utils/headerBack';
import { SubHeader } from '@/components/ui/Navigation/SubHeader';
import NavLayout from '@/components/ui/Layout/NavLayout';
import SearchBarLink from '@/components/feature/Search/SearchBarLink';
import { usePaginatedQuery } from '@/queries/usePaginatedQuery';
import { HistoryApi } from '@/api/history/history.api';
import type {
  HistoryListQueryParams,
  HistoryListResponse,
} from '@/api/history/types';
import { useHistoryFilterStore } from '@/store/historyFilterStore';
import { UserApi } from '@/api/user/user.api';
import type { CurrentUserInfo } from '@/api/user/types';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import { useRequireLogin } from '@/hooks/auth/useRequireLogin';
import { RATING_NUM_VALUES, PICKS_STATUS } from '@/constants/history';
import TimelineFull from '@/components/domain/history/TimelineFull';
import HistoryFilterModal from './_components/filter/HistoryFilterModal';

export default function History() {
  return (
    <Suspense>
      <HistoryContent />
    </Suspense>
  );
}

function HistoryContent() {
  const queryClient = useQueryClient();
  const { isLoggedIn, user } = useAuthSession();
  useRequireLogin();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlKeyword = searchParams.get('keyword') || '';
  const [isOpen, setIsOpen] = useState(false);
  const [currentParams, setCurrentParams] = useState('');
  const [shouldReset, setShouldReset] = useState(false);
  const [currentUserInfo, setCurrentUserInfo] =
    useState<CurrentUserInfo | null>(null);

  const { getQueryParams, setKeyword, resetFilter } = useHistoryFilterStore();

  const {
    data: historyData,
    isLoading,
    error,
    isFetching,
    hasNextPage,
    targetRef,
  } = usePaginatedQuery<HistoryListResponse>({
    queryKey: ['history', user?.userId, currentUserInfo?.id, currentParams],
    queryFn: async ({ pageParam }) => {
      const queryParams: HistoryListQueryParams = {
        userId: String(currentUserInfo?.id),
        cursor: pageParam,
        size: 10,
      };

      const params = getQueryParams();
      const urlParams = new URLSearchParams();

      for (const [key, value] of params.entries()) {
        if (value === 'ALL') {
          switch (key) {
            case 'ratingPoint':
              RATING_NUM_VALUES.forEach((rating) =>
                urlParams.append(key, rating),
              );
              break;

            case 'picksStatus':
              Object.values(PICKS_STATUS).forEach((status) =>
                urlParams.append(key, status),
              );
              break;

            default:
              urlParams.append(key, value);
          }
        } else {
          urlParams.append(key, value);
        }
      }

      return HistoryApi.getHistoryList(queryParams, urlParams.toString());
    },
    enabled: isLoggedIn && !!currentUserInfo?.id,
  });

  const accumulatedHistories = historyData?.reduce(
    (acc, page) => ({
      ...page.data,
      userHistories: [
        ...(acc?.userHistories || []),
        ...page.data.userHistories,
      ],
    }),
    {} as HistoryListResponse,
  );

  const handleFilterChange = () => {
    const newParams = getQueryParams().toString();
    if (newParams !== currentParams) {
      setCurrentParams(newParams);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    handleFilterChange();
  };

  useEffect(() => {
    if (!isLoggedIn) {
      setCurrentUserInfo(null);
      return;
    }

    const fetchUserInfo = async () => {
      const response = await UserApi.getCurUserInfo();
      setCurrentUserInfo(response.data);
    };

    fetchUserInfo();
  }, [isLoggedIn, user?.userId]);

  useEffect(() => {
    setKeyword(urlKeyword);
    if (currentUserInfo?.id) {
      handleFilterChange();
    }
  }, [urlKeyword, currentUserInfo?.id]);

  const handleReset = () => {
    resetFilter();
    setShouldReset(true);
  };

  useEffect(() => {
    return () => {
      setIsOpen(false);
      setCurrentParams('');
      handleReset();

      queryClient.removeQueries({
        queryKey: ['history'],
      });
    };
  }, [resetFilter, queryClient]);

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
        <SubHeader.Center>나의 히스토리</SubHeader.Center>
        <SubHeader.Right>
          <SubHeader.Menu />
        </SubHeader.Right>
      </SubHeader>
      <main>
        <SearchBarLink
          className="px-20"
          placeholder="위스키 이름 검색"
          keyword={urlKeyword}
          returnUrl={urlKeyword ? `/history?keyword=${urlKeyword}` : '/history'}
          onClear={() => router.replace('/history')}
        />
        <TimelineFull
          data={accumulatedHistories}
          isLastPage={Boolean(historyData) && !hasNextPage}
          currentUserInfo={currentUserInfo}
          handleOpenFilterModal={() => setIsOpen(true)}
          shouldReset={shouldReset}
          onResetComplete={() => setShouldReset(false)}
          targetRef={targetRef}
          isLoading={isLoading}
          isFetching={isFetching}
          error={error}
        />
      </main>
      <HistoryFilterModal isOpen={isOpen} onClose={handleClose} />
    </NavLayout>
  );
}
