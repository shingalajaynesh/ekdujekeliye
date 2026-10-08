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

  // Form State
  const [overallRating, setOverallRating] = useState<number>(5);
  const [connectionRating, setConnectionRating] = useState<string>('MUCH_CLOSER');
  const [selectedTakeaways, setSelectedTakeaways] = useState<string[]>([
    'communication',
    'appreciation'
  ]);
  const [venueRating, setVenueRating] = useState<number>(5);
  const [wouldRecommend, setWouldRecommend] = useState<boolean>(true);
  const [recommendLevel, setRecommendLevel] = useState<RecommendLevel>('DEFINITELY');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [isTestimonialAllowed, setIsTestimonialAllowed] = useState<boolean>(true);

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
        if (result.overallRating) setOverallRating(result.overallRating);
        if (result.venueRating) setVenueRating(result.venueRating);
        if (result.wouldRecommend !== undefined) setWouldRecommend(result.wouldRecommend);
        if (result.feedbackText) setFeedbackText(result.feedbackText);
        if (result.keyTakeaways && result.keyTakeaways.length > 0) {
          setSelectedTakeaways(result.keyTakeaways);
        }
        if (result.connectionRating) setConnectionRating(result.connectionRating);
        if (result.isSubmitted) {
          setSubmitted(true);
          if (result.isTestimonialAllowed !== undefined) {
            setIsTestimonialAllowed(result.isTestimonialAllowed);
          }
        } else {
          setIsTestimonialAllowed(true);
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

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/feedback/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overallRating,
          contentRating: 5,
          speakerRating: 5,
          venueRating,
          wouldRecommend: recommendLevel !== 'NEUTRAL',
          feedbackText,
          keyTakeaways: selectedTakeaways,
          connectionRating,
          isTestimonialAllowed
        })
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to submit feedback');

      setSubmitted(true);
      trackFeedbackComplete({
        token,
        overall_rating: overallRating,
        would_recommend: wouldRecommend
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
