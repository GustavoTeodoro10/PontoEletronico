import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar } from '@/lib/authz';
import { getRegistrosByCPF, getRegistrosByMonth } from '@/lib/google-sheets';

export async function GET(req: NextRequest) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);

  const { searchParams } = req.nextUrl;
  const year  = searchParams.get('year');
  const month = searchParams.get('month');

  const { cpf } = actor;

  if (year && month) {
    const registros = await getRegistrosByMonth(cpf, parseInt(year), parseInt(month));
    return NextResponse.json({ registros });
  }

  const limit    = parseInt(searchParams.get('limit') || '20');
  const registros = await getRegistrosByCPF(cpf, limit);
  return NextResponse.json({ registros });
}
