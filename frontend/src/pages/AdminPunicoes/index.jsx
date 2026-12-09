import React, { useMemo, useRef, useState } from 'react';
import { FaMinus, FaPlus, FaUndo } from 'react-icons/fa';
import api, { assetURL } from '../../api';
import useDadosPontuacao from '../../components/Pontuacao/useDados';
import EstadoDados from '../../components/Pontuacao/EstadoDados';
import './style.css';

const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Recife' });
const zeradas = niveis => Object.fromEntries(niveis.map(({ chave }) => [chave, 0]));
const inteiro = texto => texto === '' ? '' : Math.max(0, Math.trunc(Number(texto)) || 0);
const plural = (quantidade, nome) => `${quantidade} ${nome.toLowerCase()}${quantidade > 1 ? 's' : ''}`;

function Contador({ nivel, valor, mudar, pontos, desativado }) {
  return <div className={`punicao-contador punicao-${nivel.chave}`}>
    <span className="punicao-contador-nome">{nivel.nome}<small>{pontos} pts cada</small></span>
    <div className="punicao-contador-controles">
      <button type="button" aria-label={`Remover uma punição ${nivel.nome.toLowerCase()}`}
        onClick={() => mudar(Math.max(0, valor - 1))} disabled={desativado || valor === 0}><FaMinus aria-hidden="true"/></button>
      <input type="number" inputMode="numeric" min="0" max="100" value={valor} disabled={desativado}
        aria-label={`Quantidade de punições ${nivel.nome.toLowerCase()}`}
        onChange={e => mudar(Math.min(100, inteiro(e.target.value) || 0))}/>
      <button type="button" aria-label={`Adicionar uma punição ${nivel.nome.toLowerCase()}`}
        onClick={() => mudar(Math.min(100, valor + 1))} disabled={desativado || valor >= 100}><FaPlus aria-hidden="true"/></button>
    </div>
  </div>;
}

function ConfigValores({ niveis, valores, punicoes, salvar, ocupado }) {
  const [rascunho, definir] = useState(valores);
  const mudou = niveis.some(({ chave }) => rascunho[chave] !== valores[chave]);
  const valido = niveis.every(({ chave }) => Number.isInteger(rascunho[chave]));
  const impacto = punicoes.filter(item => item.modo === 'nivel')
    .reduce((total, item) => total + item.quantidade * ((rascunho[item.nivel] || 0) - valores[item.nivel]), 0);
  return <form className="admin-card punicao-valores" onSubmit={e => { e.preventDefault(); salvar(rascunho); }}>
    <div>
      <h3>Valor das punições</h3>
      <p>Pontos perdidos por punição em cada nível. As punições que acompanham o nível são recalculadas ao salvar.</p>
    </div>
    <fieldset disabled={ocupado}>
      <div className="punicao-valores-campos">
        {niveis.map(nivel => <label key={nivel.chave} className={`campo-painel punicao-${nivel.chave}`}>
          <span><i className="punicao-marca" aria-hidden="true"/>{nivel.nome}</span>
          <span className="punicao-campo-pts">
            <input type="number" inputMode="numeric" min="0" step="1" value={rascunho[nivel.chave]}
              onChange={e => definir(atual => ({ ...atual, [nivel.chave]: e.target.value === '' ? '' : inteiro(e.target.value) }))}/>
            <small>pts</small>
          </span>
        </label>)}
      </div>
      <div className="painel-linha painel-linha-entre">
        <p className="punicao-impacto" aria-live="polite">{mudou && valido && impacto !== 0
          ? `Ajuste nos saldos: ${impacto > 0 ? '−' : '+'}${Math.abs(impacto)} pts no total.` : ''}</p>
        <div className="painel-linha">
          {mudou && <button type="button" className="painel-secundario" onClick={() => definir(valores)}>Descartar</button>}
          <button className="painel-primario" disabled={!mudou || !valido}>Salvar valores</button>
        </div>
      </div>
    </fieldset>
  </form>;
}

