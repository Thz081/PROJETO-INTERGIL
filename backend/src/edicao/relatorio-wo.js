const { chaveTurma } = require('./regras');

const ordem = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
const minimos = {
  futsal: 5, quadrado: 2, futmesa: { individual: 1, dupla: 2 },
  volei: 6, voleimesa: 2, 'volei-quase-de-praia': 2,
  basquete: { '5x5': 5, '3x3': 3 }, queimado: 10,
  'ping-pong': 1, badminton: 2, bocha: 1,
  corrida: { '100 m': 1, '200 m': 1, revezamento: 4 },
  'arremesso-de-peso': 1, calistenia: 1, kata: 1,
  uno: 1, dama: 1, domino: 2, xadrez: 1, 'cubo-magico': 1, sudoku: 1,
  'just-dance': 1, 'street-fight': 1, 'mobile-legends': 5,
  'free-fire': { 'mapa aberto': 4, '4x4': 4, x1: 1 }, fifa: { x1: 1, x2: 2 }, rpg: { 'rpg de mesa': 5, 'card game': 1, cosplay: 1, pvp: 2 }
};

const duplasPorModalidade = new Set(['quadrado', 'voleimesa', 'volei-quase-de-praia', 'badminton', 'domino']);

function usaDuplas(slug, nome) {
  return duplasPorModalidade.has(slug) || (slug === 'futmesa' && nome.startsWith('dupla')) ||
    (slug === 'fifa' && nome === 'x2') || (slug === 'rpg' && nome === 'pvp');
}

function minimoDoFormato(slug, formato) {
  const regra = minimos[slug];
  if (Number.isInteger(regra)) return regra;
  const nome = formato.toLowerCase().replace(/×/g, 'x');
  return Object.entries(regra || {}).find(([prefixo]) => nome.startsWith(prefixo))?.[1] ?? null;
}

function gerarRelatorioWo(salas, modalidades, inscricoes) {
  const turmas = salas.map(sala => ({ nome: sala.nome, turma: sala.turma, chave: chaveTurma(sala.turma) }))
    .filter(sala => sala.chave)
    .sort((a, b) => ordem.compare(a.turma, b.turma));
  const contagens = new Map(turmas.map(sala => [sala.chave, new Map()]));
  for (const inscricao of inscricoes) {
    if (!inscricao.aluno) continue;
    const contagem = contagens.get(chaveTurma(inscricao.turmaOrigem || inscricao.aluno.turma));
    if (!contagem) continue;
    for (const codigo of new Set(inscricao.modalidades)) {
      contagem.set(codigo, (contagem.get(codigo) || 0) + 1);
    }
  }
  const formatos = modalidades.flatMap(modalidade => {
    const subs = modalidade.submodalidades?.length ? modalidade.submodalidades : [{ nome: 'Geral' }];
    return subs.flatMap((sub, indice) => sub.inscricao === false ? [] : [{
      codigo: modalidade.submodalidades?.length ? modalidade._id + '-' + indice : String(modalidade._id),
      modalidade: modalidade.nome, formato: sub.nome, genero: sub.genero || 'X',
      minimo: minimoDoFormato(modalidade.slug, sub.nome),
      duplas: usaDuplas(modalidade.slug, sub.nome.toLowerCase())
    }]);
  }).sort((a, b) => ordem.compare(a.modalidade, b.modalidade) || ordem.compare(a.formato, b.formato));
  return turmas.map(({ nome, turma, chave }) => ({
    nome, turma, chave,
    pendencias: formatos.flatMap(({ codigo, minimo, duplas, ...formato }) => {
      const inscritos = contagens.get(chave).get(codigo) || 0;
      const semPar = duplas ? inscritos % 2 : 0;
      if (minimo !== null && inscritos >= minimo && !semPar) return [];
      const faltam = minimo === null ? null : Math.max(minimo - inscritos, semPar);
      return [{
        ...formato, inscritos, minimo, faltam,
        ...(duplas && { duplasCompletas: Math.floor(inscritos / 2), inscritosSemPar: semPar }),
        situacao: minimo === null ? 'Mínimo a confirmar' : inscritos ? 'Equipe incompleta' : 'Sem inscritos'
      }];
    })
  }));
}

module.exports = { gerarRelatorioWo };
