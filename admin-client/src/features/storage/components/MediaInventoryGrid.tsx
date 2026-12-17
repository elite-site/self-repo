import React from 'react';
import { Layers, FileVideo, FileText, Award, Image as ImageIcon } from 'lucide-react';
import { StorageStatsResponse } from '../types';
import { BentoCard, CountUpNumber } from '@/shared/motion';

interface MediaInventoryGridProps {
  inventory: StorageStatsResponse['inventory'];
}

export const MediaInventoryGrid: React.FC<MediaInventoryGridProps> = ({ inventory }) => {
  const items = [
    {
      label: 'Intro Videos',
      value: inventory.submissionVideos,
      Icon: FileVideo,
      badgeClass: 'bg-status-bg-rejected text-status-rejected',
    },
    {
      label: 'Portfolio Videos',
      value: inventory.introVideos,
      Icon: FileVideo,
      badgeClass: 'bg-status-bg-review text-status-review',
    },
    {
      label: 'PDF Resumes',
      value: inventory.resumes,
      Icon: FileText,
      badgeClass: 'bg-status-bg-approved text-status-approved',
    },
    {
      label: 'Certificates',
      value: inventory.certificates,
      Icon: Award,
      badgeClass: 'bg-status-bg-approved text-status-approved',
    },
    {
      label: 'Award Evidence',
      value: inventory.achievementProofs,
      Icon: Award,
      badgeClass: 'bg-status-bg-pending text-status-pending',
    },
    {
      label: 'Profile Photos',
      value: inventory.profilePhotos,
      Icon: ImageIcon,
      badgeClass: 'bg-brand-soft text-ink-brand',
    },
  ];

  return (
    <div>
      <h2 className="font-ui text-headline-sm font-bold text-ink mb-3 flex items-center gap-2">
        <Layers className="w-4 h-4 text-ink-brand" />
        Indexed Cloud Media Inventory
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {items.map(({ label, value, Icon, badgeClass }) => (
          <BentoCard key={label} className="p-4">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-3 ${badgeClass}`}>
              <Icon className="w-4 h-4" />
            </div>
            <CountUpNumber value={value} className="text-2xl font-semibold text-ink block" />
            <div className="text-xs font-medium text-ink-muted mt-0.5">{label}</div>
          </BentoCard>
        ))}
      </div>
    </div>
  );
};
