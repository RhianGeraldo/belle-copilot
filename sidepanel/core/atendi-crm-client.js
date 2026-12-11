/**
 * BELLE COPILOT - INTEGRAÇÃO CRM ATENDI (API REST /api/crm/cards)
 * Envia orçamentos e oportunidades criadas na cabine diretamente para o funil de Revenda no Atendi CRM.
 */

import { state } from './state.js';

const ATENDI_CRM_CARDS_ENDPOINT = "https://atendiai.vercel.app/api/crm/cards";
const ATENDI_CABIN_SESSIONS_ENDPOINT = "https://atendiai.vercel.app/api/cabin/sessions";
const ATENDI_MCP_ENDPOINT = "https://atendiai.vercel.app/api/mcp";
const ATENDI_API_TOKEN = "atendi_mcp_live_b68594087b29c17a3cd6d1a505d9d9d8421fe09a7bde91efeb6ba5c2beb9b244";

// Funil e etapa oficiais de Revenda (Cabine) no Atendi CRM
const ATENDI_PIPELINE_ID = "0150a619-958a-4c98-83c9-2aed6b2e3fa4";
const ATENDI_STAGE_ID_ORCAMENTO = "aba63613-b95e-4dd4-9f4c-3c1fdd6048b2";
const ATENDI_FUNIL_NOME = "Revenda";
const ATENDI_ETAPA_NOME = "Orçamento Gerado";

// Mapeamento das unidades conhecidas da rede
const MAPEAMENTO_UNIDADES = {
  "aracruz": "5798b389-93f9-48b5-80f9-8fb44233869e",
  "linhares": "707d0c9e-5ba4-44ca-b60d-e5568de46016",
  "mantena": "6718e8d4-b5d1-4488-8b66-9a43b8b015b8",
  "sao mateus": "5d947eb7-dfd2-4c08-a142-cc6af8d0b22c",
  "so-mateus": "5d947eb7-dfd2-4c08-a142-cc6af8d0b22c",
  "serra": "3141d1b4-bf15-439a-8c69-88c6d848cd90"
};

/**
 * Invoca uma ferramenta exposta no endpoint MCP do Atendi (mantido para compatibilidade)
 */
