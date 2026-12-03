/**
 * BELLE COPILOT - HTTP API CLIENT
 * Cliente HTTP autônomo e de alta performance com cache para os endpoints do Belle Software.
 */

import { state, getFromCache, setInCache, arrGridDaUnidade, saldoPlanosCache, laserParamsCache, getServicosCache, servicosCatalogoCache, turnosValidosCache, arvoreSalasCache } from './state.js';
import { gravarCache } from './cache-persistente.js';

/**
 * `etb` nas rotas de grade é FIXO em "1" — doc 11.4: "o backend mantém como padrão
 * arquitetural os parâmetros `etb=1&estabGeral=1` em todos os endpoints de grade
 * (/gridsala, /salas e /agendaapi)"; a filial vem do token `authorization`.
 * Enviar o número real da unidade faz o gridsala voltar VAZIO (observado com etb=3),
 * e sem grid o Sucesso do Cliente não consegue montar a consulta.
 */
const ETB_FIXO_GRADE = "1";

export function montarArrGridDeGridSala(gridSalas, codEstab = "1") {
  if (!Array.isArray(gridSalas) || gridSalas.length === 0) return [];
  return gridSalas.map((g, idx) => ({
    // id_geinfo real da unidade (estabelecimentos_do_usuario), não mais um número fixo.
    id_geinfo: g.id_geinfo || Number(state.currentIdGeinfo) || 0,
    codigo: g.codigo || (922280 + idx),
    login: g.login || state.currentCodUsuario || "master-admin",
    cod_tipo: g.cod_tipo || 2,
    cod_sala: Number(g.cod_sala || g.id || 0),
    todos: "1",
    id: Number(g.cod_sala || g.id || 0),
    cod_clinica: String(g.cod_clinica || codEstab || "1"),
    nom_clinica: g.nom_clinica || state.currentClinicaNome || "",
    nome: g.nome || g.title || "",
    tempo: String(g.tempo || "5"),
    limite: g.limite || 1,
    foto: g.foto || "",
    title: g.title || g.nome || "",
    businessHours: g.businessHours || [
      { daysOfWeek: [1], startTime: "07:50", endTime: "12:00" },
      { daysOfWeek: [1], startTime: "12:00", endTime: "20:10" },
      { daysOfWeek: [2], startTime: "07:50", endTime: "12:00" },
      { daysOfWeek: [2], startTime: "12:00", endTime: "20:10" },
      { daysOfWeek: [3], startTime: "07:50", endTime: "12:00" },
      { daysOfWeek: [3], startTime: "12:00", endTime: "20:10" },
      { daysOfWeek: [4], startTime: "07:50", endTime: "12:00" },
      { daysOfWeek: [4], startTime: "12:00", endTime: "20:10" },
      { daysOfWeek: [5], startTime: "07:50", endTime: "12:00" },
      { daysOfWeek: [5], startTime: "12:00", endTime: "20:10" },
      { daysOfWeek: [6], startTime: "07:50", endTime: "17:00" }
    ]
  }));
}

export async function buscarDadosUsuarioApi(token, codUsuario = "master-admin") {
  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Login/v1.0/${encodeURIComponent(codUsuario)}/recuperar_dados?estabGeral=`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "authorization": token,
        "accept": "application/json, text/plain, */*"
      }
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn("Erro ao buscar dados do usuário:", err);
  }
  return null;
}

export async function buscarEstabelecimentosApi(token, codEstabAtivo = "1") {
  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Usuario/v1.0/estabelecimentos_do_usuario?estabGeral=`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "authorization": token,
        "accept": "application/json, text/plain, */*"
      }
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn("Erro ao buscar estabelecimentos:", err);
  }
  return null;
}

export async function buscarArvoreSalasApi(token, codEstab = "1") {
  const authTok = token || state.currentToken || "";
  if (!authTok) return [];

  const cacheKey = `arvore_${codEstab}`;
  const cached = getFromCache(arvoreSalasCache, cacheKey);
  if (cached) return cached;

  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Agenda/v1.0/arvoresala?estabGeral=1`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "authorization": authTok,
        "etb": ETB_FIXO_GRADE,
        "restringe": "0",
        "accept": "application/json, text/plain, */*"
      }
    });
    if (res.ok) {
      const data = await res.json();
      const list = data?.rs || (Array.isArray(data) ? data : []);
      if (list.length > 0) {
        setInCache(arvoreSalasCache, cacheKey, list);
        return list;
      }
    }
  } catch (e) {
    console.warn("Erro ao buscar árvore de salas:", e);
  }
  return [];
}

export async function buscarGridSalaApi(token, codEstab = "1") {
  const authTok = token || state.currentToken || "";
  if (!authTok) return [];

  const estabAlvo = String(codEstab || state.currentCodEstab || "1");
  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Agenda/v1.0/gridsala?etb=${ETB_FIXO_GRADE}&restringe=0&estabGeral=1`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "authorization": authTok,
        "accept": "application/json, text/plain, */*"
      }
    });
    if (res.ok) {
      const gridData = await res.json();
      if (Array.isArray(gridData) && gridData.length > 0) {
        return gridData;
      }
    }
  } catch (e) {
    console.warn("Erro ao buscar grid de salas:", e);
  }
  return [];
}

export async function buscarTurnosValidosApi(token, codSala, dataIsoStr, codEstab = "1") {
  const authTok = token || state.currentToken || "";
  if (!authTok || !codSala) return [];

  const estabAlvo = String(codEstab || state.currentCodEstab || "1");
  let dataUtc = `${dataIsoStr || new Date().toISOString().split("T")[0]}T03:00:00.000Z`;
  const cacheKey = `turno_${estabAlvo}_${codSala}_${dataIsoStr}`;
  const cached = getFromCache(turnosValidosCache, cacheKey);
  if (cached) return cached;

  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Buscas/v1.0/turnos_validos?cod=${codSala}&tpAgd=s&dtAgenda=${encodeURIComponent(dataUtc)}&estabGeral=1`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "authorization": authTok,
        "accept": "application/json, text/plain, */*"
      }
    });
    if (res.ok) {
      const turnos = await res.json();
      if (Array.isArray(turnos) && turnos.length > 0) {
        setInCache(turnosValidosCache, cacheKey, turnos);
        return turnos;
      }
    }
  } catch (e) {
    console.warn(`Erro ao buscar turnos válidos da sala #${codSala}:`, e);
  }
  return [];
}

