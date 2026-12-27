'use client';

import ListItemLayout from '@/components/feature/List/ListItemLayout';
import SkeletonBase from '@/components/ui/Loading/Skeletons/SkeletonBase';
import ScanLayout from './ScanLayout';

export default function ScanResultSkeleton({
  onClose,
}: {
  onClose: () => void;
}) {
  return (
    <ScanLayout title="검색 결과" onClose={onClose}>
      <div role="status" aria-label="검색 결과 불러오는 중">
        <SkeletonBase width={168} height={26} className="mb-16" />
        {[0, 1, 2].map((row) => (
          <ListItemLayout key={row} className="gap-12 py-8">
            <SkeletonBase width={89} height={89} borderRadius="8px" />
            <div className="flex flex-1 flex-col gap-4">
              <SkeletonBase width="75%" height={18} />
              <SkeletonBase width="55%" height={14} />
            </div>
            <SkeletonBase width={20} height={20} circle />
          </ListItemLayout>
        ))}
      </div>
    </ScanLayout>
  );
}
