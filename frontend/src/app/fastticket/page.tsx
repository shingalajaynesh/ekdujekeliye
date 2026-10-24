import { redirect } from 'next/navigation';

export default function FastTicketPage() {
  redirect('/free-pass?code=fastticket');
}
