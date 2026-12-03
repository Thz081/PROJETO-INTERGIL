const cabecalho = ['Formato', 'Turma', 'Aluno', 'Participação'];

export async function exportarLista(tipo, { modalidade, formatos, linhas }) {
  const descricao = [modalidade, formatos.length === 1 ? formatos[0] : 'Todos os formatos'].join(' · ');
  const nome = descricao.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/×/g, 'x')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/g, '');
  const arquivo = 'intergil-2026-inscritos-' + nome;
  const linhasTabela = linhas.map(({ formato, turma, aluno, reserva }) => [formato, turma || '', aluno, reserva ? 'Reserva' : 'Inscrito']);

  if (tipo === 'xls') {
    const XLSX = await import('xlsx');
    const livro = XLSX.utils.book_new();
    const aba = XLSX.utils.aoa_to_sheet([cabecalho, ...linhasTabela]);
    aba['!cols'] = [33, 16, 58, 16].map(wch => ({ wch }));
    aba['!autofilter'] = { ref: aba['!ref'] };
    XLSX.utils.book_append_sheet(livro, aba, 'Inscritos');
    XLSX.writeFile(livro, arquivo + '.xls', { bookType: 'biff8' });
    return;
  }

  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF();
  autoTable(doc, {
    head: [cabecalho],
    body: linhasTabela,
    headStyles: { fillColor: [22, 27, 45] },
    alternateRowStyles: { fillColor: [249, 243, 229] },
    columnStyles: { 0: { cellWidth: 48 }, 1: { cellWidth: 25 } },
    rowPageBreak: 'avoid',
    margin: { top: 41, left: 14, right: 14, bottom: 17 },
    willDrawPage: () => {
      doc.setTextColor(22, 27, 45).setFontSize(17).text('Intergil 2026 · Lista de inscritos', 14, 17);
      doc.setFontSize(10).text(doc.splitTextToSize(descricao, 182), 14, 25);
      doc.text(`${linhas.length} inscrições`, 14, 36);
    },
    didDrawPage: ({ pageNumber }) => {
      doc.setFontSize(9).setTextColor(80).text(`Página ${pageNumber}`, 14, 286);
    }
  });
  doc.save(arquivo + '.pdf');
}
