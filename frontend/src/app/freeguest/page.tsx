import { redirect } from 'next/navigation';

export default function FreeGuestPage() {
  redirect('/free-pass?code=freeguest');
}
