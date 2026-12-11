const ordenacao = new Intl.Collator('pt-BR', { sensitivity: 'base' });
const publicado = valor => typeof valor === 'string' && valor.trim() !== '' && valor.trim() !== '#';

const camposDocumento = {
  edital: { geral: 'linkEdital', formato: 'edital' },
  chaveamento: { geral: 'linkChaveamento', formato: 'chaveamento' }
};

function listarDocumentosPendentes(modalidades, monitores, tipo) {
  const campos = camposDocumento[tipo];
  const responsaveis = new Map();
  const porSlug = new Map(modalidades.map(modalidade => [modalidade.slug, modalidade._id]));
  for (const monitor of monitores) {
    if (monitor.todasModalidades || monitor.matricula === '3711533') continue;
    const legado = monitor.modalidadeId;
    const ids = monitor.modalidadesIds ?? (legado ? [porSlug.get(legado) ?? Number(legado)] : []);
    for (const id of new Set(ids.slice(0, 3))) {
      const lista = responsaveis.get(id) || [];
      lista.push({
        nome: monitor.nome,
        formatos: monitor.restricoesFormato?.find(item => item.modalidadeId === id)?.formatos
      });
      responsaveis.set(id, lista);
    }
  }

  return modalidades.flatMap(modalidade => {
    if (publicado(modalidade[campos.geral])) return [];
    const formatos = modalidade.submodalidades || [];
    const faltam = formatos.length
      ? formatos.flatMap(formato => {
        if (tipo === 'chaveamento' && formato.chaveamentosPorGenero) {
          return [['M', 'Masculino'], ['F', 'Feminino']]
            .filter(([genero]) => !publicado(formato.chaveamentosPorGenero[genero]))
            .map(([, nome]) => ({ nome: formato.nome + ' · ' + nome, formatoBase: formato.nome }));
        }
        return publicado(formato[campos.formato]) ? [] : [{ nome: formato.nome, formatoBase: formato.nome }];
      })
      : [{ nome: 'Geral', formatoBase: 'Geral' }];
    if (!faltam.length) return [];
    const monitoresDaModalidade = responsaveis.get(modalidade._id) || [];
    return [{
      modalidade: modalidade.nome,
      categoria: modalidade.categoria || 'Outras modalidades',
      formatos: faltam.map(({ nome, formatoBase }) => ({
        nome,
        monitores: [...new Set(monitoresDaModalidade
          .filter(monitor => !monitor.formatos || monitor.formatos.includes(formatoBase))
          .map(monitor => monitor.nome))].sort(ordenacao.compare)
      }))
    }];
  }).sort((a, b) => ordenacao.compare(a.categoria, b.categoria) || ordenacao.compare(a.modalidade, b.modalidade));
}

module.exports = { camposDocumento, listarDocumentosPendentes };
