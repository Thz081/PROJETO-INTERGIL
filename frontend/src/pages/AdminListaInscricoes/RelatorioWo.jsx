import React, { useEffect, useState } from 'react';
import { FaFileExcel } from 'react-icons/fa';
import api from '../../api';
import { baixarRelatorioWo, generoWo } from './relatorio-wo';

export default function RelatorioWo() {
  const [relatorio, setRelatorio] = useState(null);
  const [turma, setTurma] = useState('');
  const [genero, setGenero] = useState('');
  const [situacao, setSituacao] = useState('Equipe incompleta');
  const [erro, setErro] = useState('');
  const [tentativa, tentar] = useState(0);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/admin/inscricoes/relatorio-wo', { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setRelatorio(data); })
      .catch(() => { if (!controller.signal.aborted) setErro('Não foi possível consultar a composição das equipes.'); });
    return () => controller.abort();
  }, [tentativa]);

  const selecionar = salas => salas.filter(sala => !turma || sala.chave === turma)
    .map(sala => ({ ...sala, pendencias: sala.pendencias.filter(item =>
      (!genero || item.genero === genero) && (!situacao || item.situacao === situacao)) }));
  const selecionadas = selecionar(relatorio || []);
  const pendencias = selecionadas.flatMap(sala => sala.pendencias);
  const total = pendencias.length;
  const semPar = pendencias.reduce((soma, item) => soma + (item.inscritosSemPar ?? 0), 0);

  async function baixar() {
    setExportando(true);
    setErro('');
    try {
      const { data } = await api.get('/admin/inscricoes/relatorio-wo');
      setRelatorio(data);
      await baixarRelatorioWo(selecionar(data));
    } catch {
      setErro('Não foi possível baixar a planilha. Tente novamente.');
    } finally {
      setExportando(false);
    }
  }

  return <section className="admin-card" aria-labelledby="lista-wo">
    <h3 id="lista-wo">W.O. por falta de jogadores</h3>
    <p>Confira equipes abaixo do mínimo e inscrições sem par. As duplas completas seguem aptas. A organização confirma os W.O. de cada partida.</p>
    {!relatorio && !erro && <p role="status">Consultando inscrições…</p>}
    {erro && <p role="alert" className="painel-retorno erro">{erro}{!relatorio &&
      <button className="painel-secundario" type="button" onClick={() => { setErro(''); tentar(n => n + 1); }}>Tentar novamente</button>}
    </p>}
    {relatorio && <>
      <div className="painel-grade">
        <label className="campo-painel">Turma
          <select value={turma} onChange={e => setTurma(e.target.value)}>
            <option value="">Todas as turmas do relatório</option>
            {relatorio.map(sala => <option key={sala.chave} value={sala.chave}>{sala.turma} · {sala.nome}</option>)}
          </select>
        </label>
        <label className="campo-painel">Participação
          <select value={genero} onChange={e => setGenero(e.target.value)}>
            <option value="">Todos os formatos</option>
            {Object.entries(generoWo).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
          </select>
        </label>
        <label className="campo-painel">Situação
          <select value={situacao} onChange={e => setSituacao(e.target.value)}>
            <option value="">Todas as pendências</option>
            <option>Equipe incompleta</option><option>Sem inscritos</option><option>Mínimo a confirmar</option>
          </select>
        </label>
      </div>
      <div className="painel-linha painel-linha-entre lista-gestao-exportacao">
        <small aria-live="polite">{total} {total === 1 ? 'pendência' : 'pendências'} em {selecionadas.length} {selecionadas.length === 1 ? 'turma' : 'turmas'} na seleção
          {semPar > 0 && ` · ${semPar} ${semPar === 1 ? 'inscrição sem par' : 'inscrições sem par'}`}</small>
        <button type="button" className="painel-secundario" disabled={exportando || !selecionadas.length} onClick={baixar}>
          <FaFileExcel aria-hidden="true"/> {exportando ? 'Gerando Excel…' : 'Baixar Excel de W.O.'}
        </button>
      </div>
      <details>
        <summary>Ver pendências por turma</summary>
        <div className="lista-gestao-turmas">
          {selecionadas.map(sala => <details className="lista-gestao-turma" key={sala.chave}>
            <summary>{sala.turma} · {sala.nome} ({sala.pendencias.length})</summary>
            {!sala.pendencias.length ? <p>Sem pendências nesta seleção.</p> :
              <div className="painel-tabela-scroll" role="region" aria-label={`Pendências de ${sala.turma}`} tabIndex={0}>
                <table className="lista-gestao-tabela">
                  <thead><tr><th>Modalidade</th><th>Formato</th><th>Inscritos</th><th>Mínimo</th><th>Faltam</th><th>Duplas completas</th><th>Sem par</th><th>Situação</th></tr></thead>
                  <tbody>{sala.pendencias.map(item => <tr key={item.modalidade + item.formato}>
                    <th scope="row">{item.modalidade}</th><td>{item.formato}</td><td>{item.inscritos}</td>
                    <td>{item.minimo ?? '—'}</td><td>{item.faltam ?? '—'}</td>
                    <td>{item.duplasCompletas ?? '—'}</td><td>{item.inscritosSemPar ?? '—'}</td><td>{item.situacao}</td>
                  </tr>)}</tbody>
                </table>
              </div>}
          </details>)}
        </div>
      </details>
    </>}
  </section>;
}
