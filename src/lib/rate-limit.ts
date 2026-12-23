import { createHmac } from 'crypto';

// Com UPSTASH_REDIS_REST_URL/TOKEN a contagem vale para todas as instâncias;
// sem eles, cada instância do servidor conta apenas o que ela mesma recebeu.
const memoria = new Map<string, { total: number; expira: number }>();

function contarLocal(chave: string, janelaS: number): number {
  const agora = Date.now();
  if (memoria.size > 10_000) {
    for (const [k, v] of memoria) if (v.expira <= agora) memoria.delete(k);
  }
  const atual = memoria.get(chave);
  if (!atual || atual.expira <= agora) {
    memoria.set(chave, { total: 1, expira: agora + janelaS * 1000 });
    return 1;
  }
  return ++atual.total;
}

async function contar(chave: string, janelaS: number): Promise<number> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    try {
      const res = await fetch(`${url}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify([['INCR', chave], ['EXPIRE', chave, janelaS, 'NX']]),
        cache: 'no-store',
      });
      const [incr] = await res.json();
      if (res.ok && typeof incr?.result === 'number') return incr.result;
    } catch (err) {
      console.error('[rate-limit]', err);
    }
  }
  return contarLocal(chave, janelaS);
}

export async function permitirLogin(ip: string, cpf: string): Promise<boolean> {
  const cpfOpaco = createHmac('sha256', process.env.AUTH_SECRET!).update(cpf).digest('base64url');
  const [porIp, porCpf] = await Promise.all([
    contar(`rl:ip:${ip}`, 10 * 60),
    contar(`rl:cpf:${cpfOpaco}`, 15 * 60),
  ]);
  return porIp <= 30 && porCpf <= 10;
}
