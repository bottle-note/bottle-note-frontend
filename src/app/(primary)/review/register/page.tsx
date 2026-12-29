'use client';

import React, {
  Suspense,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { backOrHome } from '@/utils/headerBack';
import { FormValues, ReviewTempData } from '@/types/Review';
import { reviewSchema } from '@/app/(primary)/review/_schemas/reviewFormSchema';
import Button from '@/components/ui/Button/Button';
import Loading from '@/components/ui/Loading/Loading';
import { useSingleApiCall } from '@/hooks/useSingleApiCall';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { useRequireLogin } from '@/hooks/auth/useRequireLogin';
import { useAlcoholDetails } from '@/app/(primary)/review/hook/useAlcoholDetails';
import { useErrorModal } from '@/hooks/useErrorModal';
import { useReviewAutoSave } from '@/app/(primary)/review/hook/useReviewAutoSave';
import { useReviewSubmission } from '@/app/(primary)/review/hook/useReviewSubmission';
import useModalStore from '@/store/modalStore';
import Toast from '@/components/ui/Interactive/Toast';
import { trackGA4Event } from '@/utils/analytics/ga4';
import { restoreSavedReviewContent } from '@/api/review/tastingProfile';
import ReviewForm from '../_components/form/ReviewForm';
import ReviewHeaderLayout from '../_components/ReviewHeaderLayout';
import AlcoholSearchBottomSheet from '../_components/AlcoholSearchBottomSheet';

function ReviewRegister() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { handleModalState } = useModalStore();
  const { isProcessing, executeApiCall } = useSingleApiCall();
  const isKeyboardVisible = useKeyboardVisible();
  useRequireLogin();

  const initialAlcoholId = searchParams.get('alcoholId') || '';
  const initialSearchKeyword = searchParams.get('searchKeyword') || '';
  const [selectedAlcoholId, setSelectedAlcoholId] =
    useState<string>(initialAlcoholId);
  const [isSearchOpen, setIsSearchOpen] = useState(
    searchParams.get('searchOpen') === 'true',
  );
  const hasTrackedReviewStartRef = useRef(false);

  const {
    alcoholData,
    userRating,
    isLoading: isAlcoholLoading,
  } = useAlcoholDetails(selectedAlcoholId);

  const defaultFormData: ReviewTempData['content'] = {
    review: '',
    status: 'PUBLIC',
    price: null,
    price_type: null,
    flavor_tags: [],
    rating: userRating ?? null,
    images: [],
    imageUrlList: null,
    locationName: null,
    zipCode: null,
    address: null,
    detailAddress: null,
    category: null,
    mapUrl: null,
    latitude: null,
    longitude: null,
    tastingProfile: null,
  };

  const formMethods = useForm<FormValues>({
    mode: 'onChange',
    resolver: yupResolver(reviewSchema as yup.ObjectSchema<FormValues>),
    defaultValues: defaultFormData,
  });

  const {
    handleSubmit,
    reset,
    watch,
    formState: { isDirty, errors },
  } = formMethods;

  const formValues = watch();

  useEffect(() => {
    if (!isDirty || !selectedAlcoholId || hasTrackedReviewStartRef.current) {
      return;
    }

    hasTrackedReviewStartRef.current = true;
    trackGA4Event('write_review_start', {
      alcohol_id: selectedAlcoholId,
    });
  }, [isDirty, selectedAlcoholId]);

  const getCurrentData = useCallback((): ReviewTempData | null => {
    const currentFormData: ReviewTempData['content'] = {
      ...formValues,
      images: [],
      imageUrlList: null,
    };

    const isDefault =
      JSON.stringify(defaultFormData) === JSON.stringify(currentFormData);

    if (isDefault) {
      return null;
    }

    return {
      content: currentFormData,
      timestamp: Date.now(),
    };
  }, [formValues]);

  const handleLoad = useCallback(
    (savedData: ReviewTempData) => {
      reset(restoreSavedReviewContent(savedData.content));
    },
    [reset],
  );

  const { removeSavedReview, isToastVisible, toastMessage } = useReviewAutoSave(
    {
      alcoholId: selectedAlcoholId,
      onLoad: handleLoad,
      getCurrentData,
      shouldSave: (data) => data !== null,
    },
  );

  const { submitReview } = useReviewSubmission({
    alcoholId: selectedAlcoholId,
    initialRating: userRating,
    removeSavedReview,
  });

  const onSave = async (data: FormValues) => {
    await executeApiCall(() => submitReview(data));
  };

  useEffect(() => {
    if (!isAlcoholLoading && userRating) {
      reset((prev) => ({
        ...prev,
        rating: userRating,
      }));
    }
  }, [userRating, isAlcoholLoading]);

  const { showErrorModal } = useErrorModal<FormValues>(errors);

  useEffect(() => {
    showErrorModal(['review', 'price_type']);
  }, [errors]);

  const handleSelectAlcohol = (alcoholId: string) => {
    setSelectedAlcoholId(alcoholId);
    setIsSearchOpen(false);
    router.replace(`/review/register?alcoholId=${alcoholId}`);
  };

  const handleCloseSearch = () => {
    setIsSearchOpen(false);

    if (!searchParams.has('searchOpen') && !searchParams.has('searchKeyword')) {
      return;
    }

    const params = new URLSearchParams();
    if (selectedAlcoholId) params.set('alcoholId', selectedAlcoholId);
    const query = params.toString();
    router.replace(`/review/register${query ? `?${query}` : ''}`);
  };

  const handleRequestAlcohol = (keyword: string) => {
    const returnParams = new URLSearchParams({
      searchOpen: 'true',
      searchKeyword: keyword,
    });
    if (selectedAlcoholId) {
      returnParams.set('alcoholId', selectedAlcoholId);
    }

    const inquireParams = new URLSearchParams({
      type: 'service',
      inquireType: 'WHISKEY',
      keyword,
      returnUrl: `/review/register?${returnParams.toString()}`,
    });
    router.push(`/inquire/register?${inquireParams.toString()}`);
  };

  const handleBack = () => {
    if (!selectedAlcoholId) {
      backOrHome(router);
      return;
    }

    if (isDirty) {
      handleModalState({
        isShowModal: true,
        mainText: '작성 중인 내용이 있습니다.\n정말 뒤로 가시겠습니까?',
        type: 'CONFIRM',
        handleConfirm: () => {
          handleModalState({ isShowModal: false });
          backOrHome(router);
        },
        handleCancel: () => handleModalState({ isShowModal: false }),
      });
    } else {
      backOrHome(router);
    }
  };

  const isEmptyState = !selectedAlcoholId;

  const handleSubmitClick = () => {
    if (!selectedAlcoholId) {
      handleModalState({
        isShowModal: true,
        type: 'ALERT',
        mainText: '위스키를 먼저 선택해주세요.',
      });
      return;
    }
    handleSubmit(onSave)();
  };

  return (
    <FormProvider {...formMethods}>
      <ReviewHeaderLayout
        alcoholData={alcoholData}
        onBack={handleBack}
        headerTitle="리뷰 작성"
        isEmptyState={isEmptyState}
        onSelectAlcohol={() => setIsSearchOpen(true)}
      />

      <ReviewForm alcoholTastingTags={alcoholData?.alcoholsTastingTags} />
      <article
        className={`sticky px-20 z-10 flex justify-center transition-opacity duration-200 ${
          isKeyboardVisible ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
        style={{ bottom: 'var(--floating-bottom-offset)' }}
      >
        <Button
          onClick={handleSubmitClick}
          btnName="리뷰 등록"
          disabled={isProcessing}
        />
      </article>

      <AlcoholSearchBottomSheet
        isOpen={isSearchOpen}
        onClose={handleCloseSearch}
        onSelectAlcohol={handleSelectAlcohol}
        onRequestAlcohol={handleRequestAlcohol}
        initialKeyword={initialSearchKeyword}
      />

      {isToastVisible && <Toast message={toastMessage} />}
      {isProcessing && <Loading />}
    </FormProvider>
  );
}

export default function ReviewRegisterPage() {
  return (
    <Suspense>
      <ReviewRegister />
    </Suspense>
  );
}