export async function chamarFerramentaAtendiMcp(toolName, args = {}) {
  const payload = {
    jsonrpc: "2.0",
    method: "tools/call",
    params: {
      name: toolName,
      arguments: args
    },
    id: Date.now()
  };

  const res = await fetch(ATENDI_MCP_ENDPOINT, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${ATENDI_API_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Erro HTTP ${res.status} ao chamar Atendi MCP: ${txt}`);
  }

  const json = await res.json();
  if (json.error) {
    throw new Error(`Erro MCP Atendi: ${json.error.message || JSON.stringify(json.error)}`);
  }

  const contentText = json.result?.content?.[0]?.text;
  if (contentText) {
    try {
      return JSON.parse(contentText);
    } catch (e) {
      return contentText;
    }
  }

  return json.result;
}

const NOMES_OFICIAIS_UNIDADES = {
  "5798b389-93f9-48b5-80f9-8fb44233869e": "Aracruz",
  "707d0c9e-5ba4-44ca-b60d-e5568de46016": "Linhares",
  "6718e8d4-b5d1-4488-8b66-9a43b8b015b8": "Mantena",
  "5d947eb7-dfd2-4c08-a142-cc6af8d0b22c": "São Mateus",
  "3141d1b4-bf15-439a-8c69-88c6d848cd90": "Serra"
};

/**
 * Resolve o UUID e o Nome da unidade no Atendi com base na unidade ativa do Belle
 */
function resolverUnidadeAtendi() {
  const fontesNome = [
    state.currentUnidadeDados?.nome,
    state.currentClinicaNome,
    state.currentEstabelecimentos?.find(e => String(e.cod) === String(state.currentCodEstab))?.nome
  ].filter(Boolean).map(s => String(s).toLowerCase());

  // Procura casamentos nas fontes de nomes
  for (const nome of fontesNome) {
    for (const [chave, uuid] of Object.entries(MAPEAMENTO_UNIDADES)) {
      if (nome.includes(chave)) {
        return {
          uuid,
          nome: NOMES_OFICIAIS_UNIDADES[uuid] || "Aracruz"
        };
      }
    }
  }

  // Mapeamento por código da filial do Belle se houver
  const codNum = String(state.currentCodEstab || state.unidadeAbaBelle || "").trim();
  if (codNum === "1") return { uuid: MAPEAMENTO_UNIDADES["aracruz"], nome: "Aracruz" };
  if (codNum === "3") return { uuid: MAPEAMENTO_UNIDADES["linhares"], nome: "Linhares" };
  if (codNum === "4") return { uuid: MAPEAMENTO_UNIDADES["sao mateus"], nome: "São Mateus" };
  if (codNum === "5") return { uuid: MAPEAMENTO_UNIDADES["serra"], nome: "Serra" };
  if (codNum === "6") return { uuid: MAPEAMENTO_UNIDADES["mantena"], nome: "Mantena" };

  // Fallback padrão: Aracruz
  const defaultUuid = "5798b389-93f9-48b5-80f9-8fb44233869e";
  return {
    uuid: defaultUuid,
    nome: NOMES_OFICIAIS_UNIDADES[defaultUuid] || "Aracruz"
  };
}

/**
 * Cria o card (oportunidade + contato) diretamente no Atendi CRM via API REST /api/crm/cards
 */
export async function registrarOportunidadeNoAtendiCrm({
  clienteNome = "Cliente",
  telefone = "",
  email = "",
  nomePlano = "Orçamento Laser",
  valorEstimado = 0,
  condicaoPagamento = "",
  areasMencionadas = [],
  sessoes = 0,
  resumoMaca = "",
  relatoTexto = "",
  aplicadoraNome = ""
}) {
  const { uuid: unidadeId, nome: unidadeNomeOficial } = resolverUnidadeAtendi();
  const nomeAplicadoraFinal = (aplicadoraNome || state.currentUserName || "Aplicadora").trim();

  // Normaliza telefone mantendo apenas dígitos (remove prefixo 55 se vier com 12-13 dígitos para casar com formato DDD+Número)
  let telLimpo = String(telefone || "").replace(/\D/g, "");
  if (telLimpo.length >= 12 && telLimpo.startsWith("55")) {
    telLimpo = telLimpo.slice(2);
  }

  // Calcula valor total cheio
  let valorNumerico = 0;
  if (typeof valorEstimado === "number" && !isNaN(valorEstimado)) {
    valorNumerico = valorEstimado;
  } else if (typeof valorEstimado === "string") {
    const strVal = valorEstimado.trim();
    const matchParcelas = strVal.match(/(\d{1,2})\s*(?:x|vezes(?:\s*de)?)\s*(?:R\$\s*)?(\d+(?:[.,]\d{1,2})?)/i);
    if (matchParcelas) {
      const qtd = parseInt(matchParcelas[1], 10) || 1;
      const valorUnit = parseFloat(matchParcelas[2].replace(",", ".")) || 0;
      valorNumerico = Math.round(qtd * valorUnit * 100) / 100;
    } else {
      let limpo = strVal.replace(/[^\d,\.]/g, "");
      if (limpo.includes(",") && limpo.includes(".")) {
        limpo = limpo.replace(/\./g, "").replace(",", ".");
      } else if (limpo.includes(",")) {
        limpo = limpo.replace(",", ".");
      }
      valorNumerico = parseFloat(limpo) || 0;
    }
  }

  // Fallback: se o relato mencionar parcelas (ex: "12x de 89,90") e o valor extraído for apenas 1 parcela
  if (relatoTexto || resumoMaca) {
    const textoAnalise = `${relatoTexto || ""} ${resumoMaca || ""}`;
    const matchRelatoParcela = textoAnalise.match(/(\d{1,2})\s*(?:x|vezes(?:\s*de)?)\s*(?:R\$\s*)?(\d+(?:[.,]\d{1,2})?)/i);
    if (matchRelatoParcela) {
      const qtd = parseInt(matchRelatoParcela[1], 10) || 1;
      const valorUnit = parseFloat(matchRelatoParcela[2].replace(",", ".")) || 0;
      const totalCalculado = Math.round(qtd * valorUnit * 100) / 100;
      if (totalCalculado > 0 && (valorNumerico === 0 || Math.abs(valorNumerico - valorUnit) < 0.05)) {
        valorNumerico = totalCalculado;
      }
    }
  }

  let nomeBaseOportunidade = String(nomePlano || "Orçamento").trim();
  nomeBaseOportunidade = nomeBaseOportunidade.replace(/^cabine\s*[-–—:]\s*/i, "").trim();

  const primeiroNome = clienteNome ? clienteNome.split(" ")[0].trim() : "Cliente";
  const tituloOportunidade = `Cabine - ${nomeBaseOportunidade} — ${primeiroNome}`;

  // Monta observação estruturada para o card no CRM
  const partesObs = [];
  partesObs.push(`📍 Oportunidade gerada na Cabine (Belle Copilot)`);
  partesObs.push(`• Unidade: ${unidadeNomeOficial || "Unidade"}`);
  partesObs.push(`• Cliente: ${clienteNome}`);
  partesObs.push(`• Aplicadora: ${nomeAplicadoraFinal}`);
  partesObs.push(`• Plano / Procedimento: ${nomeBaseOportunidade}`);
  if (valorNumerico > 0) {
    const valorFmt = valorNumerico.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const condicaoFmt = condicaoPagamento ? ` (${condicaoPagamento})` : "";
    partesObs.push(`• Valor Previsto: ${valorFmt}${condicaoFmt}`);
  }
  if (areasMencionadas && areasMencionadas.length > 0) {
    partesObs.push(`• Áreas Identificadas: ${Array.isArray(areasMencionadas) ? areasMencionadas.join(", ") : areasMencionadas}`);
  }
  if (sessoes && sessoes > 0) {
    partesObs.push(`• Sessões: ${sessoes} sessões`);
  }
  const relatoObservacao = resumoMaca || relatoTexto || "";
  if (relatoObservacao) {
    partesObs.push(`• Conversa na Cabine: "${relatoObservacao}"`);
  }
  const observacoesOportunidade = partesObs.join("\n");

  const unidadeTag = String(unidadeNomeOficial || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  const contactPayload = {
    name: String(clienteNome || "Cliente").trim(),
    source: "Belle Copilot - Cabine",
    tags: ["cabine", "revenda", ...(unidadeTag ? [unidadeTag] : [])]
  };
  if (telLimpo.length >= 10) {
    contactPayload.phone = telLimpo;
  }
  if (email && String(email).includes("@")) {
    contactPayload.email = String(email).trim();
  }

  const aplicadoraBelleCode = String(
    state.currentUserData?.cod_usuario ||
    state.currentUserData?.login ||
    state.currentCodUsuario ||
    ""
  ).trim() || null;

  const bodyPayload = {
    pipeline_id: ATENDI_PIPELINE_ID,
    stage_id: ATENDI_STAGE_ID_ORCAMENTO,
    unit_id: unidadeId,
    unit_name: unidadeNomeOficial,
    owner_belle_code: aplicadoraBelleCode,
    owner_name: nomeAplicadoraFinal,
    title: tituloOportunidade,
    value: valorNumerico,
    notes: observacoesOportunidade,
    avoid_duplicate: true,
    update_if_duplicate: true,
    contact: contactPayload
  };

  const res = await fetch(ATENDI_CRM_CARDS_ENDPOINT, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${ATENDI_API_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(bodyPayload)
  });

  const rawText = await res.text();
  let respJson = null;
  try {
    respJson = rawText ? JSON.parse(rawText) : null;
  } catch (e) {
    respJson = null;
  }

  if (!res.ok) {
    const detalhe = respJson?.error || respJson?.message || rawText || `HTTP ${res.status}`;
    throw new Error(`Falha ao criar card no Atendi CRM (${res.status}): ${detalhe}`);
  }

  return {
    sucesso: true,
    atualizadoExistente: Boolean(respJson?.updated),
    contatoId: respJson?.contact?.id || respJson?.contact_id || respJson?.data?.contact_id || null,
    oportunidadeId: respJson?.opportunity?.id || respJson?.id || respJson?.card?.id || respJson?.data?.id || null,
    titulo: tituloOportunidade,
    valorNumerico,
    valorFormatado: valorNumerico > 0
      ? valorNumerico.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : "A definir",
    funilNome: respJson?.pipeline?.name || ATENDI_FUNIL_NOME,
    etapaNome: respJson?.stage?.name || ATENDI_ETAPA_NOME,
    unidadeNome: unidadeNomeOficial || "Aracruz",
    aplicadoraNome: nomeAplicadoraFinal
  };
}

/**
 * Envia a telemetria completa da sessão da cabine (transcrição, linha do tempo da IA,
 * tempo em cabine, áreas e vínculo com a oportunidade CRM) para auditoria no Atendi.
 */
export async function registrarSessaoCabineNoAtendi(payload = {}) {
  const { uuid: unidadeId, nome: unidadeNomeOficial } = resolverUnidadeAtendi();
  const aplicadoraNome = String(payload.applicator_name || state.currentUserName || "Aplicadora").trim();
  const aplicadoraBelleCode = String(
    payload.applicator_belle_code ||
    state.currentUserData?.cod_usuario ||
    state.currentUserData?.login ||
    state.currentCodUsuario ||
    ""
  ).trim() || null;

  const body = {
    unit_id: unidadeId,
    unit_name: unidadeNomeOficial || payload.unit_name || null,
    applicator_name: aplicadoraNome,
    applicator_belle_code: aplicadoraBelleCode,
    ...payload
  };

  const res = await fetch(ATENDI_CABIN_SESSIONS_ENDPOINT, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${ATENDI_API_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error || `HTTP ${res.status} ao salvar sessão da cabine`);
  }
  return json;
}

/**
 * Anexa a URL do áudio salvo no Google Drive à sessão da cabine já criada no Atendi.
 */
export async function anexarAudioSessaoCabineNoAtendi(sessionId, { url = "", fileId = "" } = {}) {
  if (!sessionId || (!url && !fileId)) return null;
  const res = await fetch(`${ATENDI_CABIN_SESSIONS_ENDPOINT}/${encodeURIComponent(sessionId)}`, {
    method: "PATCH",
    headers: {
      "Authorization": `Bearer ${ATENDI_API_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      audio_drive_url: url || null,
      audio_drive_file_id: fileId || null
    })
  });
  return res.json().catch(() => null);
}

