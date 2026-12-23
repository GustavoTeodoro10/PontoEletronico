import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar } from '@/lib/authz';
import { assinarEspelhoFuncionario, getRegistrosByMonth } from '@/lib/google-sheets';

export async function POST(req: NextRequest) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);

  const { ano, mes } = await req.json();
  if (!ano || !mes) {
    return NextResponse.json({ error: 'Ano e mês são obrigatórios.' }, { status: 400 });
  }

  // Verify there are actual registros to sign
  const registros = await getRegistrosByMonth(actor.cpf, Number(ano), Number(mes));
  if (registros.length === 0) {
    return NextResponse.json({ error: 'Não há registros neste mês para assinar.' }, { status: 400 });
  }

  await assinarEspelhoFuncionario(actor.cpf, actor.nome, Number(ano), Number(mes));
  return NextResponse.json({ success: true });
}
