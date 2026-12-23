import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { getFuncionarioByCPF } from '@/lib/google-sheets';
import { cleanCPF, validateCPF } from '@/lib/cpf';
import { authConfig } from '@/lib/auth.config';
import { verifyWebAuthnToken } from '@/lib/webauthn-token';
import { passwordVersion } from '@/lib/password';
import { permitirLogin } from '@/lib/rate-limit';

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        cpf:           { label: 'CPF',           type: 'text' },
        senha:         { label: 'Senha',         type: 'password' },
        webauthnToken: { label: 'WebAuthn Token', type: 'text' },
      },
      async authorize(credentials, request) {
        const cpf          = cleanCPF(String(credentials?.cpf          ?? ''));
        const webauthnToken = String(credentials?.webauthnToken ?? '');

        if (!validateCPF(cpf)) return null;

        // Antes de ler a planilha: protege a senha e a cota da API do Google.
        const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
        if (!(await permitirLogin(ip, cpf))) return null;

        const func = await getFuncionarioByCPF(cpf);
        if (!func || !func.ativo) return null;

        if (webauthnToken) {
          // WebAuthn path — verify short-lived signed token
          const result = verifyWebAuthnToken(webauthnToken);
          if (!result || result.cpf !== cpf) return null;
        } else {
          // Password path
          const senha = String(credentials?.senha ?? '');
          if (!senha || senha.length < 4) return null;
          const valid = await bcrypt.compare(senha, func.senhaHash);
          if (!valid) return null;
        }

        return {
          id:                func.cpf,
          cpf:               func.cpf,
          matricula:         func.matricula,
          nome:              func.nome,
          primeiroNome:      func.primeiroNome,
          unidadeId:         func.unidadeId,
          cargo:             func.cargo,
          role:              func.role,
          mustChangePassword:func.mustChangePassword,
          pv:                passwordVersion(func.senhaHash),
        };
      },
    }),
  ],

  session: { strategy: 'jwt', maxAge: 7 * 24 * 60 * 60 },
});
