import React, { useEffect, useState } from 'react';
import api from '../../api';
import './acessos.css';

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const diaCurto = dia => dia.slice(8) + '/' + dia.slice(5, 7);
const mesCurto = mes => mes.slice(5) + '/' + mes.slice(0, 4);

function GraficoAcessos({ serie, mensal = false }) {
  const maximo = Math.max(1, ...serie.map(({ total }) => total));
  return <ol className="painel-acessos-grafico">
    {serie.map(({ periodo, total }) => <li key={periodo}>
      <time dateTime={periodo}>{mensal ? mesCurto(periodo) : diaCurto(periodo)}</time>
      <span className="painel-acessos-trilho" aria-hidden="true"><span style={{ width: (total * 100 / maximo) + '%' }}/></span>
      <span>{numero.format(total)}</span>
    </li>)}
  </ol>;
}

export default function Acessos() {
  const [dias, setDias] = useState('7');
  const [consulta, setConsulta] = useState(null);
  const [tentar, setTentar] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function atualizar() {
      try {
        const { data } = await api.get('/admin/acessos', { params: { dias }, signal: controller.signal });
        if (!controller.signal.aborted) setConsulta({ dias, data });
      } catch {
        if (!controller.signal.aborted) setConsulta(atual => ({ dias, data: atual?.dias === dias ? atual.data : null, erro: true }));
      }
    }
    atualizar();
    const intervalo = setInterval(() => { if (document.visibilityState === 'visible') atualizar(); }, 30_000);
    return () => { controller.abort(); clearInterval(intervalo); };
  }, [dias, tentar]);

  const resumo = consulta?.dias === dias ? consulta.data : null;
  const erro = consulta?.dias === dias && consulta.erro;
  const historico = resumo?.inscricoesHistoricas;

  return <section className="admin-card painel-acessos" aria-labelledby="painel-acessos-titulo">
    <div className="painel-linha painel-linha-entre">
      <h3 id="painel-acessos-titulo">Acessos ao site</h3>
      <label className="campo-painel">Período
        <select value={dias} onChange={e => setDias(e.target.value)}>
          <option value="1">Hoje</option>
          <option value="7">Últimos 7 dias</option>
          <option value="14">Últimos 14 dias</option>
          <option value="30">Últimos 30 dias</option>
          <option value="365">Últimos 365 dias</option>
        </select>
      </label>
    </div>
    {!resumo && !erro && <p role="status">Consultando acessos…</p>}
    {erro && <div className="painel-linha" role="status">
      <span>Não foi possível atualizar os acessos.</span>
      <button type="button" className="painel-secundario" onClick={() => setTentar(n => n + 1)}>Tentar novamente</button>
    </div>}
    {resumo && <>
      <dl className="painel-acessos-totais">
        {[
          ['Online agora', resumo.online],
          ['Hoje', resumo.hoje],
          ['Únicos no período', resumo.unicos],
          ['Média por dia', resumo.media],
          ['Visitas no período', resumo.visitas]
        ].map(([rotulo, valor]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{numero.format(valor)}</dd></div>)}
      </dl>
      <h4>Visitantes por {resumo.agrupamento === 'mes' ? 'mês' : 'dia'}</h4>
      <GraficoAcessos serie={resumo.serie.map(({ periodo, visitantes }) => ({ periodo, total: visitantes }))}
        mensal={resumo.agrupamento === 'mes'}/>
      <p className="painel-acessos-nota">{resumo.inicioColeta ? 'Coleta de visitas desde ' + diaCurto(resumo.inicioColeta) + '/' + resumo.inicioColeta.slice(0, 4) + '. ' : 'Aguardando o primeiro acesso registrado. '}Online usa sinais dos últimos dois minutos. Visitas no período somam um acesso por navegador em cada dia.</p>
      {historico && <div className="painel-acessos-historico">
        <h4>Inscrições confirmadas · 29/11 a 02/12</h4>
        <p><strong>{numero.format(historico.total)}</strong> alunos no período</p>
        <GraficoAcessos serie={historico.serie}/>
        <p className="painel-acessos-nota">Histórico pelas datas gravadas nas inscrições até 02/12 às 23h59, horário de Pernambuco.</p>
      </div>}
    </>}
  </section>;
}
