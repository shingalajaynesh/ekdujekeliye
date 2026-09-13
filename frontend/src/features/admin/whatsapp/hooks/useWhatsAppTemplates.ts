import React, { useState, useEffect, useCallback } from 'react';
import { whatsappApi } from '../../../../services/admin/whatsappApi';
import { registrationsApi } from '../../../../services/admin/registrationsApi';
import { MetaTemplate, Submission } from '../types';

export const useWhatsAppTemplates = (isActive: boolean) => {
  const [metaTemplates, setMetaTemplates] = useState<MetaTemplate[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string>('');
  const [customPhone, setCustomPhone] = useState('919876543210');
  const [customName, setCustomName] = useState('Sample Couple');
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('edkl_payment_confirmed_pass_v1');
  const [sendingTest, setSendingTest] = useState(false);
  const [dispatchResult, setDispatchResult] = useState<{ success?: boolean; message?: string } | null>(null);

  // Initial load of Meta Templates
  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const tpls = await whatsappApi.getMetaTemplates();
        if (tpls?.metaTemplates) {
          setMetaTemplates(tpls.metaTemplates);
        }
      } catch (err) {
        console.error('Failed to load Meta templates:', err);
      }
    };
    fetchTemplates();
  }, []);

  // Lazy load registrations/submissions when Templates tab is active
  useEffect(() => {
    if (isActive && submissions.length === 0) {
      registrationsApi
        .getSubmissions({ limit: 50 })
        .then((subs) => {
          if (subs?.submissions) {
            setSubmissions(subs.submissions);
            if (subs.submissions.length > 0 && !selectedSubmissionId) {
              const first = subs.submissions[0];
              setSelectedSubmissionId(first._id || first.inquiryId || '');
              if (first.phoneNumber) setCustomPhone(first.phoneNumber);
              if (first.husbandName && first.wifeName) setCustomName(`${first.husbandName} & ${first.wifeName}`);
            }
          }
        })
        .catch((err) => console.warn('Failed to lazy load test submissions:', err));
    }
  }, [isActive, submissions.length, selectedSubmissionId]);

  const handleSelectSubmission = (submissionId: string) => {
    setSelectedSubmissionId(submissionId);
    const sub = submissions.find((s) => (s._id || s.inquiryId) === submissionId);
    if (sub) {
      setCustomPhone(sub.phoneNumber || '');
      if (sub.husbandName && sub.wifeName) {
        setCustomName(`${sub.husbandName} & ${sub.wifeName}`);
      }
    }
  };

  const handleSendTestMessage = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSendingTest(true);
      setDispatchResult(null);
      try {
        const res = await whatsappApi.sendTestMessage(
          customPhone,
          selectedTemplateKey,
          selectedSubmissionId || undefined,
          { customerName: customName }
        );
        setDispatchResult(res);
      } catch (err: any) {
        setDispatchResult({ success: false, message: err.message || 'Failed to dispatch test message.' });
      } finally {
        setSendingTest(false);
      }
    },
    [customPhone, selectedTemplateKey, selectedSubmissionId, customName]
  );

  const activeTemplateObj = metaTemplates.find((t) => t.key === selectedTemplateKey);

  return {
    metaTemplates,
    submissions,
    selectedSubmissionId,
    setSelectedSubmissionId,
    handleSelectSubmission,
    customPhone,
    setCustomPhone,
    customName,
    setCustomName,
    selectedTemplateKey,
    setSelectedTemplateKey,
    sendingTest,
    dispatchResult,
    handleSendTestMessage,
    activeTemplateObj
  };
};
