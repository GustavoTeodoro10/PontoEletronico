import { redirect } from 'next/navigation';
import { signOut } from '@/lib/auth';
import { getActor } from '@/lib/authz';

export async function GET() {
  // Só encerra sessão realmente inválida, para um link externo não deslogar ninguém.
  if ((await getActor()) !== 'sem_sessao') redirect('/dashboard');
  await signOut({ redirectTo: '/login' });
}
