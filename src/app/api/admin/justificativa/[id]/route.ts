import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar, podeDecidir } from '@/lib/authz';
import {
  updateJustificativaStatus,
  getJustificativaById,
  getFuncionarioByCPF,
  getUnidadeById,
  appendRegistro,
  reabrirEspelho,
} from '@/lib/google-sheets';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);

  const { id } = await params;
  const { status, gestorResposta } = await req.json();

  if (status !== 'Aprovada' && status !== 'Recusada') {
    return NextResponse.json({ error: 'Status inválido.' }, { status: 400 });
  }

  const just = await getJustificativaById(id);
  if (!just) return NextResponse.json({ error: 'Justificativa não encontrada.' }, { status: 404 });

  const funcionario = await getFuncionarioByCPF(just.cpf);
  if (!funcionario || !podeDecidir(actor, funcionario)) {
    return NextResponse.json({ error: 'Você não pode decidir este pedido.' }, { status: 403 });
  }
  if (just.status !== 'Pendente') {
    return NextResponse.json({ error: 'Este pedido já foi decidido.' }, { status: 409 });
  }

  await updateJustificativaStatus(id, status, String(gestorResposta ?? '').slice(0, 500));

  // Ao aprovar um ponto esquecido, inserir o registro automaticamente
  if (status === 'Aprovada' && just.tipo === 'Ponto esquecido' && just.pontoTipo && just.pontoHorario) {
    const unidade = await getUnidadeById(funcionario.unidadeId);
    await appendRegistro({
      cpf: just.cpf,
      matricula: funcionario.matricula,
      nome: funcionario.nome,
      unidadeId: funcionario.unidadeId,
      unidadeNome: unidade?.nome ?? '',
      dataHora: `${just.data}T${just.pontoHorario}:00`,
      tipo: just.pontoTipo,
      lat: null,
      lon: null,
      dentroDoRaio: null,
      deviceId: `manual:${actor.matricula}`, // quem aprovou
    });
    const [ano, mes] = just.data.split('-').map(Number);
    await reabrirEspelho(just.cpf, ano, mes);
  }

  return NextResponse.json({ ok: true });
}
