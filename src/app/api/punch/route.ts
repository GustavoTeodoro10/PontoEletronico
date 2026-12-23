import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar } from '@/lib/authz';
import {
  getUnidadeById,
  getUltimoRegistro,
  proximoPunchType,
  calcDistanceMeters,
  appendRegistro,
  getCoberturaAtiva,
} from '@/lib/google-sheets';

const coordenada = (v: unknown, max: number) =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max ? v : null;

export async function POST(req: NextRequest) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);

  let body: { lat?: unknown; lon?: unknown; deviceId?: unknown };
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }); }

  const { cpf, matricula, nome } = actor;
  const lat = coordenada(body.lat, 90);
  const lon = coordenada(body.lon, 180);
  const hoje = new Date().toISOString().slice(0, 10);

  // A unidade vem do cadastro ou da cobertura ativa, nunca do cliente.
  const cobertura = await getCoberturaAtiva(cpf, hoje);
  const unidadeId = cobertura?.unidadeCoberturaId || actor.unidadeId;

  const [unidade, ultimoRegistro] = await Promise.all([
    getUnidadeById(unidadeId),
    getUltimoRegistro(cpf),
  ]);

  if (!unidade) {
    return NextResponse.json({ error: 'Unidade não encontrada' }, { status: 404 });
  }

  const tipo = proximoPunchType(ultimoRegistro);

  // GPS não bloqueia a batida; sem localização ela vai para conferência do RH.
  const dentroDoRaio =
    lat !== null && lon !== null &&
    calcDistanceMeters(lat, lon, unidade.lat, unidade.lon) <= unidade.raioMetros;

  const registro = await appendRegistro({
    cpf,
    matricula,
    nome,
    unidadeId,
    unidadeNome: unidade.nome,
    dataHora: new Date().toISOString(),
    tipo,
    lat,
    lon,
    dentroDoRaio,
    deviceId: String(body.deviceId ?? '').slice(0, 64),
  });

  return NextResponse.json({
    success: true,
    registro,
    dentroDoRaio,
    alertaRH: !dentroDoRaio,
  });
}
