import React, { useEffect, useState } from 'react';
import api from '../../api';
import './acessos.css';

const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const diaCurto = dia => dia.slice(8) + '/' + dia.slice(5, 7);
const mesCurto = mes => mes.slice(5) + '/' + mes.slice(0, 4);
const dataCurta = dia => diaCurto(dia) + '/' + dia.slice(2, 4);

function GraficoAcessos({ serie, mensal }) {
  const maximo = Math.max(1, ...serie.map(({ acessos, inscricoes }) => acessos + inscricoes));
  return <ol className="painel-acessos-grafico">
    {serie.map(({ periodo, acessos, inscricoes }) => <li key={periodo}>
      <time dateTime={periodo}>{mensal ? mesCurto(periodo) : diaCurto(periodo)}</time>
      <span className="painel-acessos-trilho" aria-hidden="true">
        <span className="painel-acessos-inscricoes" style={{ width: (inscricoes * 100 / maximo) + '%' }}/>
        <span style={{ width: (acessos * 100 / maximo) + '%' }}/>
      </span>
      <span title={numero.format(inscricoes) + ' inscrições e ' + numero.format(acessos) + ' acessos medidos'}
        aria-label={numero.format(inscricoes) + ' inscrições e ' + numero.format(acessos) + ' acessos medidos'}>
        {numero.format(acessos + inscricoes)}
      </span>
    </li>)}
  </ol>;
}

export default function Acessos() {
  const [dias, setDias] = useState('evento');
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
  const atividade = resumo?.atividade;

  return <section className="admin-card painel-acessos" aria-labelledby="painel-acessos-titulo">
    <div className="painel-linha painel-linha-entre">
      <h3 id="painel-acessos-titulo">Acessos ao site</h3>
      <label className="campo-painel">Período
        <select value={dias} onChange={e => setDias(e.target.value)}>
          <option value="evento">Desde 29/11</option>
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
    {resumo && atividade && <>
      <dl className="painel-acessos-totais">
        {[
          ['Online agora', resumo.online],
          ['Hoje', resumo.hoje],
          ['Navegadores únicos', resumo.unicos],
          ['Média por dia', atividade.media],
          ['Atividade no período', atividade.total]
        ].map(([rotulo, valor]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{numero.format(valor)}</dd></div>)}
      </dl>
      <h4>Atividade por {resumo.agrupamento === 'mes' ? 'mês' : 'dia'}</h4>
      <ul className="painel-acessos-legenda">
        {atividade.inscricoes > 0 && <li><span className="painel-acessos-inscricoes" aria-hidden="true"/>
          {numero.format(atividade.inscricoes)} inscrições até 02/12</li>}
        <li><span aria-hidden="true"/>{numero.format(atividade.acessos)} acessos medidos</li>
      </ul>
      <GraficoAcessos serie={atividade.serie} mensal={resumo.agrupamento === 'mes'}/>
      <p className="painel-acessos-nota">Histórico de acessos desde {dataCurta(atividade.inicio)}. O período inicial usa as datas gravadas nas inscrições.
        {resumo.inicioColeta && ' A medição por navegador começou em ' + dataCurta(resumo.inicioColeta) + ' e conta um acesso por navegador a cada dia.'}</p>
    </>}
  </section>;
}
