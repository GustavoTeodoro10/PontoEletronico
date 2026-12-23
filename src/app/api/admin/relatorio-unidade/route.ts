import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar } from '@/lib/authz';
import { getAllFuncionarios, getAllUnidades, getAllRegistrosByMonth } from '@/lib/google-sheets';
import { calcularBancoHorasMes } from '@/lib/banco-horas';

export async function GET(request: NextRequest) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);
  if (actor.role !== 'admin' && actor.role !== 'gestor') {
    return NextResponse.json({ error: 'Sem permissão.' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const unidadeId = searchParams.get('unidadeId') ?? '';
  const ano = parseInt(searchParams.get('ano') ?? '');
  const mes = parseInt(searchParams.get('mes') ?? '');

  if (!unidadeId || isNaN(ano) || isNaN(mes) || mes < 1 || mes > 12) {
    return NextResponse.json({ error: 'Parâmetros inválidos' }, { status: 400 });
  }

  if (actor.role === 'gestor' && actor.unidadeId !== unidadeId) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 403 });
  }

  const [allFuncionarios, allUnidades, allRegistros] = await Promise.all([
    getAllFuncionarios(),
    getAllUnidades(),
    getAllRegistrosByMonth(ano, mes),
  ]);

  const unidade = allUnidades.find(u => u.id === unidadeId);
  if (!unidade) return NextResponse.json({ error: 'Unidade não encontrada' }, { status: 404 });

  const funcionariosUnidade = allFuncionarios.filter(f => f.unidadeId === unidadeId && f.ativo);

  const jornada = { horasDia: unidade.horasDia, diasSemana: unidade.diasSemana };

  const funcionarios = funcionariosUnidade.map(func => {
    const registros = allRegistros.filter(r => r.cpf === func.cpf);
    const banco = calcularBancoHorasMes(registros, ano, mes, jornada);
    return {
      funcionario: { cpf: func.cpf, nome: func.nome, matricula: func.matricula, cargo: func.cargo },
      banco,
    };
  });

  return NextResponse.json({
    unidade: { id: unidade.id, nome: unidade.nome, horasDia: unidade.horasDia, diasSemana: unidade.diasSemana },
    funcionarios,
  });
}
