import React, { useState } from 'react';
import { FaFileExcel } from 'react-icons/fa';
import api from '../../api';

export default function EditaisPendentes() {
  const [exportando, setExportando] = useState(false);
  const [retorno, setRetorno] = useState(null);

  async function baixar() {
    setExportando(true);
    setRetorno(null);
    try {
      const { data } = await api.get('/admin/modalidades/editais-pendentes');
      if (!data.length) {
        setRetorno({ mensagem: 'Todos os editais estão publicados.' });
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
      XLSX.utils.book_append_sheet(livro, aba, 'Editais pendentes');
      XLSX.writeFile(livro, 'Intergil_2026_Editais_pendentes.xlsx');
      setRetorno({ mensagem: `Modalidades com pendências: ${data.length}. Formatos pendentes: ${linhas.length}.` });
    } catch {
      setRetorno({ erro: 'Não foi possível baixar o relatório. Tente novamente.' });
    } finally {
      setExportando(false);
    }
  }

  return <section className="admin-card" aria-labelledby="editais-pendentes">
    <div className="painel-linha painel-linha-entre">
      <div>
        <h3 id="editais-pendentes">Acompanhamento de editais</h3>
        <p>Baixe as pendências por modalidade e formato, com os monitores responsáveis.</p>
      </div>
      <button type="button" className="painel-secundario" onClick={baixar} disabled={exportando}>
        <FaFileExcel aria-hidden="true"/> {exportando ? 'Consultando editais…' : 'Baixar Excel de pendências'}
      </button>
    </div>
    {retorno?.mensagem && <p role="status">{retorno.mensagem}</p>}
    {retorno?.erro && <p role="alert" className="painel-retorno erro">{retorno.erro}</p>}
  </section>;
}