export async function buscarServicosCatalogoApi(token, codEstab = "1") {
  const authTok = token || state.currentToken || "";
  if (!authTok) return [];

  const cacheKey = `servicos_catalogo_${codEstab}`;
  const cached = getFromCache(servicosCatalogoCache, cacheKey);
  if (cached) return cached;

  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Servico/v1.0/servico?filtro=&tipo=&categoria=&ativo=0&tipoFrq=511&paginar=1&primeiro=0&ordenacao=1&limit=250&estabGeral=1`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "authorization": authTok,
        "accept": "application/json, text/plain, */*"
      }
    });
    if (res.ok) {
      const data = await res.json();
      const lista = data?.registros || (Array.isArray(data) ? data : []);
      if (Array.isArray(lista) && lista.length > 0) {
        state.servicosCatalogo = lista;
        setInCache(servicosCatalogoCache, cacheKey, lista);
        gravarCache("servicos", state.currentCodEstab, lista);
        return lista;
      }
    }
  } catch (e) {
    console.warn("Erro ao buscar catálogo de serviços:", e);
  }
  return [];
}

/**
 * Consulta a agenda de uma data.
 *
 * `herdarFiltrosDaPagina` (padrão true) clona o payload que o Belle acabou de enviar,
 * espelhando a tela da operadora — é o que a Agenda do Dia quer.
 *
 * Consultas que NÃO são a tela atual (o Sucesso do Cliente busca D-1 e D-3) precisam
 * passar `false`: o payload da página carrega os filtros de visualização e o modo de
 * grade (`tpAgenda`, `verTodas`, `finaliz`, `codCli`...) daquele momento, que podem
 * simplesmente esconder os atendimentos finalizados que o CS procura.
 */
export async function buscarAgendaApi(token, dataAgenda, arrGrid, codEstab = "1", opcoes = {}) {
  const { herdarFiltrosDaPagina = true } = opcoes;
  const authTok = token || state.currentToken || "";
  if (!authTok) return [];

  const dataFormatada = dataAgenda || state.currentDataAgenda || new Date().toISOString().split("T")[0];
  const estabAlvo = String(codEstab || state.currentCodEstab || "1");
  // Replica o `etb` que o Belle acabou de enviar; sem payload capturado, usa o fixo da
  // doc 11.4 — nunca o número da unidade, que é o que zera a resposta.
  const etbPayload = String(state.lastInterceptedAgendaPayload?.etb || ETB_FIXO_GRADE);

  let payload;
  if (herdarFiltrosDaPagina && state.lastInterceptedAgendaPayload && typeof state.lastInterceptedAgendaPayload === "object") {
    // Clona o payload idêntico enviado pelo Belle Software para a agenda do dia
    payload = JSON.parse(JSON.stringify(state.lastInterceptedAgendaPayload));
    payload.dtAgenda = `${dataFormatada}, 00:00:00`;
    payload.etb = etbPayload;
    if (Array.isArray(arrGrid) && arrGrid.length > 0) {
      payload.arrGrid = arrGrid;
    }
  } else {
    const gridArray = (Array.isArray(arrGrid) && arrGrid.length > 0) 
      ? arrGrid 
      // Só reaproveita o grid em memória se ele foi obtido NESTA unidade.
      : (arrGridDaUnidade(estabAlvo) || montarArrGridDeGridSala(state.currentSalas, estabAlvo));

    payload = {
      tp: "0",
      canc: false,
      finan: false,
      codCli: "",
      finaliz: false,
      corInad: "#e19999",
      arrGrid: gridArray,
      semFinan: false,
      tpAgenda: "sala",
      dtAgenda: `${dataFormatada}, 00:00:00`,
      corAgenda: "ct",
      semFinaliz: false,
      destacarInad: "1",
      destacarPendCont: 1,
      corPendContrato: "#6b86dd",
      corAgendSemQuest: "#e1d783",
      destacarNaoPreencQuest: 1,
      verTodas: 1,
      exibir_pc_agenda: "1",
      destacarNomeInad: "1",
      teleatendimento: 0,
      etb: etbPayload
    };
  }

  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Agenda/v1.0/agendaapi?data=${dataFormatada}&estabGeral=1`;
    console.log(`[AgendaAPI] 📤 Agenda ${dataFormatada} | unidade #${estabAlvo} | etb=${payload.etb} | modo=${payload.tpAgenda} | ${Array.isArray(payload.arrGrid) ? payload.arrGrid.length : 0} recurso(s)${herdarFiltrosDaPagina ? "" : " | payload próprio (sem filtros da tela)"}`);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "authorization": authTok,
        "content-type": "text/plain",
        "accept": "application/json, text/plain, */*"
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        console.log(`[AgendaAPI] 📥 Recebidos ${data.length} agendamentos da API!`);
        return data;
      }
    }
  } catch (err) {
    console.warn("Erro ao buscar agendaapi:", err);
  }
  return [];
}