function AplicarPunicao({ niveis, valores, salas, aplicar, ocupado }) {
  const [salaId, escolherSala] = useState('');
  const [quantidades, definirQuantidades] = useState(() => zeradas(niveis));
  const [modo, escolherModo] = useState('nivel');
  const [fixos, definirFixos] = useState(valores);
  const [descricao, descrever] = useState('');
  const envio = useRef(null);

  const unitario = chave => modo === 'fixo' ? (Number.isInteger(fixos[chave]) ? fixos[chave] : 0) : valores[chave];
  const escolhidas = niveis.filter(({ chave }) => quantidades[chave] > 0);
  const total = escolhidas.reduce((soma, { chave }) => soma + quantidades[chave] * unitario(chave), 0);
  const fixosValidos = modo === 'nivel' || escolhidas.every(({ chave }) => Number.isInteger(fixos[chave]));
  const pronto = salaId && escolhidas.length && fixosValidos;

  function limpar() {
    definirQuantidades(zeradas(niveis));
    descrever('');
    envio.current = null;
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (!pronto || ocupado) return;
    const dados = { salaId, quantidades: Object.fromEntries(escolhidas.map(({ chave }) => [chave, quantidades[chave]])),
      modo, descricao: descricao.trim(),
      ...(modo === 'fixo' && { valoresFixos: Object.fromEntries(escolhidas.map(({ chave }) => [chave, fixos[chave]])) }) };
    const assinatura = JSON.stringify(dados);
    if (envio.current?.assinatura !== assinatura)
      envio.current = { assinatura, operacao: crypto.getRandomValues(new Uint32Array(4)).join('-') };
    if (await aplicar({ ...dados, operacao: envio.current.operacao })) limpar();
  }

  const sala = salas.find(item => item._id === salaId);
  return <form className="admin-card punicao-aplicar" onSubmit={enviar}>
    <h3>Aplicar punição</h3>
    <fieldset disabled={ocupado}>
      <label className="campo-painel punicao-sala">Sala
        <select value={salaId} onChange={e => escolherSala(e.target.value)} required>
          <option value="">Selecione a sala</option>
          {salas.map(item => <option key={item._id} value={item._id}>{item.nome} · {item.turma}</option>)}
        </select>
      </label>

      <div className="punicao-contadores">
        {niveis.map(nivel => <Contador key={nivel.chave} nivel={nivel} valor={quantidades[nivel.chave]} pontos={unitario(nivel.chave)}
          mudar={valor => definirQuantidades(atual => ({ ...atual, [nivel.chave]: valor }))}/>)}
      </div>

      <div className="punicao-modo" role="radiogroup" aria-label="Como descontar">
        <label className={modo === 'nivel' ? 'ativo' : ''}>
          <input type="radio" name="modo-punicao" checked={modo === 'nivel'} onChange={() => escolherModo('nivel')}/>
          <span><strong>Acompanhar o valor do nível</strong><small>Se o valor mudar depois, o desconto é recalculado.</small></span>
        </label>
        <label className={modo === 'fixo' ? 'ativo' : ''}>
          <input type="radio" name="modo-punicao" checked={modo === 'fixo'} onChange={() => { escolherModo('fixo'); definirFixos(valores); }}/>
          <span><strong>Fixar o valor agora</strong><small>Desconta o valor abaixo e não muda mais.</small></span>
        </label>
      </div>

      {modo === 'fixo' && <div className="punicao-fixos">
        {niveis.map(nivel => <label key={nivel.chave} className={`campo-painel punicao-${nivel.chave}`}>
          <span>{nivel.nome} <small>pts cada</small></span>
          <input type="number" inputMode="numeric" min="0" step="1" value={fixos[nivel.chave]}
            onChange={e => definirFixos(atual => ({ ...atual, [nivel.chave]: e.target.value === '' ? '' : inteiro(e.target.value) }))}/>
        </label>)}
      </div>}

      <label className="campo-painel">Descrição <small className="punicao-opcional">opcional</small>
        <textarea rows={2} maxLength={240} value={descricao} onChange={e => descrever(e.target.value)}
          placeholder="Ex. Torcida invadiu a quadra na final do vôlei"/>
      </label>

      <div className="punicao-resumo" aria-live="polite">
        <p>{escolhidas.length
          ? <>{sala ? <strong>{sala.nome}</strong> : 'A sala'} recebe {escolhidas.map(({ chave, nome }) => plural(quantidades[chave], nome)).join(' + ')}</>
          : 'Escolha a quantidade de punições em cada nível.'}</p>
        <strong className="punicao-total">−{total} pts</strong>
      </div>
      <div className="painel-linha">
        <button className="painel-primario" disabled={!pronto}>{ocupado ? 'Aplicando…' : 'Aplicar punição'}</button>
        {escolhidas.length > 0 && <button type="button" className="painel-secundario" onClick={limpar}>Limpar</button>}
      </div>
    </fieldset>
  </form>;
}

