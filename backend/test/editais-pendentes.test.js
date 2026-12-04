const test = require('node:test');
const assert = require('node:assert/strict');
const { listarDocumentosPendentes } = require('../src/edicao/documentos-pendentes');

test('edital geral cobre todos os formatos e editais individuais cobrem os seus formatos', () => {
  const formatos = [{ nome: 'Feminino', edital: '/arquivos/f.pdf' }, { nome: 'Masculino', edital: '#' }];
  const modalidades = [
    { _id: 1, nome: 'Futsal', linkEdital: '/arquivos/geral.pdf', submodalidades: formatos },
    { _id: 2, nome: 'Badminton', submodalidades: formatos.map(f => ({ ...f, edital: '/arquivos/b.pdf' })) },
    { _id: 3, nome: 'Vôlei', submodalidades: formatos },
    { _id: 4, nome: 'Dama', slug: 'dama' }
  ];
  const monitores = [
    { nome: 'Só feminino', modalidadesIds: [3], restricoesFormato: [{ modalidadeId: 3, formatos: ['Feminino'] }] },
    { nome: 'Só masculino', modalidadesIds: [3], restricoesFormato: [{ modalidadeId: 3, formatos: ['Masculino'] }] },
    { nome: 'Acesso integral', todasModalidades: true, modalidadesIds: [3] },
    { nome: 'Tacyo', matricula: '3711533', modalidadesIds: [3] },
    { nome: 'Monitor legado', modalidadeId: 'dama' }
  ];
  assert.deepEqual(listarDocumentosPendentes(modalidades, monitores, 'edital').map(({ modalidade, formatos }) => ({ modalidade, formatos })), [
    { modalidade: 'Dama', formatos: [{ nome: 'Geral', monitores: ['Monitor legado'] }] },
    { modalidade: 'Vôlei', formatos: [{ nome: 'Masculino', monitores: ['Só masculino'] }] }
  ]);
});


test('chaveamentos usam seus próprios campos e respeitam a atribuição por formato', () => {
  const modalidades = [
    { _id: 1, nome: 'Futsal', linkEdital: '/edital.pdf', submodalidades: [
      { nome: 'Feminino', chaveamento: 'https://example.com/chaves-f' },
      { nome: 'Masculino', edital: '/edital-m.pdf', chaveamento: ' # ' }
    ] },
    { _id: 2, nome: 'Badminton', linkChaveamento: '/chaves-geral.pdf', submodalidades: [
      { nome: 'Feminino', chaveamento: '#' }, { nome: 'Masculino' }
    ] }
  ];
  const monitores = [
    { nome: 'Monitor masculino', modalidadesIds: [1], restricoesFormato: [{ modalidadeId: 1, formatos: ['Masculino'] }] },
    { nome: 'Monitora feminina', modalidadesIds: [1], restricoesFormato: [{ modalidadeId: 1, formatos: ['Feminino'] }] },
    { nome: 'Conta global', matricula: '3711533', modalidadesIds: [1], todasModalidades: true }
  ];
  assert.deepEqual(listarDocumentosPendentes(modalidades, monitores, 'chaveamento'), [{
    modalidade: 'Futsal', categoria: 'Outras modalidades', formatos: [{ nome: 'Masculino', monitores: ['Monitor masculino'] }]
  }]);
});

test('a pendência de chaveamento Futmesa individual distingue os dois anexos e preserva a monitoria', () => {
  const modalidades = [{ _id: 103, nome: 'Futmesa', submodalidades: [{
    nome: 'Individual', edital: '/regulamento.pdf', chaveamentosPorGenero: { M: '/masculino.pdf', F: '#' }
  }] }];
  const monitores = [{ nome: 'Monitor de Futmesa', modalidadesIds: [103],
    restricoesFormato: [{ modalidadeId: 103, formatos: ['Individual'] }] }];
  assert.deepEqual(listarDocumentosPendentes(modalidades, monitores, 'edital'), []);
  assert.deepEqual(listarDocumentosPendentes(modalidades, monitores, 'chaveamento')[0].formatos, [
    { nome: 'Individual · Feminino', monitores: ['Monitor de Futmesa'] }
  ]);
});
