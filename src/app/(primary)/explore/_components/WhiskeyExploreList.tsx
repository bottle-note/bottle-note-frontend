import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { ExploreApi } from '@/api/explore/explore.api';
import type { ExploreAlcohol } from '@/api/explore/types';
import { usePaginatedQuery } from '@/queries/usePaginatedQuery';
import List from '@/components/feature/List/List';
import {
  GuestListGate,
  useGuestPagedSession,
} from '@/components/feature/auth/GuestListGate';
import PrimaryLinkButton from '@/components/ui/Button/PrimaryLinkButton';
import useModalStore from '@/store/modalStore';
import { ROUTES } from '@/constants/routes';
import { toDistilleryLabel } from '@/components/domain/alcohol/distillery';
import WhiskeyListItem from './WhiskeyListItem';
import { ExploreSearchBar } from './ExploreSearchBar';
import { useExploreFilters } from '../_hooks/useExploreFilters';
import { useExploreSearch } from '../_hooks/useExploreSearch';
import { useExploreSort } from '../_hooks/useExploreSort';
import { useScrollToTopOnSearchChange } from '../_hooks/useScrollToTopOnSearchChange';
import { WHISKEY_EXPLORE_TAB_ID } from '../_constants/exploreTabs';

interface WhiskeyExplorerListProps {
  isSearchActive: boolean;
  onSearchActiveChange: (active: boolean) => void;
}

const ESTIMATED_WHISKEY_ITEM_HEIGHT = 177;
const WHISKEY_LIST_OVERSCAN = 5;

// 증류소 목록은 응답의 증류소 이름으로 안내하고, 아직 결과가 없으면 이름 없이 말한다
const describeWhiskeyList = (
  distilleryId: number | undefined,
  distilleryName: string | undefined,
) => {
  if (!distilleryId) return '이름이나 플레이버 태그를 입력해 검색해보세요.';
  return `${distilleryName ? toDistilleryLabel(distilleryName) : '같은 증류소'}의 위스키를 확인해보세요!`;
};

