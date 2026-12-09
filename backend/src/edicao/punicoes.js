const niveis = [
  { chave: 'leve', nome: 'Leve' },
  { chave: 'moderada', nome: 'Moderada' },
  { chave: 'grave', nome: 'Grave' },
  { chave: 'gravissima', nome: 'Gravíssima' }
];
const chaves = niveis.map(nivel => nivel.chave);
const modos = ['nivel', 'fixo'];
const limiteValor = 1_000_000;
const limiteQuantidade = 100;

const valorValido = valor => Number.isSafeInteger(valor) && valor >= 0 && valor <= limiteValor;

function valoresAtuais(config) {
  const salvos = config?.valoresPunicao || {};
  return Object.fromEntries(chaves.map(chave => [chave, valorValido(salvos[chave]) ? salvos[chave] : 0]));
}

// Aceita um objeto parcial: os níveis ausentes mantêm o valor atual.
function validarValores(novos, atuais) {
  if (!novos || typeof novos !== 'object' || Array.isArray(novos)) return null;
  const extras = Object.keys(novos).filter(chave => !chaves.includes(chave));
  if (extras.length) return null;
  const resultado = { ...atuais };
  for (const [chave, valor] of Object.entries(novos)) {
    if (!valorValido(valor)) return null;
    resultado[chave] = valor;
  }
  return resultado;
}

function validarQuantidades(quantidades) {
  if (!quantidades || typeof quantidades !== 'object' || Array.isArray(quantidades)) return null;
  if (Object.keys(quantidades).some(chave => !chaves.includes(chave))) return null;
  const lista = [];
  for (const chave of chaves) {
    const quantidade = quantidades[chave] ?? 0;
    if (!Number.isSafeInteger(quantidade) || quantidade < 0 || quantidade > limiteQuantidade) return null;
    if (quantidade) lista.push({ nivel: chave, quantidade });
  }
  return lista.length ? lista : null;
}

function valorUnitario(punicao, valores) {
  return punicao.modo === 'fixo' ? punicao.valorUnitario : valores[punicao.nivel];
}

function descontoDe(punicao, valores) {
  return punicao.quantidade * valorUnitario(punicao, valores);
}

const nomeNivel = chave => niveis.find(nivel => nivel.chave === chave)?.nome || chave;

function resumir(itens) {
  return itens.map(({ nivel, quantidade }) => `${quantidade} ${nomeNivel(nivel).toLowerCase()}`).join(', ');
}

module.exports = { niveis, chaves, modos, limiteValor, limiteQuantidade, valoresAtuais, validarValores,
  validarQuantidades, valorUnitario, descontoDe, nomeNivel, resumir };
