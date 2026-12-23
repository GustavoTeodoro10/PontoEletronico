import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar } from '@/lib/authz';
import { createFuncionario, getUnidadeById } from '@/lib/google-sheets';
import { cleanCPF, validateCPF } from '@/lib/cpf';

export async function POST(req: NextRequest) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);
  if (actor.role !== 'admin' && actor.role !== 'gestor') {
    return NextResponse.json({ error: 'Sem permissão.' }, { status: 403 });
  }

  const body = await req.json();
  const { nome, cpf, cargo, role } = body;
  // Gestor só cadastra funcionário na própria unidade.
  const unidadeId = actor.role === 'gestor' ? actor.unidadeId : String(body.unidadeId ?? '');

  if (typeof nome !== 'string' || !nome.trim()) return NextResponse.json({ error: 'Nome obrigatório.' }, { status: 400 });

  const cpfLimpo = cleanCPF(String(cpf || ''));
  if (!validateCPF(cpfLimpo)) return NextResponse.json({ error: 'CPF inválido.' }, { status: 400 });

  if (typeof cargo !== 'string' || !cargo.trim()) return NextResponse.json({ error: 'Cargo obrigatório.' }, { status: 400 });
  if (!unidadeId || !(await getUnidadeById(unidadeId))) {
    return NextResponse.json({ error: 'Selecione uma unidade.' }, { status: 400 });
  }
  if (role !== 'funcionario' && role !== 'gestor') {
    return NextResponse.json({ error: 'Perfil inválido.' }, { status: 400 });
  }
  if (actor.role === 'gestor' && role !== 'funcionario') {
    return NextResponse.json({ error: 'Gestores só cadastram funcionários.' }, { status: 403 });
  }

  try {
    const result = await createFuncionario({
      cpf: cpfLimpo,
      nome: nome.trim(),
      cargo: cargo.trim(),
      unidadeId,
      role,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao cadastrar.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
