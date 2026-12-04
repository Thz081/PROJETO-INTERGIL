export const generoWo = { F: 'Feminino', M: 'Masculino', X: 'Misto ou aberto' };

export async function baixarRelatorioWo(salas) {
  const XLSX = await import('xlsx');
  const livro = XLSX.utils.book_new();
  function adicionar(nome, cabecalho, linhas, larguras) {
    const aba = XLSX.utils.aoa_to_sheet([cabecalho, ...linhas]);
    aba['!cols'] = larguras.map(wch => ({ wch }));
    if (linhas.length) aba['!autofilter'] = { ref: aba['!ref'] };
    XLSX.utils.book_append_sheet(livro, aba, nome);
  }
  adicionar('Resumo por turma', ['Turma', 'Sala', 'Equipe incompleta', 'Sem inscritos', 'Mínimo a confirmar', 'Inscrições sem par'],
    salas.map(sala => [
      sala.turma, sala.nome,
      ...['Equipe incompleta', 'Sem inscritos', 'Mínimo a confirmar']
        .map(situacao => sala.pendencias.filter(item => item.situacao === situacao).length),
      sala.pendencias.reduce((soma, item) => soma + (item.inscritosSemPar ?? 0), 0)
    ]), [14, 22, 22, 18, 23, 20]);
  adicionar('Pendências por formato',
    ['Turma', 'Sala', 'Modalidade', 'Formato', 'Participação', 'Inscritos', 'Mínimo', 'Faltam', 'Duplas completas', 'Sem par', 'Situação'],
    salas.flatMap(sala => sala.pendencias.map(item => [
      sala.turma, sala.nome, item.modalidade, item.formato, generoWo[item.genero],
      item.inscritos, item.minimo, item.faltam, item.duplasCompletas, item.inscritosSemPar, item.situacao
    ])), [14, 20, 30, 33, 20, 11, 11, 10, 19, 12, 23]);
  XLSX.writeFile(livro, 'Intergil_2026_Pendencias_WO.xlsx');
}
