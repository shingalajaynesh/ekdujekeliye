'use client';

import React from 'react';
import { resolveDisplayImageUrl } from '../../../../utils/mediaPresets';

interface PhotoLightboxModalProps {
  selectedImage: string | null;
  onClose: () => void;
}

export const PhotoLightboxModal: React.FC<PhotoLightboxModalProps> = ({
  selectedImage,
  onClose
}) => {
  if (!selectedImage) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
    >
      <div className="max-w-2xl max-h-[90vh] bg-white rounded-2xl overflow-hidden p-2 shadow-2xl">
        <img
          src={resolveDisplayImageUrl(selectedImage, 'large')}
          alt="Enlarged view"
          className="max-h-[80vh] w-auto object-contain rounded-xl"
        />
      </div>
    </div>
  );
};
