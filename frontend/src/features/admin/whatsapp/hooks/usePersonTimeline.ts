import { useState, useCallback } from 'react';
import {
  whatsappApi,
  PersonTimelineResponse
} from '../../../../services/admin/whatsappApi';

export const usePersonTimeline = () => {
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null);
  const [timelineData, setTimelineData] = useState<PersonTimelineResponse | null>(null);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [resendingKey, setResendingKey] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  const openPersonDrawer = useCallback(async (inquiryId: string) => {
    setSelectedInquiryId(inquiryId);
    setResendStatus(null);
    try {
      setLoadingTimeline(true);
      const res = await whatsappApi.getTimeline(inquiryId);
      if (res && res.timeline) {
        setTimelineData(res);
      }
    } catch (err) {
      console.error('Error loading timeline:', err);
    } finally {
      setLoadingTimeline(false);
    }
  }, []);

  const closePersonDrawer = useCallback(() => {
    setSelectedInquiryId(null);
    setTimelineData(null);
    setResendStatus(null);
  }, []);

  const handleResend = useCallback(
    async (inquiryId: string, templateKey: string) => {
      if (!confirm(`Are you sure you want to resend '${templateKey}' to ${inquiryId}?`)) return;
      try {
        setResendingKey(templateKey);
        setResendStatus(null);
        const res = await whatsappApi.resendMessage(inquiryId, templateKey);
        if (res.success) {
          setResendStatus('Message successfully queued.');
          openPersonDrawer(inquiryId);
        } else {
          setResendStatus(`Failed: ${res.message}`);
        }
      } catch (err: any) {
        setResendStatus(`Error: ${err.message || 'Could not resend.'}`);
      } finally {
        setResendingKey(null);
      }
    },
    [openPersonDrawer]
  );

  return {
    selectedInquiryId,
    timelineData,
    loadingTimeline,
    resendingKey,
    resendStatus,
    openPersonDrawer,
    closePersonDrawer,
    handleResend
  };
};
