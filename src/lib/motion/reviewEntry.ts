import { ROUTES } from '@/constants/routes';
import { navigateWithMotion } from './routeMotion';

export function enterReview(
  push: (url: string) => void,
  alcoholId?: string | number,
) {
  const href =
    alcoholId == null
      ? ROUTES.REVIEW.REGISTER_BASE
      : ROUTES.REVIEW.REGISTER(alcoholId);
  navigateWithMotion('review-enter', href, () => push(href));
}
