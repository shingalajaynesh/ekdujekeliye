'use client';

import React from 'react';
import { MediaSaveDialog } from '../../../components/MediaSaveDialog';

interface SaveToGalleryModalProps {
  show: boolean;
  onClose: () => void;
  isIos: boolean;
  passImageDataUrl: string | null;
  inquiryId: string;
  onTriggerDownload: (url: string) => void;
}

export function SaveToGalleryModal({
  show,
  onClose,
  isIos,
  passImageDataUrl,
  inquiryId,
  onTriggerDownload
}: SaveToGalleryModalProps) {
  const fileName = `EDKL_Pass_${inquiryId}.png`;

  return (
    <MediaSaveDialog
      show={show}
      onClose={onClose}
      imageDataUrl={passImageDataUrl}
      fileName={fileName}
      shareTitle="Ek Duje Ke Liye Gate Pass"
      shareText={`Official Gate Pass (${inquiryId})`}
      isIos={isIos}
      variant="pass"
      onTriggerDownload={() => {
        if (passImageDataUrl) onTriggerDownload(passImageDataUrl);
      }}
    />
  );
}
