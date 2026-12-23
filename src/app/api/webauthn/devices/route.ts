import { NextResponse } from 'next/server';
import { getActor, negar } from '@/lib/authz';
import { getDispositivosByCPF } from '@/lib/google-sheets';

export async function GET() {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);

  const dispositivos = await getDispositivosByCPF(actor.cpf);
  const ativos = dispositivos
    .filter(d => d.ativo)
    .map(d => ({
      id: d.id,
      nomeDispositivo: d.nomeDispositivo,
      cadastradoEm: d.cadastradoEm,
    }));

  return NextResponse.json({ dispositivos: ativos });
}
