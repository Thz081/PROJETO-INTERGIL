import React, { useEffect, useState } from 'react';
import { FaFileExcel, FaFilePdf } from 'react-icons/fa';
import api from '../../api';
import { exportarLista } from './exportar-lista';

export default function ListasInscritos() {
  const [estado, setEstado] = useState(null);
  const [consulta, setConsulta] = useState(0);
  const [modalidade, setModalidade] = useState('');
  const [formato, setFormato] = useState('');
  const [exportando, setExportando] = useState('');
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function consultar() {
      try {
        const { data } = await api.get('/monitor/listas-inscritos', { signal: controller.signal });
        if (controller.signal.aborted) return;
        setEstado(data);
        setModalidade(id => data.modalidades.some(item => String(item.id) === id)
          ? id : String(data.modalidades[0]?.id || ''));
        if (!data.liberada && data.modalidades.length) {
          const espera = Date.parse(data.liberaListasEm) - data.agora;
          timer = setTimeout(consultar, Math.max(250, Math.min(espera, 2_147_483_647)));
        }
      } catch {
        if (!controller.signal.aborted) setEstado({ falhou: true });
      }
    }
    consultar();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [consulta]);

  async function baixar(tipo) {
    setExportando(tipo);
    setErro('');
    setMensagem('');
    try {
      const { data } = await api.get('/monitor/listas-inscritos', {
        params: { modalidade, formato: formato || undefined }
      });
      if (data.linhas.length) await exportarLista(tipo, data);
      else setMensagem('Nenhuma inscrição encontrada para esta seleção.');
    } catch (falha) {
      setErro(falha.response?.data?.message || 'Não foi possível baixar a lista. Tente novamente.');
    } finally {
      setExportando('');
    }
  }

  const atual = estado?.modalidades?.find(item => String(item.id) === modalidade);

  return <section className="admin-card" aria-labelledby="listas-monitoria">
    <h3 id="listas-monitoria">Listas de inscritos</h3>
    {!estado && <p role="status">Consultando disponibilidade…</p>}
    {estado?.falhou && <div className="painel-linha">
      <p role="alert">Não foi possível consultar a disponibilidade das listas.</p>
      <button type="button" className="painel-secundario" onClick={() => { setEstado(null); setConsulta(n => n + 1); }}>Tentar novamente</button>
    </div>}
    {estado?.modalidades?.length === 0 && <p>Você ainda não tem modalidades atribuídas.</p>}
    {atual && <>
      {!estado.liberada && <p role="status">Downloads liberados em 3 de dezembro, às 7h30, no horário de Pernambuco.</p>}
      <div className="painel-grade">
        <label className="campo-painel">Modalidade
          <select value={modalidade} disabled={Boolean(exportando)} onChange={e => { setModalidade(e.target.value); setFormato(''); }}>
            {estado.modalidades.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </select>
        </label>
        <label className="campo-painel">Formato
          <select value={formato} disabled={Boolean(exportando)} onChange={e => setFormato(e.target.value)}>
            <option value="">Todos os formatos disponíveis</option>
            {atual.formatos.map(item => <option key={item.codigo} value={item.codigo}>{item.nome}</option>)}
          </select>
        </label>
      </div>
      <div className="painel-linha">
        <button type="button" className="painel-secundario" disabled={!estado.liberada || Boolean(exportando)} onClick={() => baixar('xls')}>
          <FaFileExcel aria-hidden="true"/> {exportando === 'xls' ? 'Gerando planilha…' : 'Baixar planilha (.xls)'}
        </button>
        <button type="button" className="painel-secundario" disabled={!estado.liberada || Boolean(exportando)} onClick={() => baixar('pdf')}>
          <FaFilePdf aria-hidden="true"/> {exportando === 'pdf' ? 'Gerando PDF…' : 'Baixar PDF'}
        </button>
      </div>
    </>}
    {erro && <p role="alert" className="painel-retorno erro">{erro}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
  </section>;
}