export async function buscarDetalhesAgendaApi(token, codConsulta, codEstab = "1") {
  if (!codConsulta) return null;
  const authTok = token || state.currentToken || "";
  if (!authTok) return null;

  try {
    const urlDetalhes = `https://app.bellesoftware.com.br/api/release/controller/Agenda/v1.0/detalhes_api/${codConsulta}?estabGeral=1`;
    const res = await fetch(urlDetalhes, {
      headers: {
        "authorization": authTok,
        "accept": "application/json, text/plain, */*"
      }
    });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === "object") return data;
    }
  } catch (e) {}

  try {
    const urlAgenda = `https://app.bellesoftware.com.br/api/release/controller/Agenda/v1.0/agenda/${codConsulta}?estabGeral=1`;
    const res = await fetch(urlAgenda, {
      headers: {
        "authorization": authTok,
        "accept": "application/json, text/plain, */*"
      }
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {
    console.warn(`Erro ao consultar detalhes da consulta #${codConsulta}:`, e);
  }
  return null;
}

export async function buscarGetServicosApi(token, codConsulta, codEstab = "1") {
  if (!codConsulta) return null;
  const cacheKey = String(codConsulta);
  const cached = getFromCache(getServicosCache, cacheKey);
  if (cached) return cached;

  const authTok = token || state.currentToken || "";
  if (!authTok) return null;

  try {
    const res = await fetch(`https://app.bellesoftware.com.br/api/release/controller/PainelAtend/v1.0/get_servicos/${codConsulta}?estabGeral=1`, {
      headers: {
        "authorization": authTok,
        "accept": "application/json, text/plain, */*"
      }
    });
    if (res.ok) {
      const data = await res.json();
      setInCache(getServicosCache, cacheKey, data);
      return data;
    }
  } catch (e) {
    console.warn(`Erro no get_servicos #${codConsulta}:`, e);
  }
  return null;
}

export async function buscarParametrosLaserApi(token, codCliente, codEstab = "1") {
  if (!codCliente) return [];
  const cacheKey = String(codCliente);
  const cached = getFromCache(laserParamsCache, cacheKey);
  if (cached) return cached;

  const authTok = token || state.currentToken || "";
  if (!authTok) return [];

  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/PainelAtend/v1.0/parametro_laser?dataIni=2021-01-01T03:00:00.000Z&dataFim=2030-12-31T03:00:00.000Z&area=&desconsiderar=true&limit=50&offset=0&descData=1&sortField=data_hora&sortOrder=-1&cliente=${codCliente}&estabGeral=1`;
    const res = await fetch(url, {
      headers: {
        "authorization": authTok,
        "accept": "application/json, text/plain, */*"
      }
    });
    if (res.ok) {
      const data = await res.json();
      let registros = [];
      if (Array.isArray(data)) {
        registros = data;
      } else if (data && Array.isArray(data.registros)) {
        registros = data.registros;
      }
      setInCache(laserParamsCache, cacheKey, registros);
      return registros;
    }
  } catch (e) {
    console.warn(`Erro ao buscar histórico do laser do cliente #${codCliente}:`, e);
  }
  return [];
}

/**
 * Lista os orçamentos/vendas de planos de um período (funil comercial).
 *
 * Réplica exata da chamada que o Belle faz na tela "venda-plano", só que com `limit`
 * maior: o painel precisa do período inteiro de uma vez para montar as filas de resgate.
 * As datas vão como `YYYY-MM-DDT03:00:00.000Z` (meia-noite de Brasília), igual ao Belle.
 * Pagina sozinho enquanto houver registros além do limite.
 */
export async function buscarVendasPlanosPeriodoApi(token, dataIniIso, dataFimIso, opcoes = {}) {
  const authTok = token || state.currentToken || "";
  if (!authTok) return { registros: [], total: 0 };

  const {
    limitePorPagina = 100,
    maxRegistros = 400,
    status = "",
    somenteSaldo = "0",   // "1" pede ao Belle só quem ainda tem sessão em aberto
    vencidos = "0",
    tpDt = "0",           // tipo de data do filtro dtIni/dtFim
    contrato = ""         // "2" para sem assinatura, "" para todos
  } = opcoes;

  const normalizarDt = (d) => {
    if (!d) return "";
    return d.includes("T") ? d : `${d}T03:00:00.000Z`;
  };

  const montarUrl = (offset) => {
    const params = new URLSearchParams({
      dtIni: normalizarDt(dataIniIso),
      dtFim: normalizarDt(dataFimIso),
      codEstab: ETB_FIXO_GRADE,
      codCliente: "", codVendedor: "", codOrc: "",
      status: status || "",
      origem: "Ambos",
      tpPlan: "", pfCmp: "", ckClass: "1", rating: "0", nomePlan: "", ord: "", cres: "0",
      vencidos: String(vencidos), tpDt: String(tpDt), codCamp: "", indicacao: "", ckFinan: "0",
      somenteCortesia: "0", valorIni: "0", valorFim: "0",
      contrato: String(contrato || ""),
      limit: String(limitePorPagina),
      offset: String(offset),
      somenteSaldo: String(somenteSaldo),
      estabGeral: "1"
    });
    return `https://app.bellesoftware.com.br/api/release/controller/Plano/v1.0/vendasplanos?${params.toString()}`;
  };

  const todos = [];
  let total = 0;

  try {
    for (let offset = 0; offset < maxRegistros; offset += limitePorPagina) {
      const res = await fetch(montarUrl(offset), {
        method: "GET",
        headers: { "authorization": authTok, "accept": "application/json, text/plain, */*" }
      });
      if (!res.ok) break;

      const data = await res.json();
      const pagina = Array.isArray(data?.registros) ? data.registros : (Array.isArray(data) ? data : []);
      total = Number(data?.qtdRegistros) || total || pagina.length;

      todos.push(...pagina);
      if (pagina.length < limitePorPagina || todos.length >= total) break;
    }

    console.log(`[Vendas] 📥 ${todos.length} registro(s) de ${dataIniIso} a ${dataFimIso} (total no período: ${total}).`);
  } catch (e) {
    console.warn("[Vendas] Erro ao consultar vendasplanos do período:", e);
  }

  return { registros: todos, total: total || todos.length };
}

/**
 * Consulta de vendas/contratos sem assinatura nos últimos N dias.
 * Endpoint: /Plano/v1.0/vendasplanos com contrato=2
 */
export async function buscarContratosSemAssinaturaApi(token, dataIniIso, dataFimIso, opcoes = {}) {
  return buscarVendasPlanosPeriodoApi(token, dataIniIso, dataFimIso, {
    ...opcoes,
    contrato: "2"
  });
}

/**
 * Cadastro do cliente (sexo, idade, contato, origem).
 * É uma requisição POR cliente — só vale a pena na ficha aberta do Atendimento.
 * O resultado é cacheado pelo chamador, porque sexo e data de nascimento não mudam.
 */
export async function buscarDadosClienteApi(token, codCliente) {
  const authTok = token || state.currentToken || "";
  if (!authTok || !codCliente) return null;

  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Cliente/v1.0/buscardadoscliente/${encodeURIComponent(codCliente)}?idGeinfo=&estabGeral=1`;
    const res = await fetch(url, {
      method: "GET",
      headers: { "authorization": authTok, "accept": "application/json, text/plain, */*" }
    });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === "object") return data;
    }
  } catch (e) {
    console.warn(`[Cliente] Erro ao buscar cadastro do cliente #${codCliente}:`, e);
  }
  return null;
}

