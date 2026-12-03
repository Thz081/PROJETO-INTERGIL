const liberaListasEm = '2026-12-03T07:30:00-03:00';
const ordenacao = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

const listasLiberadas = (agora = Date.now()) => agora >= Date.parse(liberaListasEm);

function formatosAutorizados(modalidade, permitidos) {
  const id = String(modalidade._id);
  const formatos = modalidade.submodalidades?.length
    ? modalidade.submodalidades.map(({ nome }, indice) => ({ codigo: id + '-' + indice, nome }))
    : [{ codigo: id, nome: 'Geral' }];
  return permitidos ? formatos.filter(formato => permitidos.includes(formato.nome)) : formatos;
}

function linhasDeInscritos(inscricoes, formatos) {
  const porCodigo = new Map(formatos.map(({ codigo, nome }) => [codigo, nome]));
  return inscricoes.flatMap(({ aluno, turmaOrigem, modalidades, formatosReserva = [] }) => {
    if (!aluno) return [];
    return [...new Set([...modalidades, ...formatosReserva])].filter(codigo => porCodigo.has(codigo)).map(codigo => ({
      aluno: aluno.nome,
      turma: turmaOrigem || aluno.turma,
      formato: porCodigo.get(codigo),
      ...(formatosReserva.includes(codigo) ? { reserva: true } : {})
    }));
  }).sort((a, b) => ordenacao.compare(a.formato, b.formato) || ordenacao.compare(a.turma, b.turma) ||
    ordenacao.compare(a.aluno, b.aluno));
}

module.exports = { liberaListasEm, listasLiberadas, formatosAutorizados, linhasDeInscritos };
