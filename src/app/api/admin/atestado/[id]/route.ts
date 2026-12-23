import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar, podeDecidir } from '@/lib/authz';
import { getAtestadoById, getFuncionarioByCPF, updateAtestadoStatus } from '@/lib/google-sheets';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);

  const { id } = await params;
  const { status } = await req.json();

  if (status !== 'Aprovado' && status !== 'Recusado') {
    return NextResponse.json({ error: 'Status inválido.' }, { status: 400 });
  }

  const atestado = await getAtestadoById(id);
  if (!atestado) return NextResponse.json({ error: 'Atestado não encontrado.' }, { status: 404 });

  const funcionario = await getFuncionarioByCPF(atestado.cpf);
  if (!funcionario || !podeDecidir(actor, funcionario)) {
    return NextResponse.json({ error: 'Você não pode decidir este pedido.' }, { status: 403 });
  }
  if (atestado.status !== 'Pendente') {
    return NextResponse.json({ error: 'Este pedido já foi decidido.' }, { status: 409 });
  }

  await updateAtestadoStatus(id, status);
  return NextResponse.json({ ok: true });
}
