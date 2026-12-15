import React from 'react';
import { BentoCard } from '@/shared/motion';
import { StudentProfile } from '../types';

interface ProfileBioSectionProps {
  profile: StudentProfile;
}

export const ProfileBioSection: React.FC<ProfileBioSectionProps> = ({ profile: p }) => {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <BentoCard spotlight className="space-y-3 p-6">
        <h2 className="font-heading text-body-md font-bold text-ink">About Me</h2>
        <p className="whitespace-pre-wrap text-body-sm leading-relaxed text-ink-secondary">
          {p.bio || 'No personal bio added yet. Click Edit Profile to introduce yourself.'}
        </p>
      </BentoCard>

      <BentoCard spotlight className="space-y-3 p-6">
        <h2 className="font-heading text-body-md font-bold text-ink">Special Qualities & Distinctions</h2>
        <p className="whitespace-pre-wrap text-body-sm leading-relaxed text-ink-secondary">
          {p.specialQualities || 'No special qualities listed yet.'}
        </p>
      </BentoCard>
    </div>
  );
};
