'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Registro, Justificativa, Atestado, FuncionarioPublico, Unidade, AssinaturaEspelho, Alerta, BancoHorasMes } from '@/types';
import { formatCPF, cleanCPF } from '@/lib/cpf';
import { calcularBancoHorasMes, formatHoras } from '@/lib/banco-horas';
import EIF_LOGO from '@/lib/eif-logo';

interface Props {
  role: string;
  gestorUnidadeId?: string;
  registrosHoje: Registro[];
  justificativas: Justificativa[];
  atestados: Atestado[];
  assinaturasPendentes: AssinaturaEspelho[];
  funcionarios: FuncionarioPublico[];
  unidades: Unidade[];
  totalFuncionarios: number;
  hoje: string;
}

interface RelUniEntry {
  funcionario: { cpf: string; nome: string; matricula: string; cargo: string };
  banco: BancoHorasMes;
}

interface RelUniResult {
  unidade: { id: string; nome: string };
  funcionarios: RelUniEntry[];
}

type Tab = 'hoje' | 'alertas' | 'justificativas' | 'atestados' | 'assinaturas' | 'relatorio' | 'relatorio_unidade' | 'funcionarios' | 'coberturas' | 'cadastrar' | 'unidades';
type Group = 'operacional' | 'gestao' | 'relatorios';

interface RelatorioData {
  registros: Registro[];
  assinatura: AssinaturaEspelho | null;
  funcionario: FuncionarioPublico | null;
  unidade: Unidade | null;
}

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

