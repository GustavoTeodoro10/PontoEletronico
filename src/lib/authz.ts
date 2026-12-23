import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getFuncionarioByCPF } from '@/lib/google-sheets';
import { passwordVersion } from '@/lib/password';
import { cleanCPF } from '@/lib/cpf';
import type { Funcionario } from '@/types';

export type Negado = 'sem_sessao' | 'trocar_senha';

// Relê o cadastro a cada chamada: inativação, troca de papel e reset valem na hora.
export async function getActor(): Promise<Funcionario | Negado> {
  const session = await auth();
  if (!session?.user) return 'sem_sessao';
  const func = await getFuncionarioByCPF(session.user.cpf);
  if (!func?.ativo || session.user.pv !== passwordVersion(func.senhaHash)) return 'sem_sessao';
  if (func.mustChangePassword) return 'trocar_senha';
  return func;
}

export function negar(motivo: Negado) {
  return motivo === 'sem_sessao'
    ? NextResponse.json({ error: 'Sessão inválida. Entre novamente.' }, { status: 401 })
    : NextResponse.json({ error: 'Troque sua senha antes de continuar.' }, { status: 403 });
}

const mesmaPessoa = (a: Funcionario, b: Funcionario) => cleanCPF(a.cpf) === cleanCPF(b.cpf);

const gestorDe = (actor: Funcionario, alvo: Funcionario) =>
  actor.role === 'gestor' && alvo.role === 'funcionario' && alvo.unidadeId === actor.unidadeId;

export const podeVer = (actor: Funcionario, alvo: Funcionario) =>
  actor.role === 'admin' || mesmaPessoa(actor, alvo) || gestorDe(actor, alvo);

// Ninguém decide o próprio pedido.
export const podeDecidir = (actor: Funcionario, alvo: Funcionario) =>
  !mesmaPessoa(actor, alvo) && (actor.role === 'admin' || gestorDe(actor, alvo));
