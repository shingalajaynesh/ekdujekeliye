import { Metadata } from 'next';
import { BookLandingPage } from '../../features/book/BookLandingPage';

export const metadata: Metadata = {
  title: 'એક દૂજે કે લિયે પુસ્તક | Ek Duje Ke Liye Book by Manish Vaghasiya',
  description: 'દાંપત્ય જીવન પર સોનેરી સમજ આપતું પુસ્તક એક દૂજે કે લિયે. લેખક: મનીષ વઘાસિયા (માનસ). ઘરેબેઠા મેળવો માત્ર ₹249 માં.',
  openGraph: {
    title: 'એક દૂજે કે લિયે પુસ્તક | Manish Vaghasiya',
    description: 'દાંપત્ય જીવન પર સોનેરી સમજ આપતું પુસ્તક એક દૂજે કે લિયે. માત્ર ₹249 માં કુરિયર સહિત.',
    images: ['/images/book/front-cover.jpg']
  }
};

export default function BookPage() {
  return <BookLandingPage />;
}

