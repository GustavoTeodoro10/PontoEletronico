import { redirect } from 'next/navigation';
import { getActor } from '@/lib/authz';
import { getRegistrosByMonth, getAssinaturaEspelho, getJustificativasByMonth, getAtestadosByCPF, getUnidadeById } from '@/lib/google-sheets';
import EspelhoClient from './EspelhoClient';

export const instant = false;

export default async function EspelhoPage({
  searchParams,
}: {
  searchParams: Promise<{ ano?: string; mes?: string }>;
}) {
  const actor = await getActor();
  if (actor === 'trocar_senha') redirect('/trocar-senha');
  if (actor === 'sem_sessao') redirect('/api/auth/expirada');

  const params = await searchParams;
  const hoje   = new Date();
  const ano    = parseInt(params.ano  || String(hoje.getFullYear()));
  const mes    = parseInt(params.mes  || String(hoje.getMonth() + 1));

  const [registros, assinatura, justificativas, atestados, unidade] = await Promise.all([
    getRegistrosByMonth(actor.cpf, ano, mes),
    getAssinaturaEspelho(actor.cpf, ano, mes),
    getJustificativasByMonth(actor.cpf, ano, mes),
    getAtestadosByCPF(actor.cpf),
    getUnidadeById(actor.unidadeId),
  ]);

  return (
    <EspelhoClient
      nome={actor.primeiroNome}
      nomeCompleto={actor.nome}
      cpf={actor.cpf}
      cargo={actor.cargo ?? ''}
      matricula={actor.matricula}
      unidade={unidade ?? null}
      registros={registros}
      justificativas={justificativas}
      atestados={atestados}
      ano={ano}
      mes={mes}
      assinatura={assinatura}
    />
  );
}
