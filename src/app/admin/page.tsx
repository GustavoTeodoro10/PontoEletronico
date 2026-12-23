import { redirect } from 'next/navigation';
import { getActor } from '@/lib/authz';
import {
  getAllRegistrosByDate,
  getAllJustificativas,
  getAllAtestados,
  getAllFuncionarios,
  getAllUnidades,
  getAllAssinaturasPendentes,
} from '@/lib/google-sheets';
import AdminClient from './AdminClient';

export const instant = false;

export default async function AdminPage() {
  const actor = await getActor();
  if (actor === 'trocar_senha') redirect('/trocar-senha');
  if (actor === 'sem_sessao') redirect('/api/auth/expirada');

  const { role, unidadeId: gestorUnidadeId } = actor;
  if (role !== 'admin' && role !== 'gestor') redirect('/dashboard');

  const isGestor = role === 'gestor';
  const hoje = new Date().toISOString().slice(0, 10);

  const [allRegistrosHoje, allJustificativas, allAtestados, allFuncionarios, unidades, assinaturasPendentes] =
    await Promise.all([
      getAllRegistrosByDate(hoje),
      getAllJustificativas(),
      getAllAtestados(),
      getAllFuncionarios(),
      getAllUnidades(),
      role === 'admin' ? getAllAssinaturasPendentes() : Promise.resolve([]),
    ]);

  // For gestores: filter everything to their unit
  const cpfsUnidade = isGestor
    ? new Set(allFuncionarios.filter(f => f.unidadeId === gestorUnidadeId).map(f => f.cpf))
    : null;

  const registrosHoje = isGestor
    ? allRegistrosHoje.filter(r => r.unidadeId === gestorUnidadeId)
    : allRegistrosHoje;

  // O hash da senha não pode ir para o navegador.
  const funcionarios = (isGestor
    ? allFuncionarios.filter(f => f.unidadeId === gestorUnidadeId)
    : allFuncionarios
  ).map(({ senhaHash: _, ...f }) => f);

  const justificativas = isGestor
    ? allJustificativas.filter(j => cpfsUnidade!.has(j.cpf))
    : allJustificativas;

  const atestados = isGestor
    ? allAtestados.filter(a => cpfsUnidade!.has(a.cpf))
    : allAtestados;

  return (
    <AdminClient
      role={role}
      gestorUnidadeId={isGestor ? gestorUnidadeId : undefined}
      registrosHoje={registrosHoje}
      justificativas={justificativas}
      atestados={atestados}
      assinaturasPendentes={assinaturasPendentes}
      funcionarios={funcionarios}
      unidades={unidades}
      totalFuncionarios={funcionarios.filter(f => f.ativo).length}
      hoje={hoje}
    />
  );
}
