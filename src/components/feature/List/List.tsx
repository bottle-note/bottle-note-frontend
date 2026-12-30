import { isValidElement } from 'react';
import { v4 as uuid } from 'uuid';
import { filterChildComponent } from '@/utils/filterChildComponent';
import EmptyView from '@/components/ui/Display/EmptyView';
import ListItemSkeleton from '@/components/ui/Loading/Skeletons/ListItemSkeleton';
import ListItem from './ListItem';
import ListItemRating from './ListItemRating';
import Total from './Total';
import SortOrderSwitch from './SortOrderSwitch';
import OptionSelect from './OptionSelect';
import Title from './Title';
import ListSection from './ListSection';
import ListItemLayout from './ListItemLayout';

interface ListMainProps {
  children: React.ReactNode;
  emptyViewText?: string;
  isListFirstLoading?: boolean;
  loadingView?: React.ReactNode;
  isScrollLoading?: boolean;
  isError?: boolean;
  isEmpty?: boolean;
}

const ListMain = ({
  children,
  emptyViewText,
  isListFirstLoading,
  loadingView,
  isError,
  isEmpty,
}: ListMainProps) => {
  const title = filterChildComponent(children, Title);
  const totalDisplay = filterChildComponent(children, Total).filter(
    (child) =>
      isValidElement<{ total?: number | null }>(child) &&
      child.props.total != null,
  );
  const sortOrderSwitch = filterChildComponent(children, SortOrderSwitch);
  const optionSelect = filterChildComponent(children, OptionSelect);
  const items = filterChildComponent(children, ListItem);
  const ratingItems = filterChildComponent(children, ListItemRating);
  const itemLayouts = filterChildComponent(children, ListItemLayout);
  const listSection: React.ReactNode[] = filterChildComponent(
    children,
    ListSection,
  );

  const isManageExist = Boolean(
    title.length ||
      totalDisplay.length ||
      sortOrderSwitch.length ||
      optionSelect.length,
  );

  return (
    <section>
      {isManageExist && (
        <article className="flex items-center justify-between border-b border-stroke-neutral-subtle pb-8 text-sm text-fg-neutral-muted">
          <div className="flex gap-4 w-full">
            {title}
            {totalDisplay}
          </div>
          <div className="flex gap-6 w-full justify-end">
            {sortOrderSwitch}
            {optionSelect}
          </div>
        </article>
      )}

      <>
        {isError && (
          <EmptyView
            text={'에러가 발생했습니다.\n잠시 후 다시 시도해주세요.'}
          />
        )}
      </>

      <>
        {isEmpty && !isError && !isListFirstLoading ? (
          <EmptyView text={emptyViewText} />
        ) : (
          <>
            {items}
            {ratingItems}
            {itemLayouts}
            {listSection}
          </>
        )}

        {isListFirstLoading &&
          (loadingView ?? (
            <section>
              {Array.from({ length: 5 }).map(() => (
                <ListItemSkeleton key={uuid()} />
              ))}
            </section>
          ))}
      </>
    </section>
  );
};

const List = Object.assign(ListMain, {
  Title,
  Total,
  SortOrderSwitch,
  OptionSelect,
  Item: ListItem,
  ItemLayout: ListItemLayout,
  Rating: ListItemRating,
  Section: ListSection,
});

export default List;