export default function AdminClient({
  role, gestorUnidadeId, registrosHoje, justificativas: initialJustificativas, atestados: initialAtestados,
  assinaturasPendentes, funcionarios, unidades, totalFuncionarios, hoje,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('hoje');
  const [group, setGroup] = useState<Group>('operacional');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Justificativas
  const [justificativas, setJustificativas] = useState<Justificativa[]>(initialJustificativas);
  const [justRespostas, setJustRespostas] = useState<Record<string, string>>({});
  const [justLoading, setJustLoading] = useState('');

  // Atestados
  const [atestados, setAtestados] = useState<Atestado[]>(initialAtestados);
  const [ateLoading, setAteLoading] = useState('');

  // Relatório
  const [relCpf,     setRelCpf]     = useState('');
  const [relAno,     setRelAno]     = useState(() => new Date().getFullYear());
  const [relMes,     setRelMes]     = useState(() => new Date().getMonth() + 1);
  const [relData,    setRelData]    = useState<RelatorioData | null>(null);
  const [relLoading, setRelLoading] = useState(false);
  const [relErr,     setRelErr]     = useState('');

  async function handleBuscarRelatorio() {
    if (!relCpf) return;
    setRelLoading(true);
    setRelErr('');
    setRelData(null);
    try {
      const res = await fetch(`/api/admin/relatorio?cpf=${encodeURIComponent(relCpf)}&ano=${relAno}&mes=${relMes}`);
      const json = await res.json();
      if (!res.ok) { setRelErr(json.error || 'Erro ao buscar.'); return; }
      setRelData(json);
    } finally {
      setRelLoading(false);
    }
  }

  async function handleDownloadPDF() {
    if (!relData) return;
    const unidadeNome = relData.unidade?.nome ?? unidades.find(u => u.id === relData.funcionario?.unidadeId)?.nome ?? '—';
    const jornada = relData.unidade ? { horasDia: relData.unidade.horasDia, diasSemana: relData.unidade.diasSemana } : undefined;
    const { generatePontoPDF } = await import('@/lib/generate-pdf');
    await generatePontoPDF({
      nome: relData.funcionario?.nome ?? relCpf,
      cpf: relCpf,
      matricula: relData.funcionario?.matricula ?? '—',
      cargo: relData.funcionario?.cargo ?? '—',
      unidadeNome,
      registros: relData.registros,
      assinatura: relData.assinatura,
      ano: relAno,
      mes: relMes,
      jornada,
    });
  }

  // Reset senha
  const [resettingCpf, setResettingCpf] = useState('');
  const [resetMsg, setResetMsg] = useState('');

  // Unidades
  const [uniList, setUniList] = useState<Unidade[]>(unidades);
  const [uniEditing, setUniEditing] = useState<Unidade | null>(null);
  const [uniFormOpen, setUniFormOpen] = useState(false);
  const [uniNome, setUniNome] = useState('');
  const [uniEmpresa, setUniEmpresa] = useState('E.I.F Alimentos');
  const [uniEndereco, setUniEndereco] = useState('');
  const [uniLat, setUniLat] = useState('');
  const [uniLon, setUniLon] = useState('');
  const [uniRaio, setUniRaio] = useState('1000');
  const [uniHorasDia, setUniHorasDia] = useState('8');
  const [uniDiasSemana, setUniDiasSemana] = useState<number[]>([1,2,3,4,5]);
  const [uniLoading, setUniLoading] = useState(false);
  const [uniMsg, setUniMsg] = useState('');

  function toggleDiaSemana(d: number) {
    setUniDiasSemana(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d].sort((a,b) => a-b));
  }

  function abrirFormUnidade(u?: Unidade) {
    setUniMsg('');
    if (u) {
      setUniEditing(u);
      setUniNome(u.nome);
      setUniEmpresa(u.empresa);
      setUniEndereco(u.endereco);
      setUniLat(String(u.lat));
      setUniLon(String(u.lon));
      setUniRaio(String(u.raioMetros));
      setUniHorasDia(String(u.horasDia ?? 8));
      setUniDiasSemana(u.diasSemana?.length ? u.diasSemana : [1,2,3,4,5]);
    } else {
      setUniEditing(null);
      setUniNome('');
      setUniEmpresa('E.I.F Alimentos');
      setUniEndereco('');
      setUniLat('');
      setUniLon('');
      setUniRaio('1000');
      setUniHorasDia('8');
      setUniDiasSemana([1,2,3,4,5]);
    }
    setUniFormOpen(true);
  }

  async function handleSalvarUnidade(e: React.FormEvent) {
    e.preventDefault();
    setUniMsg('');
    setUniLoading(true);
    try {
      const horasDia = parseFloat(uniHorasDia) || 8;
      const payload = { nome: uniNome, empresa: uniEmpresa, endereco: uniEndereco, lat: uniLat, lon: uniLon, raioMetros: uniRaio, horasDia, diasSemana: uniDiasSemana };
      if (uniEditing) {
        const res = await fetch(`/api/admin/unidades/${uniEditing.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const json = await res.json();
        if (!res.ok) { setUniMsg(`Erro: ${json.error}`); return; }
        setUniList(prev => prev.map(u => u.id === uniEditing.id ? { ...u, ...payload, lat: parseFloat(uniLat), lon: parseFloat(uniLon), raioMetros: parseInt(uniRaio) } : u));
      } else {
        const res = await fetch('/api/admin/unidades', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const json = await res.json();
        if (!res.ok) { setUniMsg(`Erro: ${json.error}`); return; }
        setUniList(prev => [...prev, { id: json.id, nome: uniNome, empresa: uniEmpresa, endereco: uniEndereco, lat: parseFloat(uniLat), lon: parseFloat(uniLon), raioMetros: parseInt(uniRaio), ativo: true, horasDia, diasSemana: uniDiasSemana }]);
      }
      setUniMsg(uniEditing ? 'Unidade atualizada!' : 'Unidade criada!');
      setTimeout(() => { setUniFormOpen(false); setUniMsg(''); }, 1500);
    } finally {
      setUniLoading(false);
    }
  }

  async function handleToggleUnidade(u: Unidade) {
    try {
      const res = await fetch(`/api/admin/unidades/${u.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ativo: !u.ativo }) });
      if (!res.ok) return;
      setUniList(prev => prev.map(x => x.id === u.id ? { ...x, ativo: !x.ativo } : x));
    } catch {}
  }

  // Nova cobertura
  const [cobCpf, setCobCpf] = useState('');
  const [cobUnidade, setCobUnidade] = useState('');
  const [cobInicio, setCobInicio] = useState('');
  const [cobFim, setCobFim] = useState('');
  const [cobLoading, setCobLoading] = useState(false);
  const [cobMsg, setCobMsg] = useState('');

  // Alertas
  const [alertasData, setAlertasData] = useState<Alerta[] | null>(null);
  const [alertasLoading, setAlertasLoading] = useState(false);
  const [alertaFiltro, setAlertaFiltro] = useState<'todos' | 'fora_do_raio' | 'ponto_incompleto'>('todos');

  useEffect(() => {
    setAlertasLoading(true);
    fetch('/api/admin/alertas')
      .then(r => r.ok ? r.json() : { alertas: [] })
      .then(j => setAlertasData(j.alertas ?? []))
      .catch(() => setAlertasData([]))
      .finally(() => setAlertasLoading(false));
  }, []);

  const alertasFiltrados = (alertasData ?? []).filter(
    a => alertaFiltro === 'todos' || a.tipo === alertaFiltro,
  );
  const alertasCount = alertasData?.length ?? 0;

  // Relatório por unidade
  const [relUniUnidade, setRelUniUnidade] = useState(gestorUnidadeId ?? '');
  const [relUniAno, setRelUniAno] = useState(() => new Date().getFullYear());
  const [relUniMes, setRelUniMes] = useState(() => new Date().getMonth() + 1);
  const [relUniData, setRelUniData] = useState<RelUniResult | null>(null);
  const [relUniLoading, setRelUniLoading] = useState(false);
  const [relUniErr, setRelUniErr] = useState('');

  async function handleBuscarRelatorioUnidade() {
    const targetUnidade = gestorUnidadeId ?? relUniUnidade;
    if (!targetUnidade) return;
    setRelUniLoading(true); setRelUniErr(''); setRelUniData(null);
    try {
      const res = await fetch(`/api/admin/relatorio-unidade?unidadeId=${encodeURIComponent(targetUnidade)}&ano=${relUniAno}&mes=${relUniMes}`);
      const json = await res.json();
      if (!res.ok) { setRelUniErr(json.error || 'Erro ao buscar.'); return; }
      setRelUniData(json);
    } finally {
      setRelUniLoading(false);
    }
  }

  async function handleJustificativa(id: string, status: 'Aprovada' | 'Recusada') {
    setJustLoading(id);
    try {
      const res = await fetch(`/api/admin/justificativa/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, gestorResposta: justRespostas[id] ?? '' }),
      });
      if (!res.ok) {
        const erro = await res.json().catch(() => null);
        alert(erro?.error ?? 'Não foi possível concluir.');
        return;
      }
      setJustificativas(prev => prev.map(j => j.id === id ? { ...j, status, gestorResposta: justRespostas[id] ?? '' } : j));
    } finally {
      setJustLoading('');
    }
  }

  async function handleAtestado(id: string, status: 'Aprovado' | 'Recusado') {
    setAteLoading(id);
    try {
      const res = await fetch(`/api/admin/atestado/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const erro = await res.json().catch(() => null);
        alert(erro?.error ?? 'Não foi possível concluir.');
        return;
      }
      setAtestados(prev => prev.map(a => a.id === id ? { ...a, status } : a));
    } finally {
      setAteLoading('');
    }
  }

  // Assinatura admin
  const [assinandoId, setAssinandoId] = useState('');

  // Cadastro de funcionário
  const [cadNome,     setCadNome]     = useState('');
  const [cadCpf,      setCadCpf]      = useState('');
  const [cadCargo,    setCadCargo]    = useState('');
  const [cadUnidade,  setCadUnidade]  = useState(gestorUnidadeId ?? '');
  const [cadRole,     setCadRole]     = useState<'funcionario' | 'gestor'>('funcionario');
  const [cadLoading,  setCadLoading]  = useState(false);
  const [cadErr,      setCadErr]      = useState('');
  const [cadResult,   setCadResult]   = useState<{ matricula: string; senhaTemporaria: string } | null>(null);

  function handleCadCpfChange(e: React.ChangeEvent<HTMLInputElement>) {
    const digits = cleanCPF(e.target.value);
    if (digits.length <= 11) setCadCpf(formatCPF(digits));
  }

  async function handleCadastrar(e: React.FormEvent) {
    e.preventDefault();
    setCadLoading(true);
    setCadErr('');
    setCadResult(null);
    const res = await fetch('/api/admin/cadastrar-funcionario', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: cadNome, cpf: cadCpf, cargo: cadCargo, unidadeId: cadUnidade, role: cadRole }),
    });
    const data = await res.json();
    setCadLoading(false);
    if (!res.ok) { setCadErr(data.error || 'Erro ao cadastrar.'); return; }
    setCadResult(data);
    setCadNome(''); setCadCpf(''); setCadCargo(''); setCadUnidade(''); setCadRole('funcionario');
    router.refresh();
  }

  const presentes = new Set(registrosHoje.map(r => r.cpf)).size;
  const foraRaio  = registrosHoje.filter(r => r.dentroDoRaio === false).length;

  async function handleResetSenha(cpf: string, nome: string) {
    if (!confirm(`Resetar a senha de ${nome}? Será gerada uma nova senha temporária.`)) return;
    setResettingCpf(cpf);
    setResetMsg('');
    const res = await fetch('/api/admin/reset-senha', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cpf }),
    });
    const data = await res.json();
    setResettingCpf('');
    if (res.ok) {
      setResetMsg(`Senha de ${nome} resetada. Senha temporária (anote agora): ${data.senhaTemporaria}`);
    } else {
      setResetMsg(`Erro: ${data.error}`);
    }
  }

  async function handleNovaCobertura(e: React.FormEvent) {
    e.preventDefault();
    setCobLoading(true);
    setCobMsg('');
    const res = await fetch('/api/admin/cobertura', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cpf: cobCpf, unidadeCoberturaId: cobUnidade, dataInicio: cobInicio, dataFim: cobFim }),
    });
    const data = await res.json();
    setCobLoading(false);
    if (res.ok) {
      setCobMsg('Cobertura criada com sucesso!');
      setCobCpf(''); setCobUnidade(''); setCobInicio(''); setCobFim('');
    } else {
      setCobMsg(`Erro: ${data.error}`);
    }
  }

  async function handleAssinarEspelho(ass: AssinaturaEspelho) {
    setAssinandoId(ass.id);
    const res = await fetch('/api/admin/espelho/assinar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cpf: ass.cpf, ano: ass.ano, mes: ass.mes }),
    });
    setAssinandoId('');
    if (res.ok) router.refresh();
  }

  const groupTabsMap: Record<Group, Tab[]> = {
    operacional: role === 'gestor'
      ? ['hoje', 'alertas', 'justificativas', 'atestados']
      : ['hoje', 'alertas', 'justificativas', 'atestados', 'assinaturas'],
    gestao: role === 'gestor'
      ? ['funcionarios', 'coberturas', 'cadastrar']
      : ['funcionarios', 'coberturas', 'unidades', 'cadastrar'],
    relatorios: ['relatorio', 'relatorio_unidade'],
  };
  const operacionalBadge = alertasCount
    + justificativas.filter(j => j.status === 'Pendente').length
    + atestados.filter(a => a.status === 'Pendente').length
    + assinaturasPendentes.length;
  function getTabBadge(t: Tab): number {
    if (t === 'hoje') return registrosHoje.length;
    if (t === 'alertas') return alertasCount;
    if (t === 'justificativas') return justificativas.filter(j => j.status === 'Pendente').length;
    if (t === 'atestados') return atestados.filter(a => a.status === 'Pendente').length;
    if (t === 'assinaturas') return assinaturasPendentes.length;
    return 0;
  }
  const TAB_LABELS: Record<Tab, string> = {
    hoje: 'Hoje', alertas: 'Alertas', justificativas: 'Justificativas',
    atestados: 'Atestados', assinaturas: 'Assinaturas', relatorio: 'Relatório',
    relatorio_unidade: 'Rel. Unidade', funcionarios: 'Funcionários',
    coberturas: 'Coberturas', unidades: 'Unidades', cadastrar: 'Cadastrar',
  };
  const TAB_TITLES: Record<Tab, string> = {
    hoje: 'Registros de Hoje', alertas: 'Alertas', justificativas: 'Justificativas',
    atestados: 'Atestados', assinaturas: 'Assinaturas Pendentes',
    relatorio: 'Relatório de Horas', relatorio_unidade: 'Relatório por Unidade',
    funcionarios: 'Funcionários', coberturas: 'Coberturas',
    unidades: 'Unidades', cadastrar: 'Cadastrar Funcionário',
  };

  return (
    <div className="h-dvh overflow-hidden flex bg-gray-100">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-white border-r border-gray-100
        transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        md:static md:translate-x-0 md:z-auto md:shadow-none
      `}>
        {/* Logo Header */}
        <div className="bg-eif-red px-4 py-4 flex items-center gap-3 shrink-0">
          <img src={EIF_LOGO} alt="EIF" className="h-9 w-9 rounded-xl bg-white object-contain p-1 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-white font-semibold text-sm leading-tight truncate">E.I.F Alimentos</p>
            <p className="text-white/70 text-xs">Painel {role === 'admin' ? 'Admin' : 'Gestor'}</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="text-white/70 hover:text-white md:hidden shrink-0">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* KPIs */}
        <div className="px-3 py-3 border-b border-gray-100 shrink-0">
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-eif-cream rounded-xl px-2 py-2 text-center">
              <p className="text-[9px] font-semibold uppercase tracking-widest text-eif-text leading-tight">Funcion.</p>
              <p className="font-bold text-xl text-eif-dark tabular-nums mt-0.5">{totalFuncionarios}</p>
            </div>
            <div className="bg-eif-red rounded-xl px-2 py-2 text-center">
              <p className="text-[9px] font-semibold uppercase tracking-widest text-white/70 leading-tight">Presentes</p>
              <p className="font-bold text-xl text-white tabular-nums mt-0.5">{presentes}</p>
            </div>
            <div className={`rounded-xl px-2 py-2 text-center ${foraRaio > 0 ? 'bg-amber-50' : 'bg-eif-cream'}`}>
              <p className="text-[9px] font-semibold uppercase tracking-widest text-eif-text leading-tight">Fora raio</p>
              <p className={`font-bold text-xl tabular-nums mt-0.5 ${foraRaio > 0 ? 'text-eif-amber' : 'text-eif-dark'}`}>{foraRaio}</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-2 px-2">
          {(['operacional', 'gestao', 'relatorios'] as Group[]).map(g => {
            const gBadge = g === 'operacional' ? operacionalBadge : 0;
            const gTabs = groupTabsMap[g];
            const gLabel = g === 'operacional' ? 'Operacional' : g === 'gestao' ? 'Gestão' : 'Relatórios';
            return (
              <div key={g} className="mb-1">
                <button
                  onClick={() => { setGroup(g); setTab(gTabs[0]); setSidebarOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
                    group === g ? 'text-eif-red' : 'text-eif-text hover:bg-eif-cream'
                  }`}
                >
                  <span>{gLabel}</span>
                  {gBadge > 0 && (
                    <span className="bg-eif-red text-white rounded-full text-[10px] font-bold px-1.5 leading-5 min-w-[18px] text-center">
                      {gBadge}
                    </span>
                  )}
                </button>
                {group === g && (
                  <div className="mt-0.5 ml-2 flex flex-col gap-0.5">
                    {gTabs.map(t => {
                      const tBadge = getTabBadge(t);
                      return (
                        <button
                          key={t}
                          onClick={() => { setTab(t); setSidebarOpen(false); }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition border-l-2 ${
                            tab === t
                              ? 'bg-eif-red/10 text-eif-red font-semibold border-eif-red'
                              : 'text-eif-text hover:bg-eif-cream border-transparent'
                          }`}
                        >
                          <span>{TAB_LABELS[t]}</span>
                          {tBadge > 0 && (
                            <span className={`rounded-full text-[10px] font-bold px-1.5 leading-5 min-w-[18px] text-center ${
                              tab === t ? 'bg-eif-red text-white' : 'bg-eif-red/20 text-eif-red'
                            }`}>
                              {tBadge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-3 py-3 border-t border-gray-100 shrink-0">
          <button
            onClick={() => router.push('/dashboard')}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-eif-text hover:bg-eif-cream transition font-medium"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Voltar ao Ponto
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Mobile header */}
        <header className="bg-eif-red text-white px-4 pt-safe pb-3 flex items-center gap-3 md:hidden shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="text-white/80 hover:text-white shrink-0">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M3 12h18M3 6h18M3 18h18" />
            </svg>
          </button>
          <h1 className="font-semibold text-base truncate">{TAB_TITLES[tab]}</h1>
        </header>

        {/* Desktop top bar */}
        <div className="hidden md:flex items-center justify-between px-6 py-4 bg-white border-b border-gray-200 shrink-0">
          <h1 className="font-semibold text-lg text-eif-dark">{TAB_TITLES[tab]}</h1>
          <p className="text-sm text-eif-text">
            {new Date(hoje + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="max-w-4xl mx-auto flex flex-col gap-5">

        {/* Tab: Hoje */}
        {tab === 'hoje' && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            {registrosHoje.length === 0 ? (
              <p className="text-center text-eif-text text-sm p-6">Nenhum registro hoje.</p>
            ) : (
              <div className="divide-y divide-eif-cream-mid">
                {registrosHoje.map(r => (
                  <div key={r.id} className="flex items-center justify-between px-4 py-3 gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-eif-dark truncate">{r.nome}</p>
                      <p className="text-xs text-eif-text">{r.unidadeNome}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {r.dentroDoRaio === false && (
                        <span className="text-xs bg-amber-100 text-amber-700 rounded-full px-2 py-0.5">Fora</span>
                      )}
                      <span className="text-xs font-medium text-eif-red">{r.tipo}</span>
                      <span className="text-xs text-eif-text tabular-nums">
                        {new Date(r.dataHora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Alertas */}
        {tab === 'alertas' && (
          <div className="flex flex-col gap-4">
            {/* Filtros */}
            <div className="flex gap-2 flex-wrap">
              {(['todos', 'fora_do_raio', 'ponto_incompleto'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setAlertaFiltro(f)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                    alertaFiltro === f
                      ? 'bg-eif-red text-white'
                      : 'bg-white text-eif-text border border-eif-cream-mid hover:text-eif-dark'
                  }`}
                >
                  {f === 'todos' ? 'Todos' : f === 'fora_do_raio' ? 'Fora do raio' : 'Ponto incompleto'}
                </button>
              ))}
            </div>

            {alertasLoading ? (
              <div className="bg-white rounded-2xl shadow-sm p-6 text-center text-sm text-eif-text">
                Carregando alertas…
              </div>
            ) : alertasFiltrados.length === 0 ? (
              <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
                <svg className="mx-auto mb-3 text-green-500" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                  <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <p className="text-sm font-medium text-eif-dark">Sem irregularidades</p>
                <p className="text-xs text-eif-text mt-1">
                  {alertaFiltro === 'todos'
                    ? 'Nenhuma irregularidade nos últimos 14 dias.'
                    : alertaFiltro === 'fora_do_raio'
                    ? 'Nenhum registro fora do raio nos últimos 14 dias.'
                    : 'Nenhum ponto incompleto nos últimos 14 dias.'}
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="divide-y divide-eif-cream-mid">
                  {alertasFiltrados.map(a => (
                    <div key={a.id} className="flex items-start gap-3 px-4 py-3">
                      <span className={`shrink-0 mt-1.5 w-2 h-2 rounded-full ${
                        a.tipo === 'fora_do_raio' ? 'bg-amber-400' : 'bg-orange-500'
                      }`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-eif-dark">{a.nome}</p>
                        <p className="text-xs text-eif-text">{a.unidadeNome}</p>
                        <p className="text-xs mt-0.5">
                          <span className={`font-medium ${a.tipo === 'fora_do_raio' ? 'text-amber-600' : 'text-orange-600'}`}>
                            {a.tipo === 'fora_do_raio' ? 'Fora do raio' : 'Ponto incompleto'}
                          </span>
                          {a.detalhes && <span className="text-eif-text"> — {a.detalhes}</span>}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-eif-text tabular-nums">
                        {new Date(a.dataHora).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                        {a.tipo === 'fora_do_raio' && (
                          <span className="block text-right">
                            {new Date(a.dataHora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-eif-text/60 text-center">Últimos 14 dias · {alertasData?.length ?? 0} irregularidade{(alertasData?.length ?? 0) !== 1 ? 's' : ''}</p>
          </div>
        )}

        {/* Tab: Justificativas */}
        {tab === 'justificativas' && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            {justificativas.length === 0 ? (
              <p className="text-center text-eif-text text-sm p-6">Nenhuma justificativa registrada.</p>
            ) : (
              <div className="divide-y divide-eif-cream-mid">
                {justificativas.map(j => (
                  <div key={j.id} className="px-4 py-4 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-eif-dark">{j.nome}</p>
                        <p className="text-xs text-eif-text">
                          {new Date(j.data + 'T12:00:00').toLocaleDateString('pt-BR')} · {j.tipo}
                        </p>
                        {j.tipo === 'Ponto esquecido' && j.pontoTipo && j.pontoHorario && (
                          <p className="text-xs font-semibold text-amber-700 bg-amber-50 rounded-lg px-2 py-1 mt-1 inline-block">
                            Solicita: {j.pontoTipo} às {j.pontoHorario}
                          </p>
                        )}
                        <p className="text-sm text-eif-text mt-1">{j.descricao}</p>
                        {j.gestorResposta && (
                          <p className="text-xs text-eif-text italic mt-1">Resposta: {j.gestorResposta}</p>
                        )}
                        {j.status === 'Aprovada' && j.tipo === 'Ponto esquecido' && (
                          <p className="text-xs text-green-700 mt-1">✓ Registro inserido automaticamente</p>
                        )}
                      </div>
                      <span className={`shrink-0 text-xs rounded-full px-2 py-0.5 font-medium ${
                        j.status === 'Aprovada' ? 'bg-green-100 text-green-700' :
                        j.status === 'Recusada' ? 'bg-red-100 text-red-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {j.status}
                      </span>
                    </div>
                    {j.status === 'Pendente' && (
                      <div className="flex flex-col gap-2">
                        <input
                          type="text"
                          placeholder="Resposta do gestor (opcional)"
                          value={justRespostas[j.id] ?? ''}
                          onChange={e => setJustRespostas(prev => ({ ...prev, [j.id]: e.target.value }))}
                          className="w-full border border-eif-cream-mid rounded-lg px-3 py-2 text-xs text-eif-dark bg-white focus:outline-none focus:ring-2 focus:ring-eif-red/30"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleJustificativa(j.id, 'Aprovada')}
                            disabled={justLoading === j.id}
                            className="flex-1 bg-green-600 text-white rounded-lg py-2 text-xs font-semibold disabled:opacity-60"
                          >
                            {justLoading === j.id ? '…' : 'Aprovar'}
                          </button>
                          <button
                            onClick={() => handleJustificativa(j.id, 'Recusada')}
                            disabled={justLoading === j.id}
                            className="flex-1 bg-red-600 text-white rounded-lg py-2 text-xs font-semibold disabled:opacity-60"
                          >
                            {justLoading === j.id ? '…' : 'Recusar'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Atestados */}
        {tab === 'atestados' && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            {atestados.length === 0 ? (
              <p className="text-center text-eif-text text-sm p-6">Nenhum atestado enviado.</p>
            ) : (
              <div className="divide-y divide-eif-cream-mid">
                {atestados.map(a => (
                  <div key={a.id} className="px-4 py-4 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-eif-dark truncate">{a.nomeOriginal}</p>
                        <p className="text-xs text-eif-text">
                          CPF: {a.cpf} · Data: {new Date(a.dataAtestado + 'T12:00:00').toLocaleDateString('pt-BR')}
                        </p>
                        <p className="text-xs text-eif-text">
                          Enviado: {new Date(a.dataEnvio).toLocaleDateString('pt-BR')}
                        </p>
                        {a.googleDriveId && (
                          <a
                            href={`/api/atestado/${a.id}/arquivo`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-eif-red font-medium mt-1 inline-flex items-center gap-1"
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                              <polyline points="15 3 21 3 21 9"/>
                              <line x1="10" y1="14" x2="21" y2="3"/>
                            </svg>
                            Ver arquivo
                          </a>
                        )}
                      </div>
                      <span className={`shrink-0 text-xs rounded-full px-2 py-0.5 font-medium ${
                        a.status === 'Aprovado' ? 'bg-green-100 text-green-700' :
                        a.status === 'Recusado' ? 'bg-red-100 text-red-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {a.status}
                      </span>
                    </div>
                    {a.status === 'Pendente' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleAtestado(a.id, 'Aprovado')}
                          disabled={ateLoading === a.id}
                          className="flex-1 bg-green-600 text-white rounded-lg py-2 text-xs font-semibold disabled:opacity-60"
                        >
                          {ateLoading === a.id ? '…' : 'Aprovar'}
                        </button>
                        <button
                          onClick={() => handleAtestado(a.id, 'Recusado')}
                          disabled={ateLoading === a.id}
                          className="flex-1 bg-red-600 text-white rounded-lg py-2 text-xs font-semibold disabled:opacity-60"
                        >
                          {ateLoading === a.id ? '…' : 'Recusar'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Assinaturas pendentes */}
        {tab === 'assinaturas' && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            {assinaturasPendentes.length === 0 ? (
              <p className="text-center text-eif-text text-sm p-6">Nenhum espelho aguardando assinatura.</p>
            ) : (
              <div className="divide-y divide-eif-cream-mid">
                {assinaturasPendentes.map(ass => (
                  <div key={ass.id} className="flex items-center justify-between px-4 py-3 gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-eif-dark truncate">{ass.nomeFuncionario}</p>
                      <p className="text-xs text-eif-text">
                        {MESES[ass.mes - 1]} {ass.ano} · confirmado em{' '}
                        {ass.assinadoFuncionarioEm
                          ? new Date(ass.assinadoFuncionarioEm).toLocaleDateString('pt-BR')
                          : '—'}
                      </p>
                    </div>
                    <button
                      onClick={() => handleAssinarEspelho(ass)}
                      disabled={assinandoId === ass.id}
                      className="shrink-0 text-xs bg-eif-red text-white rounded-lg px-3 py-2 font-medium disabled:opacity-60"
                    >
                      {assinandoId === ass.id ? '…' : 'Assinar'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Funcionários */}
        {tab === 'funcionarios' && (
          <div className="flex flex-col gap-4">
            {resetMsg && (
              <div className={`rounded-xl px-4 py-3 text-sm ${resetMsg.startsWith('Erro') ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                {resetMsg}
              </div>
            )}
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
              {funcionarios.filter(f => f.ativo).map(f => (
                <div key={f.cpf} className="flex items-center justify-between px-4 py-3 gap-4 border-b border-eif-cream-mid last:border-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-eif-dark truncate">{f.nome}</p>
                    <p className="text-xs text-eif-text">{f.cargo} · {f.role}</p>
                  </div>
                  <button
                    onClick={() => handleResetSenha(f.cpf, f.nome)}
                    disabled={resettingCpf === f.cpf}
                    className="shrink-0 text-xs bg-amber-500 text-white rounded-lg px-3 py-2 font-medium disabled:opacity-60"
                  >
                    {resettingCpf === f.cpf ? '…' : 'Reset Senha'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab: Cadastrar */}
        {tab === 'cadastrar' && (
          <div className="flex flex-col gap-4">
            {cadResult && (
              <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-4">
                <p className="text-sm font-semibold text-green-700 mb-2">Funcionário cadastrado!</p>
                <div className="flex flex-col gap-1">
                  <p className="text-xs text-green-700">Matrícula: <strong>{cadResult.matricula}</strong></p>
                  <p className="text-xs text-green-700">
                    Senha temporária:{' '}
                    <strong className="font-mono tracking-wider">{cadResult.senhaTemporaria}</strong>
                    <span className="text-green-500 ml-1">(anote agora; não será exibida de novo)</span>
                  </p>
                  <p className="text-xs text-green-500 mt-1">O funcionário deve trocar a senha no primeiro acesso.</p>
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl shadow-sm p-4">
              <p className="text-sm font-semibold text-eif-dark mb-4">Novo Funcionário</p>
              <form onSubmit={handleCadastrar} className="flex flex-col gap-3">
                <input
                  type="text"
                  placeholder="Nome completo"
                  value={cadNome}
                  onChange={e => setCadNome(e.target.value)}
                  required
                  className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="CPF (000.000.000-00)"
                  value={cadCpf}
                  onChange={handleCadCpfChange}
                  required
                  className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                />
                <input
                  type="text"
                  placeholder="Cargo (ex: Cozinheiro, Auxiliar)"
                  value={cadCargo}
                  onChange={e => setCadCargo(e.target.value)}
                  required
                  className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                />
                <select
                  value={cadUnidade}
                  onChange={e => setCadUnidade(e.target.value)}
                  required
                  disabled={!!gestorUnidadeId}
                  className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40 disabled:opacity-70 disabled:bg-eif-cream"
                >
                  <option value="">Unidade de trabalho…</option>
                  {(gestorUnidadeId ? unidades.filter(u => u.id === gestorUnidadeId) : unidades).map(u => (
                    <option key={u.id} value={u.id}>{u.nome}</option>
                  ))}
                </select>
                {!gestorUnidadeId && (
                  <select
                    value={cadRole}
                    onChange={e => setCadRole(e.target.value as 'funcionario' | 'gestor')}
                    className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                  >
                    <option value="funcionario">Funcionário</option>
                    <option value="gestor">Gestor</option>
                  </select>
                )}

                {cadErr && (
                  <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{cadErr}</p>
                )}

                <button
                  type="submit"
                  disabled={cadLoading}
                  className="bg-eif-red text-white rounded-xl py-3 text-sm font-semibold disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {cadLoading ? (
                    <>
                      <svg className="animate-spin w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.25" />
                        <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                      Cadastrando…
                    </>
                  ) : 'Cadastrar Funcionário'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Tab: Relatório por Unidade */}
        {tab === 'relatorio_unidade' && (
          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-2xl shadow-sm p-4 flex flex-col gap-3">
              <p className="text-sm font-semibold text-eif-dark">Relatório por Unidade</p>
              {!gestorUnidadeId && (
                <select
                  value={relUniUnidade}
                  onChange={e => { setRelUniUnidade(e.target.value); setRelUniData(null); }}
                  className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                >
                  <option value="">Selecionar unidade…</option>
                  {unidades.map(u => (
                    <option key={u.id} value={u.id}>{u.nome}</option>
                  ))}
                </select>
              )}
              {gestorUnidadeId && (
                <p className="text-sm text-eif-text">
                  {unidades.find(u => u.id === gestorUnidadeId)?.nome ?? gestorUnidadeId}
                </p>
              )}
              <div className="flex gap-2">
                <select
                  value={relUniMes}
                  onChange={e => { setRelUniMes(Number(e.target.value)); setRelUniData(null); }}
                  className="flex-1 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                >
                  {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
                <select
                  value={relUniAno}
                  onChange={e => { setRelUniAno(Number(e.target.value)); setRelUniData(null); }}
                  className="w-24 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                >
                  {[new Date().getFullYear(), new Date().getFullYear() - 1].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleBuscarRelatorioUnidade}
                disabled={relUniLoading || !(gestorUnidadeId ?? relUniUnidade)}
                className="bg-eif-red text-white rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {relUniLoading ? 'Buscando…' : 'Gerar Relatório'}
              </button>
              {relUniErr && (
                <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{relUniErr}</p>
              )}
            </div>

            {relUniData && (
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-eif-cream-mid">
                  <p className="text-sm font-semibold text-eif-dark">{relUniData.unidade.nome}</p>
                  <p className="text-xs text-eif-text">{MESES[relUniMes - 1]} {relUniAno} · {relUniData.funcionarios.length} funcionário(s)</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-eif-cream">
                      <tr>
                        <th className="text-left px-4 py-2 text-eif-text font-semibold">Nome</th>
                        <th className="text-left px-3 py-2 text-eif-text font-semibold">Cargo</th>
                        <th className="text-right px-3 py-2 text-eif-text font-semibold">Trabalhado</th>
                        <th className="text-right px-3 py-2 text-eif-text font-semibold">Esperado</th>
                        <th className="text-right px-4 py-2 text-eif-text font-semibold">Saldo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-eif-cream-mid">
                      {relUniData.funcionarios.map(({ funcionario: f, banco }) => (
                        <tr key={f.cpf}>
                          <td className="px-4 py-2.5 font-medium text-eif-dark">{f.nome}</td>
                          <td className="px-3 py-2.5 text-eif-text">{f.cargo}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-eif-dark">{formatHoras(banco.totalTrabalhado)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-eif-text">{formatHoras(banco.totalEsperado)}</td>
                          <td className={`px-4 py-2.5 text-right tabular-nums font-semibold ${banco.saldo >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                            {banco.saldo >= 0 ? '+' : ''}{formatHoras(banco.saldo)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-eif-cream border-t-2 border-eif-cream-dark">
                      <tr>
                        <td colSpan={2} className="px-4 py-2.5 text-xs font-bold text-eif-dark">Total</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-bold text-eif-dark">
                          {formatHoras(relUniData.funcionarios.reduce((s, { banco }) => s + banco.totalTrabalhado, 0))}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-eif-text">
                          {formatHoras(relUniData.funcionarios.reduce((s, { banco }) => s + banco.totalEsperado, 0))}
                        </td>
                        <td className={`px-4 py-2.5 text-right tabular-nums font-bold ${
                          relUniData.funcionarios.reduce((s, { banco }) => s + banco.saldo, 0) >= 0 ? 'text-green-600' : 'text-red-500'
                        }`}>
                          {(() => {
                            const total = relUniData.funcionarios.reduce((s, { banco }) => s + banco.saldo, 0);
                            return `${total >= 0 ? '+' : ''}${formatHoras(total)}`;
                          })()}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab: Relatório */}
        {tab === 'relatorio' && (
          <div className="flex flex-col gap-4">
            {/* Filtros */}
            <div className="bg-white rounded-2xl shadow-sm p-4 flex flex-col gap-3">
              <p className="text-sm font-semibold text-eif-dark">Relatório de Horas</p>
              <select
                value={relCpf}
                onChange={e => { setRelCpf(e.target.value); setRelData(null); }}
                className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
              >
                <option value="">Selecionar funcionário…</option>
                {funcionarios.filter(f => f.ativo).map(f => (
                  <option key={f.cpf} value={f.cpf}>{f.nome}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <select
                  value={relMes}
                  onChange={e => { setRelMes(Number(e.target.value)); setRelData(null); }}
                  className="flex-1 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                >
                  {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
                <select
                  value={relAno}
                  onChange={e => { setRelAno(Number(e.target.value)); setRelData(null); }}
                  className="flex-1 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                >
                  {[2024, 2025, 2026, 2027].map(a => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <button
                onClick={handleBuscarRelatorio}
                disabled={!relCpf || relLoading}
                className="bg-eif-red text-white rounded-xl py-3 text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {relLoading ? (
                  <>
                    <svg className="animate-spin w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.25" />
                      <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    Buscando…
                  </>
                ) : 'Buscar'}
              </button>
              {relErr && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{relErr}</p>}
            </div>

            {/* Resultado */}
            {relData && (() => {
              const relJornada = relData.unidade ? { horasDia: relData.unidade.horasDia, diasSemana: relData.unidade.diasSemana } : undefined;
              const banco = calcularBancoHorasMes(relData.registros, relAno, relMes, relJornada);
              const byDay: Record<string, Registro[]> = {};
              for (const r of relData.registros) {
                const day = r.dataHora.slice(0, 10);
                (byDay[day] ??= []).push(r);
              }
              const days = Object.keys(byDay).sort();
              const bancoByDay: Record<string, number> = {};
              for (const d of banco.detalhesPorDia) bancoByDay[d.data] = d.horasTrabalhadas;

              const fmtTime = (recs: Registro[], tipo: string) => {
                const r = recs.find(x => x.tipo === tipo);
                return r ? new Date(r.dataHora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';
              };

              return (
                <>
                  {/* Cabeçalho do funcionário */}
                  <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                    {/* Banda vermelha com logo e título */}
                    <div className="bg-eif-red px-4 py-3 flex items-center gap-3">
                      <img src={EIF_LOGO} alt="EIF" className="h-9 w-9 rounded-lg bg-white object-contain p-1 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-semibold text-sm leading-tight">E.I.F Alimentos</p>
                        <p className="text-white/70 text-[10px] uppercase tracking-wider">Sistema de Ponto Eletrônico</p>
                      </div>
                      <button
                        onClick={handleDownloadPDF}
                        className="shrink-0 flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white rounded-lg px-3 py-2 text-xs font-semibold transition"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                          <polyline points="7 10 12 15 17 10"/>
                          <line x1="12" y1="15" x2="12" y2="3"/>
                        </svg>
                        PDF
                      </button>
                    </div>
                    {/* Info do funcionário */}
                    <div className="px-4 py-3">
                      <p className="text-sm font-semibold text-eif-dark">{relData.funcionario?.nome ?? relCpf}</p>
                      <p className="text-xs text-eif-text mt-0.5">
                        {relData.funcionario?.cargo ?? '—'} · {unidades.find(u => u.id === relData.funcionario?.unidadeId)?.nome ?? ''} · {MESES[relMes - 1]} {relAno}
                      </p>
                    </div>
                  </div>

                  {/* KPIs do mês */}
                  <div className="bg-white rounded-2xl shadow-sm flex divide-x divide-eif-cream-mid overflow-hidden">
                    <div className="flex-1 px-3 py-4 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-eif-text">Dias</p>
                      <p className="font-bold text-2xl mt-1 tabular-nums text-eif-dark">{days.length}</p>
                    </div>
                    <div className="flex-1 px-3 py-4 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-eif-text">Trabalhado</p>
                      <p className="font-bold text-2xl mt-1 tabular-nums text-eif-dark">{formatHoras(banco.totalTrabalhado)}</p>
                    </div>
                    <div className="flex-1 px-3 py-4 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-eif-text">Esperado</p>
                      <p className="font-bold text-2xl mt-1 tabular-nums text-eif-dark">{formatHoras(banco.totalEsperado)}</p>
                    </div>
                    <div className={`flex-1 px-3 py-4 text-center ${banco.saldo >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-eif-text">Saldo</p>
                      <p className={`font-bold text-2xl mt-1 tabular-nums ${banco.saldo >= 0 ? 'text-green-700' : 'text-eif-red'}`}>
                        {banco.saldo >= 0 ? '+' : ''}{formatHoras(banco.saldo)}
                      </p>
                    </div>
                  </div>

                  {/* Tabela de registros */}
                  <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                    {days.length === 0 ? (
                      <p className="text-center text-eif-text text-sm p-6">Nenhum registro neste período.</p>
                    ) : (
                      <>
                        {/* Cabeçalho da tabela */}
                        <div className="grid grid-cols-[1fr_auto_auto_auto_auto_auto] gap-0 bg-eif-red text-white text-[10px] font-semibold uppercase tracking-wide px-4 py-2">
                          <span>Data</span>
                          <span className="w-10 text-center">Entr.</span>
                          <span className="w-10 text-center">S.Alm</span>
                          <span className="w-10 text-center">E.Alm</span>
                          <span className="w-10 text-center">Saída</span>
                          <span className="w-10 text-center">Total</span>
                        </div>
                        <div className="divide-y divide-eif-cream-mid">
                          {days.map((day, idx) => {
                            const recs = byDay[day];
                            const horas = bancoByDay[day] ?? 0;
                            const dateObj = new Date(day + 'T12:00:00');
                            const dateStr = dateObj.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
                            const isSat = dateObj.getDay() === 6;
                            const isSun = dateObj.getDay() === 0;
                            return (
                              <div
                                key={day}
                                className={`grid grid-cols-[1fr_auto_auto_auto_auto_auto] gap-0 px-4 py-2.5 text-xs tabular-nums ${
                                  isSun ? 'bg-red-50/50' : isSat ? 'bg-amber-50/40' : idx % 2 === 1 ? 'bg-eif-cream/40' : ''
                                }`}
                              >
                                <span className="text-eif-dark font-medium capitalize">{dateStr}</span>
                                <span className="w-10 text-center text-eif-text">{fmtTime(recs, 'Entrada')}</span>
                                <span className="w-10 text-center text-eif-text">{fmtTime(recs, 'Saída Almoço')}</span>
                                <span className="w-10 text-center text-eif-text">{fmtTime(recs, 'Entrada Almoço')}</span>
                                <span className="w-10 text-center text-eif-text">{fmtTime(recs, 'Saída')}</span>
                                <span className={`w-10 text-center font-semibold ${horas > 0 ? 'text-eif-dark' : 'text-eif-text/50'}`}>
                                  {horas > 0 ? formatHoras(horas) : '—'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Tab: Coberturas */}
        {/* Tab: Unidades */}
        {tab === 'unidades' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-eif-dark">{uniList.length} unidade{uniList.length !== 1 ? 's' : ''}</p>
              <button
                onClick={() => abrirFormUnidade()}
                className="flex items-center gap-1.5 bg-eif-red text-white rounded-lg px-3 py-2 text-xs font-semibold"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Nova Unidade
              </button>
            </div>

            {/* Form criar/editar */}
            {uniFormOpen && (
              <div className="bg-white rounded-2xl shadow-sm p-4">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-semibold text-eif-dark">{uniEditing ? 'Editar Unidade' : 'Nova Unidade'}</p>
                  <button onClick={() => setUniFormOpen(false)} className="text-eif-text hover:text-eif-dark">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                </div>
                <form onSubmit={handleSalvarUnidade} className="flex flex-col gap-3">
                  <input type="text" placeholder="Nome da unidade" value={uniNome} onChange={e => setUniNome(e.target.value)} required
                    className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40" />
                  <input type="text" placeholder="Empresa" value={uniEmpresa} onChange={e => setUniEmpresa(e.target.value)} required
                    className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40" />
                  <input type="text" placeholder="Endereço" value={uniEndereco} onChange={e => setUniEndereco(e.target.value)} required
                    className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40" />
                  <div className="flex gap-2">
                    <input type="text" inputMode="decimal" placeholder="Latitude (ex: -23.5505)" value={uniLat} onChange={e => setUniLat(e.target.value)} required
                      className="flex-1 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40" />
                    <input type="text" inputMode="decimal" placeholder="Longitude (ex: -46.6333)" value={uniLon} onChange={e => setUniLon(e.target.value)} required
                      className="flex-1 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40" />
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="number" min="50" max="2000" placeholder="Raio (metros)" value={uniRaio} onChange={e => setUniRaio(e.target.value)} required
                      className="flex-1 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40" />
                    <span className="text-xs text-eif-text shrink-0">metros</span>
                  </div>
                  {/* Jornada */}
                  <div className="flex items-center gap-2">
                    <input type="number" min="1" max="24" step="0.5" placeholder="Horas/dia" value={uniHorasDia} onChange={e => setUniHorasDia(e.target.value)} required
                      className="flex-1 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40" />
                    <span className="text-xs text-eif-text shrink-0">h/dia</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <p className="text-xs font-semibold text-eif-text uppercase tracking-wide">Dias de trabalho</p>
                    <div className="flex gap-1.5 flex-wrap">
                      {(['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'] as const).map((label, idx) => (
                        <button key={idx} type="button"
                          onClick={() => toggleDiaSemana(idx)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${uniDiasSemana.includes(idx) ? 'bg-eif-red text-white border-eif-red' : 'bg-white text-eif-text border-eif-cream-dark hover:border-eif-red/50'}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {uniMsg && (
                    <p className={`text-xs rounded-lg px-3 py-2 ${uniMsg.startsWith('Erro') ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>{uniMsg}</p>
                  )}
                  <button type="submit" disabled={uniLoading}
                    className="bg-eif-red text-white rounded-xl py-3 text-sm font-semibold disabled:opacity-60 flex items-center justify-center gap-2">
                    {uniLoading ? (
                      <>
                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.25"/>
                          <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
                        </svg>
                        Salvando…
                      </>
                    ) : uniEditing ? 'Salvar Alterações' : 'Criar Unidade'}
                  </button>
                </form>
              </div>
            )}

            {/* Lista de unidades */}
            <div className="flex flex-col gap-3">
              {uniList.map(u => (
                <div key={u.id} className={`bg-white rounded-2xl shadow-sm overflow-hidden ${!u.ativo ? 'opacity-60' : ''}`}>
                  <div className="px-4 py-3 flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-eif-dark truncate">{u.nome}</p>
                        <span className={`text-[10px] rounded-full px-2 py-0.5 font-semibold shrink-0 ${u.ativo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          {u.ativo ? 'Ativa' : 'Inativa'}
                        </span>
                      </div>
                      <p className="text-xs text-eif-text mt-0.5">{u.empresa}</p>
                      <p className="text-xs text-eif-text mt-0.5 truncate">{u.endereco}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => abrirFormUnidade(u)} title="Editar"
                        className="p-2 rounded-lg hover:bg-eif-cream text-eif-text hover:text-eif-dark transition">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                      </button>
                      <button onClick={() => handleToggleUnidade(u)} title={u.ativo ? 'Desativar' : 'Ativar'}
                        className={`p-2 rounded-lg transition ${u.ativo ? 'hover:bg-red-50 text-eif-text hover:text-red-600' : 'hover:bg-green-50 text-eif-text hover:text-green-600'}`}>
                        {u.ativo ? (
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
                          </svg>
                        ) : (
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="border-t border-eif-cream-mid px-4 py-2 flex gap-4 text-xs text-eif-text flex-wrap">
                    <span>Raio: {u.raioMetros}m</span>
                    <span>{u.horasDia ?? 8}h/dia</span>
                    <span>{(['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'] as const).filter((_,i) => (u.diasSemana ?? [1,2,3,4,5]).includes(i)).join(', ')}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'coberturas' && (
          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-2xl shadow-sm p-4">
              <p className="text-sm font-semibold text-eif-dark mb-3">Nova Cobertura</p>
              <form onSubmit={handleNovaCobertura} className="flex flex-col gap-3">
                <select
                  value={cobCpf}
                  onChange={e => setCobCpf(e.target.value)}
                  required
                  className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                >
                  <option value="">Selecionar funcionário…</option>
                  {funcionarios.filter(f => f.ativo).map(f => (
                    <option key={f.cpf} value={f.cpf}>{f.nome}</option>
                  ))}
                </select>
                <select
                  value={cobUnidade}
                  onChange={e => setCobUnidade(e.target.value)}
                  required
                  className="border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40"
                >
                  <option value="">Unidade de cobertura…</option>
                  {unidades.map(u => (
                    <option key={u.id} value={u.id}>{u.nome}</option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input type="date" value={cobInicio} onChange={e => setCobInicio(e.target.value)} required
                    className="flex-1 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40" />
                  <input type="date" value={cobFim} onChange={e => setCobFim(e.target.value)} required
                    className="flex-1 border border-eif-cream-dark rounded-xl px-3 py-2.5 text-sm text-eif-dark focus:outline-none focus:ring-2 focus:ring-eif-red/40" />
                </div>
                <button
                  type="submit"
                  disabled={cobLoading}
                  className="bg-eif-red text-white rounded-xl py-3 text-sm font-semibold disabled:opacity-60"
                >
                  {cobLoading ? 'Salvando…' : 'Criar Cobertura'}
                </button>
                {cobMsg && (
                  <p className={`text-xs ${cobMsg.startsWith('Erro') ? 'text-red-600' : 'text-green-600'}`}>{cobMsg}</p>
                )}
              </form>
            </div>
          </div>
        )}
          </div>
        </div>
      </div>
    </div>
  );
}

