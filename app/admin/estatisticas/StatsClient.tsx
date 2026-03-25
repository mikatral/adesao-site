'use client';

import { useEffect, useState } from 'react';

type StatsPayload = {
  dashboard: {
    vendasHoje: number;
    vendasSemana: number;
    vendasMes: number;
    vendasAno: number;
    totalVidasMes: number;
    mediaVidasPorAdesao: number;
    mediaVidasPorCnpj: number;
    adesoesPendentes: number;
    adesoesConcluidasHoje: number;
    cnpjMaiorVolumeMes: { cnpj: string; razaoSocial: string; vidas: number } | null;
  };
  statusCounts: Record<string, number>;
  periodTotals: {
    dia: { adesoes: number; vidas: number };
    semana: { adesoes: number; vidas: number };
    mes: { adesoes: number; vidas: number };
    ano: { adesoes: number; vidas: number };
  };
  trend: Array<{ date: string; adesoes: number; vidas: number }>;
};

export default function StatsClient() {
  const [data, setData] = useState<StatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/admin/stats', { cache: 'no-store' });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Falha ao carregar estatisticas.');
      }

      const payload = (await response.json()) as StatsPayload;
      setData(payload);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar estatisticas.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <p className="note">Carregando estatisticas...</p>;
  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="note">Sem dados.</p>;

  return (
    <div className="admin-stack">
      <section className="admin-cards-grid">
        <article className="admin-card"><h3>Vendas no dia</h3><strong>{data.dashboard.vendasHoje}</strong></article>
        <article className="admin-card"><h3>Vendas na semana</h3><strong>{data.dashboard.vendasSemana}</strong></article>
        <article className="admin-card"><h3>Vendas no mes</h3><strong>{data.dashboard.vendasMes}</strong></article>
        <article className="admin-card"><h3>Vendas no ano</h3><strong>{data.dashboard.vendasAno}</strong></article>
        <article className="admin-card"><h3>Vidas no mes</h3><strong>{data.dashboard.totalVidasMes}</strong></article>
        <article className="admin-card"><h3>Media vidas/adesao</h3><strong>{data.dashboard.mediaVidasPorAdesao}</strong></article>
        <article className="admin-card"><h3>Media vidas/CNPJ</h3><strong>{data.dashboard.mediaVidasPorCnpj}</strong></article>
        <article className="admin-card"><h3>Tarefas pendentes</h3><strong>{data.dashboard.adesoesPendentes}</strong></article>
        <article className="admin-card"><h3>Concluidas hoje</h3><strong>{data.dashboard.adesoesConcluidasHoje}</strong></article>
      </section>

      <section className="admin-card">
        <h2>CNPJ com maior volume no mes</h2>
        <p className="note">
          {data.dashboard.cnpjMaiorVolumeMes
            ? `${data.dashboard.cnpjMaiorVolumeMes.razaoSocial} (${data.dashboard.cnpjMaiorVolumeMes.cnpj}) - ${data.dashboard.cnpjMaiorVolumeMes.vidas} vidas`
            : 'Sem registros no mes atual.'}
        </p>
      </section>

      <section className="admin-card">
        <h2>Status operacional</h2>
        <div className="admin-filters-grid">
          <div><strong>Pendente:</strong> {data.statusCounts.pendente}</div>
          <div><strong>Em analise:</strong> {data.statusCounts.em_analise}</div>
          <div><strong>Aprovado:</strong> {data.statusCounts.aprovado}</div>
          <div><strong>E-mail enviado:</strong> {data.statusCounts.email_enviado}</div>
        </div>
      </section>

      <section className="admin-card">
        <h2>Comparativo por periodo</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Periodo</th>
                <th>Adesoes</th>
                <th>Vidas</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Dia</td><td>{data.periodTotals.dia.adesoes}</td><td>{data.periodTotals.dia.vidas}</td></tr>
              <tr><td>Semana</td><td>{data.periodTotals.semana.adesoes}</td><td>{data.periodTotals.semana.vidas}</td></tr>
              <tr><td>Mes</td><td>{data.periodTotals.mes.adesoes}</td><td>{data.periodTotals.mes.vidas}</td></tr>
              <tr><td>Ano</td><td>{data.periodTotals.ano.adesoes}</td><td>{data.periodTotals.ano.vidas}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-card">
        <h2>Tendencia dos ultimos 14 dias</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Adesoes</th>
                <th>Vidas</th>
              </tr>
            </thead>
            <tbody>
              {data.trend.map((item) => (
                <tr key={item.date}>
                  <td>{item.date}</td>
                  <td>{item.adesoes}</td>
                  <td>{item.vidas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
