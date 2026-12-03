import React, { useState } from 'react';
import { FaFileExcel } from 'react-icons/fa';
import api from '../../api';

const relatorios = [
  { rota: 'editais-pendentes', nome: 'Editais', vazia: 'Todos os editais estão publicados.' },
  { rota: 'chaveamentos-pendentes', nome: 'Chaveamentos', vazia: 'Todos os chaveamentos estão publicados.' }
];

export default function DocumentosPendentes() {
  const [exportando, setExportando] = useState('');
  const [retorno, setRetorno] = useState(null);

  async function baixar({ rota, nome, vazia }) {
    setExportando(rota);
    setRetorno(null);
    try {
      const { data } = await api.get('/admin/modalidades/' + rota);
      if (!data.length) {
        setRetorno({ mensagem: vazia });
        return;
      }

      const XLSX = await import('xlsx');
      const livro = XLSX.utils.book_new();
      const linhas = data.flatMap(item => item.formatos.map(formato => ({
        Categoria: item.categoria,
        Modalidade: item.modalidade,
        'Formato pendente': formato.nome,
        'Monitores responsáveis': formato.monitores.join(', ') || 'Sem monitor atribuído'
      })));
      const aba = XLSX.utils.json_to_sheet(linhas);
      aba['!cols'] = [28, 34, 32, 82].map(wch => ({ wch }));
      aba['!autofilter'] = { ref: aba['!ref'] };
      XLSX.utils.book_append_sheet(livro, aba, nome + ' pendentes');
      XLSX.writeFile(livro, `Intergil_2026_${nome}_pendentes.xlsx`);
      setRetorno({ mensagem: `${nome}: modalidades com pendências: ${data.length}. Formatos pendentes: ${linhas.length}.` });
    } catch {
      setRetorno({ erro: 'Não foi possível baixar o relatório. Tente novamente.' });
    } finally {
      setExportando('');
    }
  }

  return <section className="admin-card" aria-labelledby="documentos-pendentes">
    <div className="painel-linha painel-linha-entre">
      <div>
        <h3 id="documentos-pendentes">Acompanhamento de editais e chaveamentos</h3>
        <p>Baixe as pendências por modalidade e formato, com os monitores responsáveis.</p>
      </div>
      <div className="painel-linha">
        {relatorios.map(relatorio => <button type="button" key={relatorio.rota} className="painel-secundario"
          onClick={() => baixar(relatorio)} disabled={Boolean(exportando)}>
          <FaFileExcel aria-hidden="true"/> {exportando === relatorio.rota
            ? 'Consultando…' : 'Baixar ' + relatorio.nome.toLowerCase() + ' pendentes'}
        </button>)}
      </div>
    </div>
    {retorno?.mensagem && <p role="status">{retorno.mensagem}</p>}
    {retorno?.erro && <p role="alert" className="painel-retorno erro">{retorno.erro}</p>}
  </section>;
}
