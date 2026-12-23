import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getFuncionarioByCPF, updateFuncionarioSenha } from '@/lib/google-sheets';
import { passwordVersion } from '@/lib/password';
import bcrypt from 'bcryptjs';

// Não usa getActor(): é a única rota aberta para quem ainda precisa trocar a senha.
export async function POST(req: NextRequest) {
  const session = await auth();
  const func = session?.user ? await getFuncionarioByCPF(session.user.cpf) : null;
  if (!func?.ativo || session!.user.pv !== passwordVersion(func.senhaHash)) {
    return NextResponse.json({ error: 'Sessão inválida. Entre novamente.' }, { status: 401 });
  }

  const { novaSenha } = await req.json();
  if (!novaSenha || typeof novaSenha !== 'string' || novaSenha.length < 6) {
    return NextResponse.json({ error: 'Senha deve ter pelo menos 6 caracteres.' }, { status: 400 });
  }
  if (await bcrypt.compare(novaSenha, func.senhaHash)) {
    return NextResponse.json({ error: 'A nova senha precisa ser diferente da atual.' }, { status: 400 });
  }

  const hash = await bcrypt.hash(novaSenha, 12);
  await updateFuncionarioSenha(func.cpf, hash);

  return NextResponse.json({ success: true });
}
