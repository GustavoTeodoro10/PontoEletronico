import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar, podeVer } from '@/lib/authz';
import { getAtestadoById, getFuncionarioByCPF } from '@/lib/google-sheets';
import { downloadFileFromDrive } from '@/lib/google-drive';

const TIPOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);

  const { id } = await params;
  const atestado = await getAtestadoById(id);
  const alvo = atestado ? await getFuncionarioByCPF(atestado.cpf) : null;
  if (!atestado || !alvo || !podeVer(actor, alvo)) {
    return NextResponse.json({ error: 'Não encontrado.' }, { status: 404 });
  }

  const { mimeType, data } = await downloadFileFromDrive(atestado.googleDriveId);
  const conhecido = TIPOS.includes(mimeType);
  return new NextResponse(new Uint8Array(data), {
    headers: {
      'Content-Type': conhecido ? mimeType : 'application/octet-stream',
      'Content-Disposition': conhecido ? 'inline' : 'attachment',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
