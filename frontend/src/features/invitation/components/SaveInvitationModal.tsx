'use client';

import React from 'react';
import { MediaSaveDialog } from '../../../components/MediaSaveDialog';

interface SaveInvitationModalProps {
  show: boolean;
  onClose: () => void;
  isIos: boolean;
  modalCardImageUrl: string;
  inquiryId: string;
  onTriggerDownload: (url: string) => void;
}

export function SaveInvitationModal({
  show,
  onClose,
  isIos,
  modalCardImageUrl,
  inquiryId,
  onTriggerDownload
}: SaveInvitationModalProps) {
  const fileName = `EDKL_Invitation_${inquiryId}.jpg`;

  return (
    <MediaSaveDialog
      show={show}
      onClose={onClose}
      imageDataUrl={modalCardImageUrl || null}
      fileName={fileName}
      shareTitle="Ek Duje Ke Liye Invitation Card"
      shareText={`Official Souvenir Invitation (${inquiryId})`}
      isIos={isIos}
      variant="invitation"
      onTriggerDownload={() => {
        if (modalCardImageUrl) onTriggerDownload(modalCardImageUrl);
      }}
    />
  );
}
