import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar } from '@/lib/authz';
import { assinarEspelhoAdmin, getAllAssinaturasPendentes } from '@/lib/google-sheets';
import { cleanCPF } from '@/lib/cpf';

export async function GET() {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);
  if (actor.role !== 'admin') {
    return NextResponse.json({ error: 'Apenas administradores.' }, { status: 403 });
  }
  const pendentes = await getAllAssinaturasPendentes();
  return NextResponse.json({ pendentes });
}

export async function POST(req: NextRequest) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);
  if (actor.role !== 'admin') {
    return NextResponse.json({ error: 'Apenas administradores.' }, { status: 403 });
  }

  const { cpf, ano, mes } = await req.json();
  if (!cpf || !ano || !mes) {
    return NextResponse.json({ error: 'CPF, ano e mês são obrigatórios.' }, { status: 400 });
  }

  await assinarEspelhoAdmin(cleanCPF(String(cpf)), Number(ano), Number(mes), actor.cpf);
  return NextResponse.json({ success: true });
}