// ================= CONTEXTO COMERCIAL AO VIVO (MCP ATENDIAI) =================
const ATENDI_CONTEXTO_STORAGE_KEY = "belle_atendi_contexto_comercial_v1";
const ATENDI_CONTEXTO_TTL_MS = 30 * 60 * 1000; // 30 minutos
let contextoComercialMemoria = null;
let promessaContextoEmAndamento = null;

function extrairSecaoPlaybook(textoCompleto, tituloSecao) {
  if (!textoCompleto || typeof textoCompleto !== "string") return "";
  const idx = textoCompleto.indexOf(tituloSecao);
  if (idx < 0) return "";
  const resto = textoCompleto.slice(idx);
  const proxSecao = resto.slice(tituloSecao.length).search(/\n\[CATEGORIA:/);
  return proxSecao > 0 ? resto.slice(0, tituloSecao.length + proxSecao).trim() : resto.trim();
}

/**
 * Carrega e faz cache do contexto comercial oficial da empresa direto do MCP do AtendiAi:
 * - Base da Empresa (serviços, pagamento, ética, campanhas vigentes)
 * - Estratégia de Vendas (campanha ativa, brinde oficial, cross-sell)
 * - Catálogo de Serviços Ativos (combos, áreas, parcelas, sales_pitch)
 * - Playbook de Contorno de Objeções
 */
export async function carregarContextoComercialAtendi({ forcar = false } = {}) {
  const agora = Date.now();

  if (!forcar && contextoComercialMemoria && (agora - contextoComercialMemoria.carregadoEm) < ATENDI_CONTEXTO_TTL_MS) {
    return contextoComercialMemoria;
  }

  if (!forcar) {
    try {
      const raw = sessionStorage.getItem(ATENDI_CONTEXTO_STORAGE_KEY);
      if (raw) {
        const cached = JSON.parse(raw);
        if (cached && cached.carregadoEm && (agora - cached.carregadoEm) < ATENDI_CONTEXTO_TTL_MS) {
          contextoComercialMemoria = cached;
          return cached;
        }
      }
    } catch (e) {}
  }

  if (promessaContextoEmAndamento && !forcar) {
    return promessaContextoEmAndamento;
  }

  promessaContextoEmAndamento = (async () => {
    try {
      const [resBase, resEstrategia, resCatalogo, resPlaybook] = await Promise.allSettled([
        chamarFerramentaAtendiMcp("consultar_base_ia_empresa", {}),
        chamarFerramentaAtendiMcp("consultar_estrategia_vendas", {}),
        chamarFerramentaAtendiMcp("listar_servicos_catalogo", { somente_ativos: true }),
        chamarFerramentaAtendiMcp("consultar_playbook", {})
      ]);

      const baseRaw = resBase.status === "fulfilled" ? resBase.value : null;
      const estrategiaRaw = resEstrategia.status === "fulfilled" ? resEstrategia.value : null;
      const catalogoRaw = resCatalogo.status === "fulfilled" ? resCatalogo.value : null;
      const playbookRaw = resPlaybook.status === "fulfilled" ? resPlaybook.value : null;

      const baseEmp = baseRaw?.base_empresa || {};
      const campanhasVigentes = Array.isArray(baseRaw?.skills_e_campanhas)
        ? baseRaw.skills_e_campanhas.filter(c => c.ativa || c.status === "vigente").map(c => ({
            titulo: c.titulo,
            inicio: c.inicio,
            fim: c.fim,
            gatilho: c.gatilho
          }))
        : [];

      const servicosAtivos = Array.isArray(catalogoRaw?.servicos)
        ? catalogoRaw.servicos.map(s => ({
            nome: s.name,
            papel: s.strategic_role,
            areas: Array.isArray(s.areas) ? s.areas : [],
            sessoes: s.sessions_count || 10,
            parcelamento: s.installment_text || "",
            brinde: s.bonus_gift || "",
            pitch: s.sales_pitch || ""
          }))
        : [];

      const playbookTexto = String(playbookRaw?.playbook_resumo || "");
      const playbookObjecoes = extrairSecaoPlaybook(playbookTexto, "[CATEGORIA: SCRIPTS DE CONTORNO DE OBJEÇÕES]");
      const playbookPrecos = extrairSecaoPlaybook(playbookTexto, "[CATEGORIA: REGRAS DE PREÇOS & CONDIÇÕES COMERCIAIS]");

      const consolidado = {
        conectado: Boolean(baseRaw || estrategiaRaw || catalogoRaw || playbookRaw),
        carregadoEm: Date.now(),
        empresa: estrategiaRaw?.empresa || "Rede Estética & Laser",
        campanhaAtiva: estrategiaRaw?.campanha_ativa || "",
        brindeOficial: estrategiaRaw?.brinde_oficial_fechamento || "",
        descontoCrossSell: estrategiaRaw?.desconto_cross_sell_percentual ?? null,
        diretrizesVenda: estrategiaRaw?.diretrizes_venda_consultiva || "",
        servicosAtendidos: baseEmp.servicos_atendidos || "",
        servicosNaoAtendidos: baseEmp.servicos_nao_atendidos || "",
        regrasPagamento: baseEmp.regras_pagamento || "",
        eticaProibicoes: baseEmp.etica_e_proibicoes || "",
        tomDeVoz: baseEmp.tom_de_voz || "",
        campanhasVigentes,
        servicosAtivos,
        playbookObjecoes: playbookObjecoes.slice(0, 7000),
        playbookPrecos: playbookPrecos.slice(0, 2000)
      };

      contextoComercialMemoria = consolidado;
      try {
        sessionStorage.setItem(ATENDI_CONTEXTO_STORAGE_KEY, JSON.stringify(consolidado));
      } catch (e) {}

      console.log(`[Atendi MCP] ✅ Contexto comercial sincronizado (${servicosAtivos.length} serviços ativos, campanha: ${consolidado.campanhaAtiva || "padrão"}).`);
      return consolidado;
    } catch (err) {
      console.warn("[Atendi MCP] Falha ao sincronizar contexto comercial:", err);
      return contextoComercialMemoria || { conectado: false, servicosAtivos: [], campanhasVigentes: [] };
    } finally {
      promessaContextoEmAndamento = null;
    }
  })();

  return promessaContextoEmAndamento;
}
