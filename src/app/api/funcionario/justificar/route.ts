import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar } from '@/lib/authz';
import { appendJustificativa } from '@/lib/google-sheets';
import type { PunchType } from '@/types';

const PUNCH_TYPES: PunchType[] = ['Entrada', 'Saída Almoço', 'Entrada Almoço', 'Saída'];

export async function POST(req: NextRequest) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);

  const { data, tipo, descricao, pontoTipo, pontoHorario } = await req.json();

  if (!data || typeof tipo !== 'string' || !tipo || typeof descricao !== 'string' || !descricao.trim()) {
    return NextResponse.json({ error: 'Preencha todos os campos.' }, { status: 400 });
  }
  if (tipo.length > 60 || descricao.length > 1000) {
    return NextResponse.json({ error: 'Texto muito longo.' }, { status: 400 });
  }
  if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    return NextResponse.json({ error: 'Data inválida.' }, { status: 400 });
  }

  if (tipo === 'Ponto esquecido') {
    if (!pontoTipo || !PUNCH_TYPES.includes(pontoTipo)) {
      return NextResponse.json({ error: 'Tipo do ponto inválido.' }, { status: 400 });
    }
    if (typeof pontoHorario !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(pontoHorario)) {
      return NextResponse.json({ error: 'Horário inválido (use HH:MM).' }, { status: 400 });
    }
    if (data > new Date().toISOString().slice(0, 10)) {
      return NextResponse.json({ error: 'Não é possível lançar ponto em data futura.' }, { status: 400 });
    }
  }

  await appendJustificativa({
    cpf: actor.cpf,
    nome: actor.nome,
    data,
    tipo,
    descricao: descricao.trim(),
    status: 'Pendente',
    gestorResposta: '',
    createdAt: new Date().toISOString(),
    pontoTipo: tipo === 'Ponto esquecido' ? (pontoTipo as PunchType) : undefined,
    pontoHorario: tipo === 'Ponto esquecido' ? pontoHorario : undefined,
  });

  return NextResponse.json({ ok: true });
}