export async function buscarVendasPlanosClienteApi(token, codCliente, codEstab = "1") {
  const authTok = token || state.currentToken || "";
  if (!authTok || !codCliente) return [];

  const finalCodEstab = codEstab || state.currentCodEstab || "1";
  const finalIdGeinfo = state.currentIdGeinfo || "";

  try {
    const params = new URLSearchParams({
      idGeinfo: finalIdGeinfo,
      codEstab: String(finalCodEstab),
      codCliente: String(codCliente),
      dtIni: "1945-01-01T03:00:00.000Z",
      dtFim: "9999-09-12T03:00:00.000Z",
      status: "",
      origem: "Ambos",
      codVendedor: "",
      codOrc: "",
      tpPlan: "",
      pfCmp: "",
      ckClass: "1",
      cres: "1",
      vencidos: "0",
      tpDt: "0",
      codCamp: "",
      indicacao: "",
      ckFinan: "0",
      resumoCli: "1",
      desconsiderarEstab: "1",
      limit: "50",
      offset: "0",
      estabGeral: "1"
    });

    const url = `https://app.bellesoftware.com.br/api/release/controller/Plano/v1.0/vendasplanos?${params.toString()}`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "authorization": authTok,
        "accept": "application/json, text/plain, */*"
      }
    });
    if (res.ok) {
      const data = await res.json();
      const lista = data?.registros || (Array.isArray(data) ? data : []);
      if (Array.isArray(lista)) return lista;
    }
  } catch (e) {
    console.warn(`Erro ao consultar vendasplanos do cliente #${codCliente}:`, e);
  }
  return [];
}

export async function buscarSaldoVendaPlanoApi(token, codOrc, codPlano, idGeinfo, codEstab = "1") {
  const authTok = token || state.currentToken || "";
  if (!authTok) {
    console.warn("[Saldo API] ⚠️ Token de autenticação não encontrado para saldovendaplano.");
    return null;
  }

  const finalCodOrc = String(codOrc || state.selectedAppointment?.codOrcamento || "").trim();
  const finalCodPlano = String(codPlano || state.selectedAppointment?.codPlano || "").trim();
  const finalIdGeinfo = String(
    idGeinfo
    || state.selectedAppointment?.idGeinfo
    || state.currentIdGeinfo                 // cadastro da unidade logada
    || state.currentSalas?.[0]?.id_geinfo
    || ""
  ).trim();

  if (!finalCodOrc) {
    console.log("[Saldo API] ℹ️ Consulta sem orçamento de plano vinculado (cod_plano_paciente).");
    return null;
  }

  const cacheKey = `${finalCodOrc}_${finalCodPlano}`;
  const cached = getFromCache(saldoPlanosCache, cacheKey);
  if (cached) return cached;

  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Plano/v1.0/saldovendaplano?idGeinfo=${finalIdGeinfo}&estabGeral=1`;
    console.log(`[Saldo API] 🔍 Consultando saldovendaplano: codorc=${finalCodOrc}, codplano=${finalCodPlano}, idGeinfo=${finalIdGeinfo}`);
    
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "authorization": authTok,
        "codorc": finalCodOrc,
        "codplano": finalCodPlano,
        "total": "1",
        "tpplano": "3",
        "accept": "application/json, text/plain, */*"
      }
    });

    if (res.ok) {
      const data = await res.json();
      const lista = Array.isArray(data) ? data : (data.registros || data.servicos || []);
      if (Array.isArray(lista) && lista.length > 0) {
        console.log(`[Saldo API] ✅ Saldo retornado com sucesso: ${lista.length} serviços/sessões.`);
        setInCache(saldoPlanosCache, cacheKey, lista);
        return lista;
      }
    } else {
      console.warn(`[Saldo API] ⚠️ Resposta HTTP ${res.status}:`, await res.text().catch(() => ''));
    }
  } catch (e) {
    console.warn(`[Saldo API] ❌ Erro ao consultar saldovendaplano:`, e);
  }
  return null;
}

export async function salvarParametrosLaserEmLoteApi(payloadArray) {
  if (!Array.isArray(payloadArray) || payloadArray.length === 0) return { success: false, error: "Nenhum parâmetro informado" };
  const authTok = state.currentToken || "";
  const codConsulta = state.selectedAppointment?.codConsulta || state.selectedAppointment?.id || "";

  const falhas = [];

  // As áreas são registros independentes no prontuário: gravar em paralelo troca N idas
  // e voltas sequenciais por uma só. Numa cliente com 5 áreas isso é a diferença entre
  // ~5 tempos de rede e ~1 no botão de finalizar.
  const gravarArea = async (item) => {
    const nomeArea = item.nomeArea || item.area || "Área";
    try {
      const isRealizada = item.isRealizada !== false;
      const observacaoFinal = isRealizada
        ? (item.obs || item.observacao || "")
        : (item.obs?.startsWith("NÃO REALIZADA") ? item.obs : `NÃO REALIZADA: ${item.obs || item.motivo || "Sensibilidade / Dor no dia"}`);

      const payloadFormatado = {
        id: null,
        codAgendamento: String(item.codAgendamento || codConsulta || ""),
        area: item.area || item.nomeArea || "",
        fototipo: item.fototipo || "IV",
        densidade: 0,
        cor: 0,
        espessura: 0,
        // Nunca aplica energia padrão: o valor gravado é exatamente o que a aplicadora definiu.
        energia: isRealizada ? String(item.energia || item.currentEnergia || "") : "",
        frequencia: isRealizada ? String(item.frequencia || "0,8") : "",
        larguraPulso: isRealizada ? (item.pulso || item.largura_pulso || null) : null,
        qtdDisparos: isRealizada ? String(item.disparos || item.qtd_disparos || "200") : "0",
        modoAplicacao: item.modo || item.modo_aplicacao || "HR",
        observacao: observacaoFinal,
        anexo: null
      };

      console.log(`[LaserAPI] 💾 Gravando parâmetro da área "${nomeArea}" vinculado ao agendamento #${payloadFormatado.codAgendamento}`);

      const res = await fetch(`https://app.bellesoftware.com.br/api/release/controller/PainelAtend/v1.0/parametro_laser?estabGeral=1`, {
        method: "POST",
        headers: {
          "authorization": authTok,
          "content-type": "text/plain",
          "accept": "application/json, text/plain, */*"
        },
        body: JSON.stringify(payloadFormatado)
      });
      if (res.ok) return true;

      const detalhe = await res.text().catch(() => "");
      console.warn(`[Laser] ❌ Falha ao gravar a área "${nomeArea}": HTTP ${res.status}`, detalhe);
      falhas.push({ area: nomeArea, erro: `HTTP ${res.status}` });
      return false;
    } catch (err) {
      console.warn(`[Laser] ❌ Erro ao salvar a área "${nomeArea}":`, err);
      falhas.push({ area: nomeArea, erro: err.message || "Falha de rede" });
      return false;
    }
  };

  const resultados = await Promise.all(payloadArray.map(gravarArea));
  const salvosComSucesso = resultados.filter(Boolean).length;

  // Invalida cache de parâmetros deste cliente para forçar atualização fresca
  if (payloadArray[0]?.cod_paciente || state.selectedAppointment?.codCliente) {
    const codCli = payloadArray[0]?.cod_paciente || state.selectedAppointment?.codCliente;
    laserParamsCache.delete(String(codCli));
  }

  // Sucesso parcial NÃO é sucesso: se uma área falhou, o prontuário ficou incompleto e o
  // atendimento não pode seguir para a finalização como se tudo tivesse sido registrado.
  const sucessoTotal = salvosComSucesso === payloadArray.length;
  if (!sucessoTotal) {
    console.warn(`[Laser] ⚠️ Gravação parcial: ${salvosComSucesso} de ${payloadArray.length} área(s) registradas.`);
  }

  return {
    success: sucessoTotal,
    parcial: salvosComSucesso > 0 && !sucessoTotal,
    total: payloadArray.length,
    salvos: salvosComSucesso,
    falhas: falhas,
    error: sucessoTotal
      ? null
      : `${falhas.length} área(s) não gravada(s): ${falhas.map(f => f.area).join(", ")}`
  };
}

