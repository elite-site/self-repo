import React from 'react';
import { MorphFilterBar, type MorphFilterItem } from '@/shared/motion';
import { NotificationFilterType } from '../types';

interface NotificationFiltersProps {
  activeFilter: NotificationFilterType;
  unreadCount: number;
  onFilterChange: (filter: NotificationFilterType) => void;
}

export const NotificationFilters: React.FC<NotificationFiltersProps> = ({
  activeFilter,
  unreadCount,
  onFilterChange,
}) => {
  const items: MorphFilterItem<NotificationFilterType>[] = [
    { value: 'ALL', label: 'All Notifications' },
    { value: 'UNREAD', label: 'Unread', count: unreadCount },
    { value: 'ACADEMIC', label: 'Academic' },
    { value: 'VOTING', label: 'Voting' },
    { value: 'VIDEO', label: 'Video Reviews' },
  ];

  return (
    <MorphFilterBar
      items={items}
      value={activeFilter}
      onChange={onFilterChange}
      ariaLabel="Notification filters"
    />
  );
};
