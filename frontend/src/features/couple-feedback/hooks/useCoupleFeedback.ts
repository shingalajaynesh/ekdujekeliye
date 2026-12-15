'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../config';
import { FeedbackData, RecommendLevel } from '../types';
import { trackFeedbackComplete } from '@/utils/analytics';

export function useCoupleFeedback() {
  const params = useParams();
  const rawToken = (params?.token as string) || '';
  const token = decodeURIComponent(rawToken).trim();

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<FeedbackData | null>(null);

  // Form State: starts empty so every answer is the couple's own choice (0 / '' = not answered yet)
  const [overallRating, setOverallRating] = useState<number>(0);
  const [connectionRating, setConnectionRating] = useState<string>('');
  const [selectedTakeaways, setSelectedTakeaways] = useState<string[]>([]);
  const [venueRating, setVenueRating] = useState<number>(0);
  const [wouldRecommend, setWouldRecommend] = useState<boolean>(true);
  const [recommendLevel, setRecommendLevel] = useState<RecommendLevel | ''>('');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [isTestimonialAllowed, setIsTestimonialAllowed] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);

  useEffect(() => {
    if (!token) return;

    async function loadForm() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`${API_BASE_URL}/api/feedback/${encodeURIComponent(token)}`);
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || 'Feedback form not available.');

        setData(result);
        // Only show stored answers for an already-submitted form; a new form stays empty
        if (result.isSubmitted) {
          if (result.overallRating) setOverallRating(result.overallRating);
          if (result.venueRating) setVenueRating(result.venueRating);
          if (result.wouldRecommend !== undefined) setWouldRecommend(result.wouldRecommend);
          if (result.feedbackText) setFeedbackText(result.feedbackText);
          if (result.keyTakeaways && result.keyTakeaways.length > 0) {
            setSelectedTakeaways(result.keyTakeaways);
          }
          if (result.connectionRating) setConnectionRating(result.connectionRating);
          setIsTestimonialAllowed(result.isTestimonialAllowed === true);
          setSubmitted(true);
        }
      } catch (err: any) {
        setError(err.message || 'Feedback form is currently not available.');
      } finally {
        setLoading(false);
      }
    }

    loadForm();
  }, [token]);

  const toggleTakeaway = (id: string) => {
    if (selectedTakeaways.includes(id)) {
      setSelectedTakeaways(selectedTakeaways.filter((t) => t !== id));
    } else {
      setSelectedTakeaways([...selectedTakeaways, id]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!overallRating || !venueRating || !recommendLevel) {
      toast.error('કૃપા કરીને પ્રશ્ન 1, 4 અને 5 નો જવાબ આપો. (Please answer questions 1, 4 and 5.)');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/feedback/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overallRating,
          venueRating,
          wouldRecommend: recommendLevel !== 'NEUTRAL',
          feedbackText,
          keyTakeaways: selectedTakeaways,
          connectionRating: connectionRating || undefined,
          isTestimonialAllowed
        })
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to submit feedback');

      setSubmitted(true);
      trackFeedbackComplete({
        token,
        overall_rating: overallRating,
        would_recommend: recommendLevel !== 'NEUTRAL'
      });
      toast.success('આપનો પ્રતિભાવ સફળતાપૂર્વક સ્વીકારવામાં આવ્યો છે!');
    } catch (err: any) {
      toast.error(err.message || 'Error submitting feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return {
    token,
    loading,
    error,
    data,
    overallRating,
    setOverallRating,
    connectionRating,
    setConnectionRating,
    selectedTakeaways,
    toggleTakeaway,
    venueRating,
    setVenueRating,
    wouldRecommend,
    setWouldRecommend,
    recommendLevel,
    setRecommendLevel,
    feedbackText,
    setFeedbackText,
    isTestimonialAllowed,
    setIsTestimonialAllowed,
    submitting,
    submitted,
    handleSubmit
  };
}
