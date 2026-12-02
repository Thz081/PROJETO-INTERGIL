const test = require('node:test');
const assert = require('node:assert/strict');
const { listarEditaisPendentes } = require('../src/edicao/editais-pendentes');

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
  assert.deepEqual(listarEditaisPendentes(modalidades, monitores).map(({ modalidade, formatos }) => ({ modalidade, formatos })), [
    { modalidade: 'Dama', formatos: [{ nome: 'Geral', monitores: ['Monitor legado'] }] },
    { modalidade: 'Vôlei', formatos: [{ nome: 'Masculino', monitores: ['Só masculino'] }] }
  ]);
});
