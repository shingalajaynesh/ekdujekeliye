import { Metadata } from 'next';
import { BookFeedbackPage } from '../../../features/book/BookFeedbackPage';

export const metadata: Metadata = {
  title: 'પુસ્તક પ્રતિભાવ | Book Feedback - એક દૂજે કે લિયે',
  description: 'પુસ્તક "એક દૂજે કે લિયે" વિશે તમારો અનુભવ, રેટિંગ અને પ્રતિભાવ શેર કરો. લેખક: મનીષ વઘાસિયા.',
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: 'પુસ્તક પ્રતિભાવ | Ek Duje Ke Liye Book Feedback',
    description: 'શેર કરો તમારો અનુભવ અને રેટિંગ. એક દૂજે કે લિયે - લેખક: મનીષ વઘાસિયા.',
    images: ['/images/book/front-cover.jpg']
  }
};

export default function BookFeedbackRoute() {
  return <BookFeedbackPage />;
}

