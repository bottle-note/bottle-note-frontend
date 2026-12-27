import { memo, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Ellipsis, ThumbsUp, UserRound } from 'lucide-react';
import AlcoholDetailLink from '@/components/domain/alcohol/AlcoholDetailLink';
import { ROUTES } from '@/constants/routes';
import { LABEL_NAMES } from '@/constants/common';
import { ExploreReview } from '@/api/explore/types';
import UserInfoDisplay from '@/components/domain/user/UserInfoDisplay';
import Star from '@/components/ui/Display/Star';
import useModalStore from '@/store/modalStore';
import { formatDate } from '@/utils/formatDate';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import ReviewActionDropdown from '@/components/domain/review/ReviewActionDropdown';
import {
  ReviewImageCarousel,
  convertImageUrlsToProductImageArray,
} from '@/components/domain/review/ReviewImageCarousel';
import ReplyButton from '@/components/domain/review/ReplyButton';
import ReviewLikeButton from '@/components/domain/review/ReviewLikeButton';
import Label from '@/components/ui/Display/Label';
import { isLegacyTastingGraphImage } from '@/api/review/tastingProfile';
import ReviewContentPreview from './ReviewContentPreview';

interface Props {
  content: ExploreReview;
  priority?: boolean;
  onLikeChange?: (reviewId: number, isLiked: boolean) => void;
}