export async function validarAgendamentoApi(token, payloadValidacao, codEstab = "1") {
  const authTok = token || state.currentToken || "";
  if (!authTok) return { planVld: true, servVld: true, stsVld: true };

  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Agenda/v1.0/validacao?estabGeral=1`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "authorization": authTok,
        "content-type": "text/plain",
        "accept": "application/json, text/plain, */*"
      },
      body: JSON.stringify(payloadValidacao)
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {
    console.warn("Erro ao validar agendamento:", e);
  }
  return { planVld: true, servVld: true, stsVld: true };
}

export async function salvarEdicaoAgendaApi(token, payloadEdicao, codEstab = "1") {
  const authTok = token || state.currentToken || "";
  if (!authTok) return { success: false, error: "Sem token de autorização" };

  try {
    const url = `https://app.bellesoftware.com.br/api/release/controller/Agenda/v1.0/edicaoagenda?estabGeral=1`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "authorization": authTok,
        "content-type": "text/plain",
        "accept": "application/json, text/plain, */*"
      },
      body: JSON.stringify(payloadEdicao)
    });

    if (res.ok) {
      const data = await res.json();
      console.log(`[AgendaAPI] 📥 Resposta de /edicaoagenda #${payloadEdicao.codAgenda}:`, data);
      if (data && (data.vld === false || data.status === false || data.sucesso === false || data.error)) {
        const msgErro = data.msg || data.mensagem || data.error || data.erro || JSON.stringify(data);
        console.warn(`[AgendaAPI] ❌ /edicaoagenda recusado pelo Belle:`, msgErro);
        return { success: false, error: msgErro, data };
      }
      return { success: true, codConsulta: data?.rs || data?.codConsulta || payloadEdicao.codAgenda, data };
    } else {
      const errTxt = await res.text().catch(() => "");
      console.warn(`[AgendaAPI] ❌ /edicaoagenda falhou HTTP ${res.status}:`, errTxt);
      return { success: false, error: errTxt || `HTTP ${res.status}` };
    }
  } catch (e) {
    console.warn("Erro ao salvar agendamento no Belle:", e);
    return { success: false, error: e.message };
  }
}

