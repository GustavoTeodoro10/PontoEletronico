import { createHash, randomBytes } from 'crypto';

// Muda sempre que a senha muda: sessões emitidas antes deixam de valer.
export const passwordVersion = (senhaHash: string) =>
  createHash('sha256').update(senhaHash).digest('base64url').slice(0, 16);

export const gerarSenhaTemporaria = () => randomBytes(6).toString('base64url'); // 8 caracteres