const ReviewListItem = ({ content, priority = false, onLikeChange }: Props) => {
  const { handleLoginModal } = useModalStore();
  const { isLoggedIn, user: userData } = useAuthSession();
  const [isLiked, setIsLiked] = useState(content.isLikedByMe);
  const [likeCount, setLikeCount] = useState(content.likeCount);
  const [isReportOptionShow, setIsReportOptionShow] = useState(false);
  const productImages = convertImageUrlsToProductImageArray(
    content.tastingProfile
      ? content.reviewImages.filter((url) => !isLegacyTastingGraphImage(url))
      : content.reviewImages,
    '리뷰 이미지',
  );
  const reviewTags = [...new Set(content.reviewTags)];
  const locationName = content.locationInfo?.locationName?.trim();

  useEffect(() => {
    setIsLiked(content.isLikedByMe);
    setLikeCount(content.likeCount);
  }, [content.isLikedByMe, content.likeCount]);

  return (
    <>
      <article className="flex w-full flex-col pt-30 text-fg-neutral">
        {/* 유저 정보 */}
        <div className="mb-5 flex flex-col">
          <div className="flex w-full min-w-0 items-center justify-between gap-8">
            <div className="min-w-0 flex-1 overflow-hidden">
              <UserInfoDisplay
                userId={content.userInfo.userId}
                nickName={content.userInfo.nickName}
                className="flex min-w-0 items-center space-x-7"
                userImageProps={{
                  imgSrc: content.userInfo.userProfileImage,
                  size: 30,
                }}
                userNickNameProps={{
                  size: 13,
                  color: 'mainGray',
                  className: 'min-w-0 truncate text-fg-neutral-muted',
                }}
              />
            </div>

            <div className="flex flex-shrink-0 items-center gap-8">
              <div className="flex gap-4">
                {content.isBestReview && (
                  <Label
                    name={LABEL_NAMES.BEST}
                    icon={
                      <ThumbsUp
                        aria-hidden
                        className="h-10 w-10 fill-current"
                      />
                    }
                    styleClass="rounded border-stroke-brand-primary-solid bg-bg-brand-primary-solid px-8 py-[1.6px] text-10 text-fg-brand-contrast"
                  />
                )}
                {content.isMyReview && (
                  <Label
                    name={LABEL_NAMES.MY_REVIEW}
                    icon={<UserRound aria-hidden className="h-10 w-10" />}
                    styleClass="rounded border-stroke-brand-primary-solid bg-transparent px-8 py-[1.6px] text-10 text-fg-brand-primary"
                  />
                )}
              </div>
              <Star
                rating={content.reviewRating ?? 0}
                size={21}
                textStyle="w-28 text-20 font-semibold text-fg-rating"
              />
            </div>
          </div>
          <div className="flex w-full min-w-0 items-center justify-between gap-12">
            <AlcoholDetailLink
              alcoholId={content.alcoholId}
              variant="inline"
              className="flex min-h-44 min-w-0 items-center"
            >
              <p className="min-w-0 truncate text-13 text-fg-neutral">
                {content.alcoholName}
              </p>
            </AlcoholDetailLink>

            {locationName && (
              <div className="flex max-w-[45%] flex-shrink-0 items-center gap-2">
                <Image
                  aria-hidden
                  src="/icon/placepoint-subcoral.svg"
                  width={15}
                  height={15}
                  alt=""
                  className="flex-shrink-0"
                />
                <p className="min-w-0 truncate text-13 text-fg-neutral-muted">
                  {locationName}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 리뷰 본문. 캐러셀은 넘김 버튼이 있어 링크 밖에 두고, 사진은 캐러셀 안에서 같은 상세로 연결한다. */}
        <div className="flex flex-col gap-14">
          <ReviewImageCarousel
            images={productImages}
            tastingProfile={content.tastingProfile}
            priority={priority}
            slideHref={ROUTES.REVIEW.DETAIL(content.reviewId)}
          />
          <Link
            href={ROUTES.REVIEW.DETAIL(content.reviewId)}
            className="flex flex-col gap-14"
          >
            <ReviewContentPreview content={content.reviewContent} />
            <div className="flex flex-wrap gap-6">
              {reviewTags.map((tag) => (
                <div key={tag} className="overflow-hidden flex-shrink-0">
                  <Label name={tag} styleClass="label-default text-13" />
                </div>
              ))}
            </div>
          </Link>
        </div>

        {/* 리뷰 좋아요, 댓글 */}
        <div className="flex items-center justify-between mt-14">
          <div className="flex items-center gap-16">
            <div className="flex items-center space-x-2">
              <ReviewLikeButton
                reviewId={content.reviewId}
                isLiked={isLiked}
                handleUpdateLiked={() => {
                  const nextIsLiked = !isLiked;
                  setIsLiked(nextIsLiked);
                  setLikeCount((prev) =>
                    Math.max(0, prev + (nextIsLiked ? 1 : -1)),
                  );
                }}
                onToggleRequest={(nextIsLiked) =>
                  onLikeChange?.(content.reviewId, nextIsLiked)
                }
                handleNotLogin={handleLoginModal}
                size={17}
              />
              <p className="text-13 text-fg-neutral-muted">{likeCount}</p>
            </div>
            <ReplyButton
              reviewId={content.reviewId}
              replyCount={content.replyCount}
              hasReplyByMe={content.hasReplyByMe}
              size={17}
              textSize="text-13"
            />
          </div>
          <div className="flex items-center space-x-4">
            <p className="text-13 text-fg-neutral-muted">
              {formatDate(content.createAt) as string}
            </p>
            <button
              className="cursor-pointer rounded-sm text-fg-neutral-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus-ring"
              aria-label="리뷰 메뉴"
              onClick={() => {
                if (isLoggedIn) setIsReportOptionShow(true);
                else handleLoginModal();
              }}
            >
              <Ellipsis aria-hidden className="h-17 w-17" />
            </button>
          </div>
        </div>
      </article>
      <ReviewActionDropdown
        isShow={isReportOptionShow}
        onClose={() => setIsReportOptionShow(false)}
        isOwnReview={userData?.userId === content.userInfo.userId}
        reviewId={String(content.reviewId)}
        userId={String(content.userInfo.userId)}
        userNickname={content.userInfo.nickName}
        alcoholId={content.alcoholId}
      />
    </>
  );
};

export default memo(ReviewListItem);