export async function alterarStatusAgendamentoApi(token, app, novoStatus = "Falhou", codEstab = "1") {
  const authTok = token || state.currentToken || "";
  const codConsulta = app?.codConsulta || app?.id;
  if (!authTok || !codConsulta) return { success: false, error: "Token ou código do agendamento ausente" };

  try {
    const detalhes = await buscarDetalhesAgendaApi(authTok, codConsulta, codEstab);
    if (!detalhes || typeof detalhes !== "object" || Object.keys(detalhes).length === 0) {
      return { success: false, error: "Não foi possível carregar os dados do agendamento no Belle. Nenhuma alteração foi feita." };
    }
    const det = detalhes;

    // Formata data DD/MM/YYYY para o objeto consulta.agenda
    const rawDt = String(det.dtAgenda || app?.dataAgenda || state.currentDataAgenda || "").split(",")[0].split(" ")[0].trim();
    let dtAgdBr = rawDt;
    if (rawDt.includes("-")) {
      const [y, m, d] = rawDt.split("-");
      if (y && m && d) dtAgdBr = `${d}/${m}/${y}`;
    } else if (!dtAgdBr) {
      const agora = new Date();
      dtAgdBr = `${String(agora.getDate()).padStart(2, "0")}/${String(agora.getMonth() + 1).padStart(2, "0")}/${agora.getFullYear()}`;
    }

    const codOrc = String(det.codOrcamento || det.codOrc || app?.codOrcamento || "");
    const arrServ = Array.isArray(det.arrServ) && det.arrServ.length > 0
      ? det.arrServ
      : (Array.isArray(app?.arrServ) ? app.arrServ : []);

    const consultaPayload = {
      ...det,
      codAgenda: Number(codConsulta) || codConsulta,
      agenda: {
        hrIni: det.hrIni || app?.horario || "08:00",
        hrFim: det.hrFim || app?.hrFim || "08:30",
        sts: det.status || app?.statusFormatado || "Confirmado",
        dtAgd: dtAgdBr,
        arrServ,
        codOrc,
        codPlan: codOrc,
        servicos: det.lbServ || app?.lbServ || "",
        profiss: det.codProfiss || null,
        linkTeleatend: det.linkTeleatend || "",
        teleatendimento: Boolean(det.teleatendimento)
      }
    };

    const payload = {
      consulta: consultaPayload,
      status: novoStatus
    };

    const url = `https://app.bellesoftware.com.br/api/release/controller/Agenda/v1.0/atualizar_status?estabGeral=1`;
    console.log(`[AgendaAPI] 🔄 Alterando status #${codConsulta} para "${novoStatus}" (/atualizar_status)...`);
    const res = await fetch(url, {
      method: "PUT",
      headers: {
        "authorization": authTok,
        "content-type": "text/plain",
        "accept": "application/json, text/plain, */*"
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data && (data.vld === false || data.sucesso === false || data.error)) {
        const msgErro = data.msg || data.mensagem || data.error || "Alteração recusada pelo Belle.";
        console.warn(`[AgendaAPI] ❌ /atualizar_status recusado pelo Belle:`, data);
        return { success: false, error: msgErro, data };
      }
      console.log(`[AgendaAPI] ✅ Status #${codConsulta} alterado para "${novoStatus}" com sucesso!`, data);
      return { success: true, data };
    }

    const txt = await res.text().catch(() => "");
    console.warn(`[AgendaAPI] ❌ /atualizar_status HTTP ${res.status}:`, txt);
    return { success: false, error: txt || `HTTP ${res.status}` };
  } catch (err) {
    console.warn(`[AgendaAPI] ❌ Erro ao alterar status #${codConsulta}:`, err);
    return { success: false, error: err.message };
  }
}

export async function finalizarAtendimentoApi(token, codConsulta, codEstab = "1") {
  if (!codConsulta) return false;
  const authTok = token || state.currentToken || "";

  try {
    const resPainel = await fetch(`https://app.bellesoftware.com.br/api/release/controller/PainelAtend/v1.0/atendimento/${codConsulta}?origem=Painel%20de%20Atendimento&estabGeral=1`, {
      method: "PUT",
      headers: {
        "authorization": authTok,
        "content-type": "text/plain",
        "accept": "application/json, text/plain, */*"
      }
    });
    if (resPainel.ok) return true;
  } catch (e) {
    console.warn(`[Finalizar] Falha no PainelAtend, tentando rota agenda:`, e);
  }

  try {
    const res = await fetch(`https://app.bellesoftware.com.br/api/release/controller/Agenda/v1.0/agenda/${codConsulta}?estabGeral=1`, {
      method: "PUT",
      headers: {
        "authorization": authTok,
        "content-type": "application/json;charset=UTF-8",
        "accept": "application/json, text/plain, */*"
      },
      body: JSON.stringify({
        status: "finalizado"
      })
    });
    return res.ok;
  } catch (e) {
    console.warn(`Erro ao finalizar consulta #${codConsulta}:`, e);
    return false;
  }
}

/**
 * Normaliza o nome de uma área/serviço para correspondência robusta entre a tela e a API do Belle.
 */
export function normalizarNomeAreaParaMatch(str) {
  return String(str || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/^\d+\s*-\s*/, "") // remove prefixo de código "55556418 - "
    .replace(/\s*-\s*depila[cç][aã]o\s+a\s+laser.*/i, "") // remove sufixo "- depilação a laser"
    .replace(/\s*-\s*\d+\/\d+.*/, "") // remove sufixo de sessão "- 15/40"
    .replace(/\[.*?\]/g, "") // remove subzonas tipo "[Geral]"
    .replace(/[^a-z0-9]/g, "") // mantém apenas alfanumérico
    .trim();
}

/**
 * Verifica se um serviço retornado pelo Belle corresponde a uma área informada pelo formulário.
 */
export function servicoCorrespondeArea(servicoBelle, areaFiltro) {
  if (!servicoBelle || !areaFiltro) return false;

  const codBelle = String(servicoBelle.cod_servico || servicoBelle.codServ || servicoBelle.codServico || servicoBelle.id || "").trim();
  const codAlvo = String(areaFiltro.codServ || areaFiltro.cod_servico || areaFiltro.id || "").trim();

  // 1. Correspondência estrita por código se ambos tiverem código válido
  if (codBelle && codAlvo && codBelle === codAlvo) {
    return true;
  }

  // 2. Normalização textual profunda
  const nomeBelle = servicoBelle.nome || servicoBelle.servico || servicoBelle.nom_servico || servicoBelle.label || "";
  const nomeAlvo = areaFiltro.nomeArea || areaFiltro.nome || areaFiltro.servico || areaFiltro.area || "";

  const normBelle = normalizarNomeAreaParaMatch(nomeBelle);
  const normAlvo = normalizarNomeAreaParaMatch(nomeAlvo);

  if (!normBelle || !normAlvo) return false;
  if (normBelle === normAlvo) return true;
  if (normBelle.length >= 3 && normAlvo.length >= 3) {
    if (normBelle.includes(normAlvo) || normAlvo.includes(normBelle)) return true;
  }

  return false;
}

/**
 * Atualiza os serviços e vincula o atendente/profissional em um agendamento no Belle Software.
 * No /edicaoagenda edita ESTRITAMENTE os serviços não realizados e adiciona a profissional responsável.
 * Preserva 100% intactos dtAgenda, codSala, obSala, obCli e todos os demais metadados originais do Belle.
 */
export async function atualizarServicosAgendamentoApi(token, app, servicosOuOpcoes = null, codEstab = "1") {
  const authTok = token || state.currentToken || "";
  const codConsulta = app?.codConsulta || app?.id;
  if (!authTok || !codConsulta) return { success: false, error: "Dados insuficientes" };

  let areasParaRemover = [];
  let areasRealizadas = [];
  let servicosManter = null;
  let observacaoExtra = "";

  if (Array.isArray(servicosOuOpcoes)) {
    servicosManter = servicosOuOpcoes;
  } else if (servicosOuOpcoes && typeof servicosOuOpcoes === "object") {
    areasParaRemover = Array.isArray(servicosOuOpcoes.areasParaRemover) ? servicosOuOpcoes.areasParaRemover : [];
    areasRealizadas = Array.isArray(servicosOuOpcoes.areasRealizadas) ? servicosOuOpcoes.areasRealizadas : [];
    servicosManter = Array.isArray(servicosOuOpcoes.servicosManter) ? servicosOuOpcoes.servicosManter : null;
    observacaoExtra = String(servicosOuOpcoes.observacaoExtra || "").trim();
  }

  try {
    const detalhes = await buscarDetalhesAgendaApi(authTok, codConsulta, codEstab);
    if (!detalhes || typeof detalhes !== "object" || Object.keys(detalhes).length === 0) {
      console.warn(`[AgendaAPI] ⚠️ Não foi possível carregar os detalhes do agendamento #${codConsulta} no Belle.`);
      return { success: false, error: "Não foi possível carregar os detalhes do agendamento no Belle para edição segura." };
    }

    // 1. Identifica os serviços originais cadastrados no agendamento (isolamento estrito por consulta)
    let servicosOriginais = [];
    if (Array.isArray(detalhes.arrServ) && detalhes.arrServ.length > 0) {
      servicosOriginais = [...detalhes.arrServ];
    } else if (Array.isArray(detalhes.obServ) && detalhes.obServ.length > 0) {
      servicosOriginais = [...detalhes.obServ];
    } else if (Array.isArray(app?.arrServ) && app.arrServ.length > 0) {
      servicosOriginais = [...app.arrServ];
    } else if (Array.isArray(state.currentServicosAgendadosHoje) && state.currentServicosAgendadosHoje.length > 0) {
      servicosOriginais = state.currentServicosAgendadosHoje.filter(s => {
        return String(s.codAgendamento) === String(codConsulta);
      });
    }

    // 2. Aplica a remoção estrita das áreas não realizadas
    let servicosFinais = [];

    if (areasParaRemover.length > 0) {
      console.log(`[AgendaAPI] 🔍 Filtrando serviços do agendamento #${codConsulta}: ${areasParaRemover.length} área(s) marcada(s) para remoção.`);
      servicosFinais = servicosOriginais.filter(s => {
        const deveRemover = areasParaRemover.some(rem => servicoCorrespondeArea(s, rem));
        if (deveRemover) {
          console.log(`[AgendaAPI] ✂️ Área RETIRADA do agendamento: "${s.nome || s.servico}" (Cód: ${s.cod_servico || s.codServ || 'N/A'})`);
        }
        return !deveRemover;
      });
    } else if (Array.isArray(servicosManter) && servicosManter.length > 0) {
      servicosFinais = servicosManter;
    } else {
      servicosFinais = servicosOriginais;
    }

    // Se nenhuma área foi removida mas areasRealizadas foi informada com menos itens que o original, filtra pelas realizadas
    if (areasRealizadas.length > 0 && areasParaRemover.length === 0 && areasRealizadas.length < servicosOriginais.length) {
      servicosFinais = servicosOriginais.filter(s => {
        return areasRealizadas.some(r => servicoCorrespondeArea(s, r));
      });
    }

    // Trava de segurança: se a lista ficaria vazia, preserva os originais para nunca corromper ou apagar a consulta
    if (servicosFinais.length === 0 && servicosOriginais.length > 0) {
      console.warn("[AgendaAPI] ⚠️ Nenhum serviço restou no filtro. Mantendo os originais por segurança.");
      servicosFinais = servicosOriginais;
    }

    // 3. Preserva o horário e tempo originais da consulta na grade
    const hrIni = detalhes.hrIni || app?.horario || "00:00";
    const tempoFinal = Number(detalhes.tempo || app?.tempo || 30);
    const hrFimFinal = detalhes.hrFim || app?.hrFim || "00:30";

    // 4. Resolve atendente/profissional responsável
    const codProfAlvo = (state.currentCodUsuario && state.currentCodUsuario !== "master-admin")
      ? String(state.currentCodUsuario)
      : String(detalhes.codProfiss || app?.codProfissional || state.currentUserData?.cod_usuario || "");

    const nomProfAlvo = (state.currentCodUsuario && state.currentCodUsuario !== "master-admin" && state.currentUserName)
      ? String(state.currentUserName).trim()
      : String(detalhes.nomProf || app?.profissional || state.currentUserName || "Profissional").trim();

    // 5. Monta o payload oficial de /edicaoagenda preservando 100% dos dados originais
    const payloadEdicao = {
      ...detalhes,
      codAgenda: String(codConsulta),
      tpEdicao: "A",
      estab: String(detalhes.estab || codEstab || state.currentCodEstab || "1"),
      dtAgenda: detalhes.dtAgenda || app?.dataAgenda || state.currentDataAgenda,
      codSala: detalhes.codSala,
      obSala: detalhes.obSala,
      codCliente: detalhes.codCliente,
      obCli: detalhes.obCli,
      hrIni: hrIni,
      hrFim: hrFimFinal,
      tempo: tempoFinal,
      arrServ: servicosFinais,
      obServ: servicosFinais
    };

    // Mantém o status original no formato exato do Belle (nunca em minúsculo)
    if (detalhes.status || detalhes.statusAgendamento) {
      payloadEdicao.status = detalhes.status || detalhes.statusAgendamento;
    } else if (app?.statusFormatado) {
      payloadEdicao.status = app.statusFormatado;
    } else {
      payloadEdicao.status = "Marcado";
    }

    if (Array.isArray(detalhes.servicos)) {
      payloadEdicao.servicos = servicosFinais;
    }

    if (servicosFinais.length > 0) {
      payloadEdicao.lbServ = servicosFinais.map(s => s.nome || s.servico || s.label || "Serviço").join("<br>");
    }

    // 5b. Anexa observação operacional (ex.: tempo total de cabine e planos unificados) preservando a obs existente
    if (observacaoExtra) {
      const obsAtual = String(detalhes.obs || detalhes.observacao || "").trim();
      const novaObs = obsAtual
        ? (obsAtual.includes(observacaoExtra) ? obsAtual : `${obsAtual}\n${observacaoExtra}`)
        : observacaoExtra;
      payloadEdicao.obs = novaObs;
      if (detalhes.observacao !== undefined) {
        payloadEdicao.observacao = novaObs;
      }
    }

    // 6. Vincula estritamente a profissional/aplicadora responsável (Passo 12 do Belle)
    if (codProfAlvo) {
      payloadEdicao.codProfiss = codProfAlvo;
      payloadEdicao.nomProf = nomProfAlvo;
      if (detalhes.nomeProf !== undefined) payloadEdicao.nomeProf = nomProfAlvo;
      payloadEdicao.obProf = {
        label: `${codProfAlvo}-${nomProfAlvo}`.replace(/^-/, ''),
        value: {
          cod_usuario: codProfAlvo,
          nom_usuario: nomProfAlvo
        }
      };
    } else if (nomProfAlvo) {
      payloadEdicao.nomProf = nomProfAlvo;
      if (detalhes.nomeProf !== undefined) payloadEdicao.nomeProf = nomProfAlvo;
    }

    // 7. Validação prévia de plano no Belle (/validacao)
    const codOrcNum = Number(detalhes.codOrcamento || detalhes.codOrc || app?.codOrcamento || detalhes.obOrc?.cod_orcamento || 0);
    const codCliNum = Number(detalhes.codCliente || app?.codCliente || detalhes.obCli?.cod_paciente || 0);

    if (codOrcNum > 0 || detalhes.tpPlano === "orc" || detalhes.usaPlan) {
      try {
        const payloadValidacao = {
          codAgenda: String(codConsulta),
          status: detalhes.status || "Marcado",
          codOrc: codOrcNum,
          codCli: codCliNum,
          arrServ: servicosFinais,
          statusAlterado: detalhes.status || "Marcado"
        };
        console.log(`[AgendaAPI] 📤 Validando alteração de serviços de plano no Belle (/validacao):`, payloadValidacao);
        await validarAgendamentoApi(authTok, payloadValidacao, codEstab);
      } catch (eVal) {
        console.warn("[AgendaAPI] Aviso ao chamar /validacao:", eVal);
      }
      payloadEdicao.planVld = true;
      payloadEdicao.servVld = true;
      payloadEdicao.stsVld = true;
    }

    // 8. Se e SOMENTE se o agendamento já possuía obOrc nativo do Belle, filtra seus serviços
    if (detalhes.obOrc && Array.isArray(detalhes.obOrc.servicos)) {
      const obOrcFiltrado = detalhes.obOrc.servicos.filter(os => {
        if (areasParaRemover.length > 0) {
          const deveRemover = areasParaRemover.some(rem => servicoCorrespondeArea(os, rem));
          return !deveRemover;
        }
        return servicosFinais.some(sf => servicoCorrespondeArea(os, sf));
      });

      payloadEdicao.obOrc = {
        ...detalhes.obOrc,
        servicos: obOrcFiltrado
      };
      console.log(`[AgendaAPI] 📦 obOrc.servicos sincronizado: ${obOrcFiltrado.length} de ${detalhes.obOrc.servicos.length} mantido(s).`);
    }

    console.log(`[AgendaAPI] 🔄 Enviando /edicaoagenda #${codConsulta} (Atendente: ${nomProfAlvo}, ${servicosFinais.length} serviços mantidos):`, payloadEdicao);
    let res = await salvarEdicaoAgendaApi(authTok, payloadEdicao, codEstab);

    // Fallback: Se falhou e tinha obOrc alterado, tenta enviar com o obOrc original preservado
    if (!res || !res.success) {
      if (detalhes.obOrc) {
        console.warn(`[AgendaAPI] ⚠️ Primeira tentativa de /edicaoagenda recusada (${res?.error}). Tentando fallback preservando obOrc original...`);
        const payloadFallback = {
          ...payloadEdicao,
          obOrc: detalhes.obOrc
        };
        const resFallback = await salvarEdicaoAgendaApi(authTok, payloadFallback, codEstab);
        if (resFallback && resFallback.success) {
          console.log(`[AgendaAPI] ✅ Fallback com obOrc original aceito com sucesso pelo Belle!`);
          res = resFallback;
        }
      }
    }

    if (res && res.success) {
      return {
        success: true,
        codConsulta: res.codConsulta || codConsulta,
        servicosAtualizados: servicosFinais,
        data: res.data
      };
    }

    return { success: false, error: res?.error || "Erro ao salvar agendamento no Belle" };
  } catch (err) {
    console.warn("Erro ao atualizar agendamento com atendente e serviços:", err);
    return { success: false, error: err.message };
  }
}

