import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar, podeVer } from '@/lib/authz';
import { getRegistrosByMonth, getAssinaturaEspelho, getFuncionarioByCPF, getUnidadeById } from '@/lib/google-sheets';
import { cleanCPF, validateCPF } from '@/lib/cpf';

export async function GET(req: NextRequest) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);
  if (actor.role !== 'admin' && actor.role !== 'gestor') {
    return NextResponse.json({ error: 'Sem permissão.' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const cpf = cleanCPF(searchParams.get('cpf') ?? '');
  const ano = parseInt(searchParams.get('ano') ?? '');
  const mes = parseInt(searchParams.get('mes') ?? '');

  if (!validateCPF(cpf) || !ano || !mes || mes < 1 || mes > 12) {
    return NextResponse.json({ error: 'Parâmetros inválidos.' }, { status: 400 });
  }

  try {
    const alvo = await getFuncionarioByCPF(cpf);
    if (!alvo || !podeVer(actor, alvo)) {
      return NextResponse.json({ error: 'Funcionário não encontrado.' }, { status: 404 });
    }

    const [registros, assinatura, unidade] = await Promise.all([
      getRegistrosByMonth(cpf, ano, mes),
      getAssinaturaEspelho(cpf, ano, mes),
      getUnidadeById(alvo.unidadeId),
    ]);
    const { senhaHash: _, ...funcionario } = alvo;
    return NextResponse.json({ registros, assinatura, funcionario, unidade });
  } catch (err) {
    console.error('[relatorio]', err);
    return NextResponse.json({ error: 'Erro ao gerar o relatório.' }, { status: 500 });
  }
}
