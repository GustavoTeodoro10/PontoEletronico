import { NextRequest, NextResponse } from 'next/server';
import { getActor, negar } from '@/lib/authz';
import { resetFuncionarioSenha, desativarDispositivosDoCPF } from '@/lib/google-sheets';
import { cleanCPF, validateCPF } from '@/lib/cpf';

export async function POST(req: NextRequest) {
  const actor = await getActor();
  if (typeof actor === 'string') return negar(actor);
  if (actor.role !== 'admin') {
    return NextResponse.json({ error: 'Apenas administradores podem resetar senhas.' }, { status: 403 });
  }

  const { cpf } = await req.json();
  const cpfLimpo = cleanCPF(String(cpf || ''));
  if (!validateCPF(cpfLimpo)) {
    return NextResponse.json({ error: 'CPF inválido.' }, { status: 400 });
  }
  if (cpfLimpo === cleanCPF(actor.cpf)) {
    return NextResponse.json({ error: 'Use a tela de trocar senha para alterar sua própria senha.' }, { status: 400 });
  }

  const senhaTemporaria = await resetFuncionarioSenha(cpfLimpo);
  // Biometrias cadastradas antes do reset também deixam de valer.
  await desativarDispositivosDoCPF(cpfLimpo);

  return NextResponse.json({ success: true, senhaTemporaria });
}
