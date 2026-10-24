import { redirect } from 'next/navigation';

export default function TicketEventPage() {
  redirect('/free-pass?code=tickevent');
}
