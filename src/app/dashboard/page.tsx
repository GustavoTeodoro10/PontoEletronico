import { redirect } from 'next/navigation';
import { getActor } from '@/lib/authz';
import { getUnidadeById, getUltimoRegistro, proximoPunchType, getRegistrosByCPF } from '@/lib/google-sheets';
import DashboardClient from './DashboardClient';

export const instant = false;

export default async function DashboardPage() {
  const actor = await getActor();
  if (actor === 'trocar_senha') redirect('/trocar-senha');
  if (actor === 'sem_sessao') redirect('/api/auth/expirada');

  const { cpf, matricula, nome, primeiroNome, unidadeId, role } = actor;

  const [unidade, ultimoRegistro, registrosHoje] = await Promise.all([
    getUnidadeById(unidadeId),
    getUltimoRegistro(cpf),
    getRegistrosByCPF(cpf, 10),
  ]);

  const hoje = new Date().toISOString().slice(0, 10);
  const registrosDeHoje = registrosHoje.filter(r => r.dataHora.startsWith(hoje));

  const proximoTipo = proximoPunchType(ultimoRegistro);

  return (
    <DashboardClient
      funcionario={{ cpf, matricula, nome, primeiroNome, unidadeId, role }}
      unidade={unidade ?? null}
      proximoTipo={proximoTipo}
      ultimoRegistro={ultimoRegistro}
      registrosHoje={registrosDeHoje}
    />
  );
}