function CartaoSala({ sala, niveis, punicoes, desfazer, ocupado }) {
  const contagem = Object.fromEntries(niveis.map(({ chave }) => [chave,
    punicoes.filter(item => item.nivel === chave).reduce((soma, item) => soma + item.quantidade, 0)]));
  const total = punicoes.reduce((soma, item) => soma + item.pontosDescontados, 0);
  const nome = chave => niveis.find(item => item.chave === chave)?.nome || chave;
  return <details className="punicao-sala-cartao">
    <summary>
      <img src={assetURL(sala.logo_url)} alt="" width="44" height="44" loading="lazy"/>
      <span className="punicao-sala-nome"><strong>{sala.nome}</strong><small>{sala.turma} · saldo {sala.pontos} pts</small></span>
      <strong className="punicao-sala-total">−{total} pts</strong>
      <span className="punicao-chips">{niveis.filter(({ chave }) => contagem[chave]).map(({ chave, nome: rotulo }) =>
        <span key={chave} className={`punicao-chip punicao-${chave}`}>{contagem[chave]}× {rotulo}</span>)}</span>
    </summary>
    <ul className="punicao-historico">
      {punicoes.map(item => <li key={item._id} className={`punicao-${item.nivel}`}>
        <div>
          <strong><i className="punicao-marca" aria-hidden="true"/>{plural(item.quantidade, nome(item.nivel))}</strong>
          {item.descricao && <p>{item.descricao}</p>}
          <small>{data.format(new Date(item.createdAt))} · {item.modo === 'fixo' ? `valor fixo de ${item.valorUnitario} pts` : 'acompanha o nível'}{item.autor && ` · ${item.autor.replace(/^Gestão: /, '')}`}</small>
        </div>
        <span className="punicao-historico-acoes">
          <strong>−{item.pontosDescontados} pts</strong>
          <button type="button" className="painel-secundario" disabled={ocupado} onClick={() => desfazer(item, sala)}>
            <FaUndo aria-hidden="true"/> Desfazer</button>
        </span>
      </li>)}
    </ul>
  </details>;
}

export default function AdminPunicoes() {
  const { dados, erro, buscar, atualizar } = useDadosPontuacao('/admin/punicoes');
  const [ocupado, definirOcupado] = useState(false);
  const [retorno, responder] = useState(null);
  const [filtro, filtrar] = useState('');

  async function executar(acao, sucesso) {
    if (ocupado) return false;
    definirOcupado(true);
    responder(null);
    try {
      const { data: novos } = await acao();
      atualizar(novos);
      responder({ texto: sucesso });
      return true;
    } catch (falha) {
      responder({ erro: true, texto: falha.response?.data?.message || 'Não foi possível salvar.' });
      return false;
    } finally { definirOcupado(false); }
  }

  const porSala = useMemo(() => {
    const mapa = new Map();
    for (const item of dados?.punicoes || []) mapa.set(item.sala, [...(mapa.get(item.sala) || []), item]);
    return mapa;
  }, [dados]);

  if (!dados) return <div className="gestao-punicoes">
    <header className="admin-header-bar"><h2>Punições</h2></header>
    <EstadoDados erro={erro} buscar={buscar} texto="Não foi possível carregar as punições."/>
  </div>;

  const { niveis, valores, salas } = dados;
  const punidas = salas.filter(sala => porSala.has(sala._id) && (!filtro || sala._id === filtro));
  return <div className="gestao-punicoes">
    <header className="admin-header-bar"><h2>Punições</h2></header>
    <div className="pontuacao-feedback" aria-live="polite">
      {retorno && <p role={retorno.erro ? 'alert' : 'status'} className={'painel-retorno' + (retorno.erro ? ' erro' : '')}>{retorno.texto}</p>}
    </div>
    <div className="punicao-topo">
      <AplicarPunicao niveis={niveis} valores={valores} salas={salas} ocupado={ocupado}
        aplicar={dadosEnvio => executar(() => api.post('/admin/punicoes', dadosEnvio), 'Punição aplicada e descontada do saldo.')}/>
      <ConfigValores key={JSON.stringify(valores)} niveis={niveis} valores={valores} punicoes={dados.punicoes} ocupado={ocupado}
        salvar={novos => executar(() => api.put('/admin/punicoes/valores', { valores: novos }), 'Valores das punições atualizados.')}/>
    </div>

    <section className="admin-card punicao-lista">
      <div className="painel-linha painel-linha-entre">
        <h3>Punições por sala</h3>
        {porSala.size > 0 && <label className="campo-painel punicao-filtro">Sala
          <select value={filtro} onChange={e => filtrar(e.target.value)}>
            <option value="">Todas as salas</option>
            {salas.filter(sala => porSala.has(sala._id)).map(sala => <option key={sala._id} value={sala._id}>{sala.nome}</option>)}
          </select>
        </label>}
      </div>
      {punidas.length ? <div className="punicao-salas">
        {punidas.map(sala => <CartaoSala key={sala._id} sala={sala} niveis={niveis} punicoes={porSala.get(sala._id)} ocupado={ocupado}
          desfazer={(item, alvo) => window.confirm(`Desfazer esta punição de ${alvo.nome}? A sala recebe de volta ${item.pontosDescontados} pts.`)
            && executar(() => api.delete('/admin/punicoes/' + item._id), 'Punição desfeita e pontos devolvidos.')}/>)}
      </div> : <p className="punicao-vazio">Nenhuma sala foi punida até agora.</p>}
    </section>
  </div>;
}