export const WhiskeyExplorerList = ({
  isSearchActive,
  onSearchActiveChange,
}: WhiskeyExplorerListProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const shouldFocusSearch = searchParams.get('focus') === 'search';
  const { isLoggedIn, user, isGuest, pageSize } = useGuestPagedSession(10);
  const { handleModalState, handleCloseModal, handleLoginState } =
    useModalStore();
  const { inputKeyword, debouncedKeyword, isTyping, setInputKeyword } =
    useExploreSearch({ tabId: WHISKEY_EXPLORE_TAB_ID });
  const { sortPresets, selectedSort, selectSort } = useExploreSort({
    tabId: WHISKEY_EXPLORE_TAB_ID,
  });
  const { regionIds, distilleryId, category, ratingPreset } =
    useExploreFilters();
  const searchConditionKey = JSON.stringify([
    category,
    regionIds,
    distilleryId,
    ratingPreset?.id,
    debouncedKeyword,
    selectedSort.id,
  ]);
  useScrollToTopOnSearchChange(searchConditionKey);

  const {
    data: alcoholList,
    isLoading: isFirstLoading,
    isFetching,
    isFetchingNextPage,
    isPlaceholderData,
    hasNextPage,
    targetRef,
    error,
  } = usePaginatedQuery<{
    items: ExploreAlcohol[];
  }>({
    queryKey: [
      'explore.alcohols',
      category || 'all',
      regionIds.join(',') || 'all',
      distilleryId ?? 'all',
      ratingPreset?.id ?? 'all',
      debouncedKeyword,
      selectedSort.sortType,
      selectedSort.sortOrder,
      user?.userId ?? null,
      pageSize,
    ],
    queryFn: ({ pageParam, signal }) => {
      return ExploreApi.getAlcohols({
        keyword: debouncedKeyword || undefined,
        regionIds: regionIds.length > 0 ? regionIds : undefined,
        distilleryIds: distilleryId ? [distilleryId] : undefined,
        category: category || undefined,
        sortType: selectedSort.sortType,
        sortOrder: selectedSort.sortOrder,
        ratingFrom: ratingPreset?.ratingFrom,
        ratingTo: ratingPreset?.ratingTo,
        cursor: pageParam,
        size: pageSize,
        signal,
      });
    },
    staleTime: 1000 * 60 * 5,
  });

  const isSearching = isFetching && !isFetchingNextPage;
  const isEmpty =
    !error &&
    !isTyping &&
    !isSearching &&
    !isPlaceholderData &&
    (!alcoholList || alcoholList[0]?.data.items.length === 0);

  const alcohols = useMemo(
    () => alcoholList?.flatMap((listData) => listData.data.items.flat()) ?? [],
    [alcoholList],
  );
  const alcoholCount = alcohols.length;
  const shouldGateGuestList = isGuest && alcoholCount > 0;
  const hasReachedEnd =
    !isFirstLoading &&
    !isFetching &&
    !isPlaceholderData &&
    !error &&
    alcoholList !== undefined &&
    hasNextPage === false;
  const showInquireButton =
    isEmpty || (!shouldGateGuestList && hasReachedEnd && alcoholCount > 0);
  const listRef = useRef<HTMLDivElement>(null);
  const [listOffset, setListOffset] = useState(0);
  const getItemKey = useCallback(
    (index: number) => alcohols[index]?.alcoholId ?? index,
    [alcohols],
  );
  const virtualizer = useWindowVirtualizer<HTMLDivElement>({
    count: alcoholCount,
    estimateSize: () => ESTIMATED_WHISKEY_ITEM_HEIGHT,
    getItemKey,
    overscan: WHISKEY_LIST_OVERSCAN,
    scrollMargin: listOffset,
    useFlushSync: false,
  });

  useLayoutEffect(() => {
    const updateListOffset = () => {
      if (!listRef.current) return;

      const nextOffset =
        listRef.current.getBoundingClientRect().top + window.scrollY;
      setListOffset((currentOffset) =>
        Math.abs(currentOffset - nextOffset) < 1 ? currentOffset : nextOffset,
      );
    };

    updateListOffset();
    window.addEventListener('resize', updateListOffset);

    return () => {
      window.removeEventListener('resize', updateListOffset);
    };
  }, []);

  // 검색 바로가기로 들어와 포커스한 뒤에는 표시를 지워, 상세에서 뒤로 돌아왔을 때 다시 포커스하지 않는다
  const handleSearchActiveChange = (active: boolean) => {
    onSearchActiveChange(active);
    if (!active || !shouldFocusSearch) return;

    const params = new URLSearchParams(searchParams.toString());
    params.delete('focus');
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleClickInquire = () => {
    handleModalState({
      isShowModal: true,
      type: 'CONFIRM',
      mainText: '위스키 추가 요청을 하겠습니까?',
      subText: '문의글을 작성하여 위스키를 요청할까요?',
      handleConfirm: () => {
        if (!isLoggedIn) {
          handleCloseModal();
          handleLoginState(true, ROUTES.INQUIRE.REGISTER);
          return;
        }
        handleCloseModal();
        router.push(ROUTES.INQUIRE.REGISTER);
      },
    });
  };

  return (
    <section>
      <ExploreSearchBar
        mode="realtime"
        initialValue={inputKeyword}
        onValueChange={setInputKeyword}
        isSearchActive={isSearchActive}
        onSearchActiveChange={handleSearchActiveChange}
        autoFocus={shouldFocusSearch}
        description={describeWhiskeyList(
          distilleryId,
          alcohols[0]?.korDistillery,
        )}
        filterTarget="whiskey"
        sortPresets={sortPresets}
        selectedSortId={selectedSort.id}
        onSelectSort={selectSort}
      />
      <div className="border-b border-stroke-neutral-subtle" />

      <List
        emptyViewText="조건에 맞는 위스키가 없어요."
        isListFirstLoading={isFirstLoading}
        isError={!!error}
        isScrollLoading={isFetchingNextPage}
        isEmpty={isEmpty}
      >
        <List.Section>
          <div ref={listRef}>
            <div
              role="list"
              aria-label="위스키 목록"
              className="relative w-full"
              style={{ height: virtualizer.getTotalSize() }}
            >
              {virtualizer.getVirtualItems().map((virtualItem) => {
                const alcohol = alcohols[virtualItem.index];

                return (
                  <div
                    key={virtualItem.key}
                    ref={virtualizer.measureElement}
                    role="listitem"
                    aria-posinset={virtualItem.index + 1}
                    aria-setsize={alcoholCount}
                    data-index={virtualItem.index}
                    className={`absolute left-0 top-0 w-full ${
                      virtualItem.index === 0
                        ? ''
                        : 'border-t border-stroke-neutral-subtle'
                    }`}
                    style={{
                      transform: `translateY(${virtualItem.start - listOffset}px)`,
                    }}
                  >
                    <WhiskeyListItem
                      content={alcohol}
                      priority={virtualItem.index < 4}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </List.Section>
      </List>
      {isLoggedIn && <div ref={targetRef} />}
      {shouldGateGuestList && (
        <GuestListGate
          gatePage="explore_whiskey"
          key={searchConditionKey}
          title="더 많은 위스키가 궁금하신가요?"
          description="로그인하고 나에게 맞는 위스키를 더 찾아보세요."
        />
      )}
      {showInquireButton && (
        <div className="pt-28 pb-80">
          <PrimaryLinkButton
            data={{
              engName: 'NO RESULTS',
              korName: '혹시 찾는 술이 없으신가요?',
              linkSrc: ROUTES.INQUIRE.REGISTER,
              icon: true,
              handleBeforeRouteChange: (event) => {
                event.preventDefault();
                handleClickInquire();
              },
            }}
          />
        </div>
      )}
    </section>
  );
};
