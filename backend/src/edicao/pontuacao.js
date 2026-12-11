const { chaveTurma } = require('./regras');

const pontosPorLugar = [500, 300, 100];
const chaveGeral = 'geral';
const vencedorasTaca = new Set(['1ADS', '3ADS', '2BDS']);
const semCamisa = new Set(['3ADS', '2BDS']);

function formatosDePodio(modalidade) {
  if (modalidade.slug === 'kata') {
    // O pódio já publicado e seus pontos usam a chave Karatê.
    return [{ chave: 'Karatê', nome: 'Geral', geral: true }];
  }
  if (modalidade.slug === 'cubo-magico') {
    return [
      { chave: chaveGeral, nome: 'Iniciante' },
      { chave: 'Intermediário', nome: 'Intermediário' }
    ];
  }
  const opcoes = modalidade.submodalidades || [];
  const futmesa = modalidade.slug === 'futmesa' && opcoes.some(opcao => opcao.nome === 'Individual');
  if (!futmesa && opcoes.length < 2) return [{ chave: chaveGeral, nome: 'Geral', geral: true }];
  return opcoes.flatMap(({ nome, isPrincipal }) => {
    const formato = { chave: nome, nome, principal: isPrincipal === true };
    if (!futmesa || nome !== 'Individual') return [formato];
    // A chave antiga já é usada pelo pódio masculino e por seus lançamentos no ranking.
    return [
      { ...formato, nome: 'Individual · Masculino' },
      { ...formato, chave: 'Individual · Feminino', nome: 'Individual · Feminino' }
    ];
  })
    .sort((a, b) => Number(b.principal) - Number(a.principal));
}

function movimentosIniciais(sala) {
  const turma = chaveTurma(sala.turma);
  const movimentos = [];
  if (sala.pontos) movimentos.push({ motivo: 'Saldo anterior ao registro de motivos', pontos: sala.pontos });
  if (vencedorasTaca.has(turma)) movimentos.push({ motivo: 'Taça das Casas 2026.2', pontos: 500 });
  if (!semCamisa.has(turma)) movimentos.push({ motivo: 'Entrega da camisa do Intergil', pontos: 300 });
  if (turma === '3BDS') movimentos.push({ motivo: 'Evento de vôlei', pontos: 500 });
  return movimentos;
}

module.exports = { pontosPorLugar, formatosDePodio, chaveGeral, movimentosIniciais };
