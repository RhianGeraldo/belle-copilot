/**
 * BELLE COPILOT — MODO CABINE (TELA CHEIA PARA APLICADORAS)
 * Reaproveita 100% da infraestrutura de sessão, APIs e segurança clínica do Belle Copilot.
 */

import { state, definirArrGrid, arrGridDaUnidade } from '../sidepanel/core/state.js';
import { resolverSessaoBelle, aplicarSessaoNoEstado } from '../sidepanel/core/session.js';
import {
  buscarDadosUsuarioApi,
  buscarGridSalaApi,
  buscarAgendaApi,
  montarArrGridDeGridSala,
  buscarParametrosLaserApi,
  buscarSaldoVendaPlanoApi,
  buscarVendasPlanosClienteApi,
  buscarDadosClienteApi,
  salvarParametrosLaserEmLoteApi,
  atualizarServicosAgendamentoApi,
  alterarStatusAgendamentoApi,
  finalizarAtendimentoApi,
  normalizarNomeAreaParaMatch
} from '../sidepanel/core/api-client.js';
import { processarItensAgenda, ehAgendamentoAvaliacao } from '../sidepanel/views/agenda-view.js';
import {
  extrairSubzonasHistorico,
  isRegistroDeHoje,
  normalizarDataParaIso,
  verificarParametrosObrigatorios,
  verificarEvolucaoParametros
} from '../sidepanel/engines/laser-safety.js';
import { consolidarPerfilClinicoCompleto } from '../sidepanel/engines/cadencia-ofertas.js';
import { normalizarSexo } from '../sidepanel/engines/catalogo-areas.js';
import {
  gerarRoteiroLiveCoachCabineIa,
  atualizarLiveCoachPeloAudioIa,
  falaCabineEhSegura
} from '../sidepanel/core/ai-client.js';
import {
  carregarContextoComercialAtendi,
  registrarSessaoCabineNoAtendi,
  anexarAudioSessaoCabineNoAtendi
} from '../sidepanel/core/atendi-crm-client.js';
import {
  inicializarModalLancamentoOrcamento,
  abrirModalLancamentoOrcamento
} from '../sidepanel/components/modal-lancar-orcamento.js';
import {
  iniciarGravacaoCabine,
  capturarBlobGravacaoAtual,
  enviarBlobGravacaoParaDrive,
  cancelarGravacaoCabine
} from './audio-recorder.js';

// ================= ELEMENTOS DO DOM =================
const elUnidadeNome = document.getElementById("cab-unidade-nome");
const elUsuarioNome = document.getElementById("cab-usuario-nome");
const elSelectSala = document.getElementById("cab-select-sala");
const elClock = document.getElementById("cab-clock");
const elBtnVoltarBelle = document.getElementById("cab-btn-voltar-belle");
const elBtnPrevDay = document.getElementById("cab-btn-prev-day");
const elBtnNextDay = document.getElementById("cab-btn-next-day");
const elBtnToday = document.getElementById("cab-btn-today");
const elBtnDatePicker = document.getElementById("cab-btn-date-picker");
const elDateInput = document.getElementById("cab-date-input");

const elTabLive = document.getElementById("cab-tab-live");
const elTabHistory = document.getElementById("cab-tab-history");
const elBadgeAtendidos = document.getElementById("cab-badge-atendidos");
const elViewLive = document.getElementById("cab-view-live");
const elViewHistory = document.getElementById("cab-view-history");

const elLeftFila = document.getElementById("cab-left-fila");
const elLeftHistorico = document.getElementById("cab-left-historico");
const elCountAguardando = document.getElementById("cab-count-aguardando");
const elCountConfirmado = document.getElementById("cab-count-confirmado");
const elDataLabel = document.getElementById("cab-data-label");
const elBtnRefresh = document.getElementById("cab-btn-refresh");
const elFilaLista = document.getElementById("cab-fila-lista");

const elHistDataBadge = document.getElementById("cab-hist-data-badge");
const elHistLista = document.getElementById("cab-hist-lista");

const elRightIdle = document.getElementById("cab-right-idle");
const elRightActive = document.getElementById("cab-right-active");
const elIdleTitle = document.getElementById("cab-idle-title");
const elIdleSubtitle = document.getElementById("cab-idle-subtitle");
const elNextPreview = document.getElementById("cab-next-preview");
const elNextStatus = document.getElementById("cab-next-status");
const elNextTime = document.getElementById("cab-next-time");
const elNextMulti = document.getElementById("cab-next-multi");
const elNextName = document.getElementById("cab-next-name");
const elNextPlanos = document.getElementById("cab-next-planos");
const elNextAreas = document.getElementById("cab-next-areas");
const elBtnIniciarProxima = document.getElementById("cab-btn-iniciar-proxima");
const elBtnMarcarFalhou = document.getElementById("cab-btn-marcar-falhou");

const elSessionBanner = document.getElementById("cab-session-banner");
const elAtendNome = document.getElementById("cab-atend-nome");
const elAtendMultiBadge = document.getElementById("cab-atend-multi-badge");
const elAtendStatusBadge = document.getElementById("cab-atend-status-badge");
const elAtendSubline = document.getElementById("cab-atend-subline");
const elAtendPlanos = document.getElementById("cab-atend-planos");
const elTimerValue = document.getElementById("cab-timer-value");
const elTimerAlert = document.getElementById("cab-timer-alert");
const elTimerMeta = document.getElementById("cab-timer-meta");

const elAtendQtdServicos = document.getElementById("cab-atend-qtd-servicos");
const elAtendSaldos = document.getElementById("cab-atend-saldos");
const elAtendCardOfertas = document.getElementById("atend-card-ofertas");
const elAtendQtdParams = document.getElementById("cab-atend-qtd-params");
const elAtendStatusSalvar = document.getElementById("cab-atend-status-salvar");
const elAtendForms = document.getElementById("cab-atend-forms");
const elBtnVoltarFila = document.getElementById("cab-btn-voltar-fila");
const elBtnLancarOrcamentoFooter = document.getElementById("btn-lancar-orcamento-consolidado");
const elBtnFinalizar = document.getElementById("cab-btn-finalizar");

const elKpiFinalizados = document.getElementById("cab-kpi-finalizados");
const elKpiAguardando = document.getElementById("cab-kpi-aguardando");
const elKpiConfirmados = document.getElementById("cab-kpi-confirmados");
const elKpiFaltas = document.getElementById("cab-kpi-faltas");
const elHistTbody = document.getElementById("cab-hist-tbody");
const elBtnRefreshHist = document.getElementById("cab-btn-refresh-hist");

const elModalTrava = document.getElementById("cab-modal-trava");
const elModalTravaLista = document.getElementById("cab-modal-trava-lista");
const elBtnTravaCancelar = document.getElementById("cab-btn-trava-cancelar");
const elBtnTravaConfirmar = document.getElementById("cab-btn-trava-confirmar");

const elModalFalhou = document.getElementById("cab-modal-falhou");
const elModalFalhouTexto = document.getElementById("cab-modal-falhou-texto");
const elBtnFalhouCancelar = document.getElementById("cab-btn-falhou-cancelar");
const elBtnFalhouConfirmar = document.getElementById("cab-btn-falhou-confirmar");

const elWaitingFlashBorder = document.getElementById("cab-waiting-flash-border");
const elWaitingToast = document.getElementById("cab-waiting-toast");
const elWaitingToastName = document.getElementById("cab-waiting-toast-name");
const elBtnDismissWaiting = document.getElementById("cab-btn-dismiss-waiting");

// ================= ESTADO LOCAL DA CABINE =================
let salaSelecionada = "todas";
let filaAgrupada = [];
let grupoSelecionadoPreview = null;
let grupoAtivo = null; // { key, clienteNome, codCliente, agendamentos: [...], servicosUnificados: [...], metaMin }
let historicoLaserAtivo = [];
let saldosAtivosCabine = [];
let sexoClienteAtivo = null;
let timerInterval = null;
let sessaoInicioMs = null;
let finalizando = false;
let callbackConfirmarTrava = null;
const rascunhoCabinePorGrupo = new Map(); // Preserva tudo que foi digitado por grupo/cliente
const orcamentoLancadoPorGrupo = new Map(); // Guarda opportunity_id, valor e resumo lançados no CRM
let chavesAguardandoConhecidas = new Set();
let primeiraCargaFilaConcluida = false;
let alertaAguardandoAtivo = false;

// ================= UTILITÁRIOS =================
function obterDataLocalHojeIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function obterDataHojeIso() {
  return normalizarDataParaIso(state.currentDataAgenda) || obterDataLocalHojeIso();
}

function atualizarLabelDataCabine(dataIso) {
  if (elDateInput && elDateInput.value !== dataIso) {
    elDateInput.value = dataIso;
  }
  if (elDataLabel) {
    elDataLabel.textContent = formatarDataPtBr(dataIso);
  }
}

async function alterarDataCabine(novaDataIso) {
  const iso = normalizarDataParaIso(novaDataIso);
  if (!iso) return;
  if (grupoAtivo) {
    voltarParaFila();
  }
  primeiraCargaFilaConcluida = false;
  silenciarAlertaAguardando();
  state.currentDataAgenda = iso;
  atualizarLabelDataCabine(iso);
  if (elFilaLista) {
    elFilaLista.innerHTML = `<div class="cabine-empty-state"><div class="cabine-spinner"></div><p>Carregando agenda de ${formatarDataPtBr(iso)}...</p></div>`;
  }
  await carregarAgendaCabine();
}

function deslocarDataCabine(deltaDias) {
  const atual = obterDataHojeIso();
  const [y, m, d] = atual.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDias);
  const novaIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  alterarDataCabine(novaIso);
}

function formatarDataPtBr(iso) {
  if (!iso) return "";
  const limpo = String(iso).split(" ")[0].split("T")[0];
  if (limpo.includes("/")) return limpo;
  const [y, m, d] = limpo.split("-");
  return (y && m && d) ? `${d}/${m}/${y}` : limpo;
}

function formatarTimer(segundos) {
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

let sharedAudioCtx = null;

function obterAudioCtx() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

// Desbloqueia o áudio do navegador no primeiro clique da aplicadora na tela da Cabine
document.addEventListener("pointerdown", () => { obterAudioCtx(); }, { once: true });

async function playChime(tipo = "start") {
  try {
    const ctx = obterAudioCtx();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      try { await ctx.resume(); } catch (e) {}
    }
    if (ctx.state !== "running") {
      if (tipo === "waiting") {
        // Fallback: pede para a página principal (já desbloqueada pelo clique) tocar o alerta
        try { window.parent.postMessage({ type: "BELLE_CABINE_PLAY_ALERT_SOUND" }, "*"); } catch (e) {}
      }
      return false;
    }

    const now = ctx.currentTime;
    if (tipo === "waiting") {
      // Toque duplo bem claro e audível (ding-dong x2) para chegada de cliente
      const notas = [
        { f: 880, t: 0, d: 0.22 },
        { f: 1174.66, t: 0.22, d: 0.34 },
        { f: 880, t: 0.62, d: 0.22 },
        { f: 1174.66, t: 0.84, d: 0.42 }
      ];
      notas.forEach(n => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "triangle";
        o.connect(g);
        g.connect(ctx.destination);
        o.frequency.setValueAtTime(n.f, now + n.t);
        g.gain.setValueAtTime(0.45, now + n.t);
        g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        o.start(now + n.t);
        o.stop(now + n.t + n.d);
      });
      return true;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    if (tipo === "finish") {
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.12);
      osc.frequency.setValueAtTime(783.99, now + 0.24);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.45);
    } else {
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.1);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    }
    return true;
  } catch (e) {
    if (tipo === "waiting") {
      try { window.parent.postMessage({ type: "BELLE_CABINE_PLAY_ALERT_SOUND" }, "*"); } catch (_) {}
    }
    return false;
  }
}

function iniciarRelogio() {
  const atualizar = () => {
    const d = new Date();
    if (elClock) {
      elClock.textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
    }
  };
  atualizar();
  setInterval(atualizar, 1000);
}

let waitingSoundInterval = null;

function dispararAlertaNovoAguardando(novosGrupos) {
  if (!Array.isArray(novosGrupos) || novosGrupos.length === 0) return;
  alertaAguardandoAtivo = true;
  playChime("waiting");

  if (waitingSoundInterval) clearInterval(waitingSoundInterval);
  waitingSoundInterval = setInterval(() => {
    if (alertaAguardandoAtivo) {
      playChime("waiting");
    } else {
      clearInterval(waitingSoundInterval);
      waitingSoundInterval = null;
    }
  }, 6000);

  const nomes = novosGrupos.map(g => g.clienteNome).join(", ");
  if (elWaitingToastName) {
    elWaitingToastName.textContent = novosGrupos.length > 1
      ? `${novosGrupos.length} clientes aguardando: ${nomes}`
      : `${nomes} está aguardando para entrar`;
  }
  if (elWaitingFlashBorder) elWaitingFlashBorder.style.display = "block";
  if (elWaitingToast) elWaitingToast.style.display = "flex";

  try {
    window.parent.postMessage({
      type: "BELLE_CABINE_WAITING_ALERT",
      ativo: true,
      nome: nomes
    }, "*");
  } catch (e) {}
}

function silenciarAlertaAguardando() {
  if (waitingSoundInterval) {
    clearInterval(waitingSoundInterval);
    waitingSoundInterval = null;
  }
  if (!alertaAguardandoAtivo) return;
  alertaAguardandoAtivo = false;
  if (elWaitingFlashBorder) elWaitingFlashBorder.style.display = "none";
  if (elWaitingToast) elWaitingToast.style.display = "none";

  try {
    window.parent.postMessage({
      type: "BELLE_CABINE_WAITING_ALERT",
      ativo: false,
      nome: ""
    }, "*");
  } catch (e) {}
}

function verificarNovosAguardandoNaFila() {
  const gruposAtuais = montarFilaAgrupada();
  const aguardandoAgora = gruposAtuais.filter(g => g.statusGrupo === "aguardando");
  const chavesAtuais = new Set(aguardandoAgora.map(g => g.key));

  if (!primeiraCargaFilaConcluida) {
    chavesAguardandoConhecidas = chavesAtuais;
    primeiraCargaFilaConcluida = true;
    return;
  }

  const recemChegados = aguardandoAgora.filter(g => !chavesAguardandoConhecidas.has(g.key));
  chavesAguardandoConhecidas = chavesAtuais;

  if (recemChegados.length > 0) {
    dispararAlertaNovoAguardando(recemChegados);
  }
}

function notificarParentStatus(textoTimer = "") {
  try {
    window.parent.postMessage({
      type: "BELLE_CABINE_STATUS",
      emAtendimento: Boolean(grupoAtivo),
      clienteNome: grupoAtivo?.clienteNome || "",
      timerTexto: textoTimer
    }, "*");
  } catch (e) {}
}

// ================= EXTRAÇÃO DE SERVIÇOS DE UM AGENDAMENTO =================
function extrairServicosDeAgendamento(ag) {
  let servs = (Array.isArray(ag.arrServ) && ag.arrServ.length > 0) ? [...ag.arrServ] : [];
  if (servs.length === 0 && ag.lbServ) {
    const linhas = String(ag.lbServ).split("<br>").map(l => l.trim()).filter(Boolean);
    linhas.forEach(l => {
      const m = l.match(/(.+?)\s*-\s*(\d+\/\d+)/);
      const nomeServ = m ? m[1].trim() : l;
      if (nomeServ) servs.push({ nome: nomeServ, cod_servico: ag.codTipo || "" });
    });
  }
  if (servs.length === 0 && ag.procedimento) {
    servs = [{ nome: ag.procedimento, cod_servico: ag.codTipo || "" }];
  }
  return servs.map((s, idx) => ({
    ...s,
    nome: s.nome || s.nom_servico || `Área #${idx + 1}`,
    cod_servico: s.cod_servico || s.codServ || "",
    codAgendamento: String(ag.codConsulta || ag.id || ""),
    agendamentoHorario: ag.horario || "",
    codOrcamento: ag.codOrcamento || "",
    pacoteNome: ag.nomePlano || ag.procedimento || ""
  }));
}

// ================= AGRUPAMENTO DA FILA (MÚLTIPLOS PLANOS UNIFICADOS) =================
function montarFilaAgrupada() {
  const todos = (state.appointmentsData || []).filter(a => {
    if (a.isBloqueado || a.status === "bloqueado") return false;
    if (salaSelecionada !== "todas") {
      const sNome = String(a.salaNome || a.sala || "").trim().toLowerCase();
      if (sNome !== salaSelecionada.toLowerCase()) return false;
    }
    return true;
  });

  // Filtra Aguardando, Em Andamento e Confirmado para a fila
  const elegiveis = todos.filter(a => a.status === "aguardando" || a.status === "confirmado" || a.status === "atendimento");

  const mapaClientes = new Map();
  elegiveis.forEach(ag => {
    const key = ag.codCliente
      ? `cli_${ag.codCliente}`
      : `nom_${String(ag.clienteNome || "").toLowerCase().trim()}`;

    if (!mapaClientes.has(key)) {
      mapaClientes.set(key, {
        key,
        codCliente: ag.codCliente || "",
        clienteNome: ag.clienteNome || "Cliente",
        agendamentos: []
      });
    }
    mapaClientes.get(key).agendamentos.push(ag);
  });

  const grupos = Array.from(mapaClientes.values()).map(g => {
    g.agendamentos.sort((a, b) => (a.horario || "").localeCompare(b.horario || ""));
    const temAtendimento = g.agendamentos.some(a => a.status === "atendimento");
    const temAguardando = g.agendamentos.some(a => a.status === "aguardando");
    const statusGrupo = temAtendimento ? "atendimento" : (temAguardando ? "aguardando" : "confirmado");
    const horaIni = g.agendamentos[0]?.horario || "00:00";
    const horaFim = g.agendamentos[g.agendamentos.length - 1]?.hrFim || g.agendamentos[0]?.hrFim || "";
    const servicosUnificados = g.agendamentos.flatMap(ag => extrairServicosDeAgendamento(ag));
    const metaMin = Math.max(15, g.agendamentos.reduce((acc, a) => acc + (Number(a.duracaoMin) || 15), 0));
    const salas = [...new Set(g.agendamentos.map(a => a.salaNome || a.sala).filter(Boolean))];

    return {
      ...g,
      statusGrupo,
      horaIni,
      horaFim,
      servicosUnificados,
      metaMin,
      salaPrincipal: salas[0] || "Cabine",
      isAvaliacao: g.agendamentos.every(a => a.isAvaliacao ?? ehAgendamentoAvaliacao(a))
    };
  });

  // Ordena: Em Andamento primeiro, depois Aguardando, depois Confirmado (por horário)
  const ordemStatus = { atendimento: 0, aguardando: 1, confirmado: 2 };
  grupos.sort((a, b) => {
    const oA = ordemStatus[a.statusGrupo] ?? 9;
    const oB = ordemStatus[b.statusGrupo] ?? 9;
    if (oA !== oB) return oA - oB;
    return (a.horaIni || "").localeCompare(b.horaIni || "");
  });

  return grupos;
}

// ================= RENDERIZAÇÃO DA FILA & PREVIEW =================
function renderizarFila() {
  filaAgrupada = montarFilaAgrupada();

  const qtdAguardando = filaAgrupada.filter(g => g.statusGrupo === "aguardando").length;
  const qtdConfirmado = filaAgrupada.filter(g => g.statusGrupo === "confirmado").length;
  if (elCountAguardando) elCountAguardando.textContent = `${qtdAguardando} aguard.`;
  if (elCountConfirmado) elCountConfirmado.textContent = `${qtdConfirmado} conf.`;

  if (filaAgrupada.length === 0) {
    grupoSelecionadoPreview = null;
    if (elFilaLista) {
      elFilaLista.innerHTML = `
        <div class="cabine-empty-state">
          <span style="font-size:28px;">✨</span>
          <strong>Nenhuma cliente na fila agora</strong>
          <p>Clientes marcadas como <b>Aguardando</b> ou <b>Confirmado</b> aparecerão aqui automaticamente.</p>
        </div>
      `;
    }
    renderizarPreviewCabineLivre();
    return;
  }

  // Mantém seleção anterior se ainda estiver na fila; senão seleciona a 1ª da fila
  if (!grupoSelecionadoPreview || !filaAgrupada.some(g => g.key === grupoSelecionadoPreview.key)) {
    grupoSelecionadoPreview = filaAgrupada[0];
  } else {
    grupoSelecionadoPreview = filaAgrupada.find(g => g.key === grupoSelecionadoPreview.key);
  }

  let html = "";
  let ultimoStatus = null;

  filaAgrupada.forEach((g, idx) => {
    if (g.statusGrupo !== ultimoStatus) {
      ultimoStatus = g.statusGrupo;
      const tituloGrupo = g.statusGrupo === "atendimento"
        ? "🟢 Em Atendimento"
        : (g.statusGrupo === "aguardando" ? "🟡 Aguardando na Recepção" : "🔵 Confirmados do Dia");
      html += `<div class="fila-group-label">${tituloGrupo}</div>`;
    }
    const isSelected = grupoSelecionadoPreview && grupoSelecionadoPreview.key === g.key;
    const areasResumo = g.servicosUnificados.map(s => s.nome.replace(/^\d+\s*-\s*/, "").trim()).slice(0, 4).join(" • ");
    const extraAreas = g.servicosUnificados.length > 4 ? ` +${g.servicosUnificados.length - 4}` : "";

    html += `
      <div class="fila-card ${idx === 0 ? "is-first" : ""} ${isSelected ? "is-selected" : ""}" data-group-key="${g.key}">
        <div class="fila-card-top">
          <span class="fila-time">⏰ ${g.horaIni}${g.horaFim ? ` - ${g.horaFim}` : ""}</span>
          <div class="fila-badges">
            ${g.agendamentos.length > 1 ? `<span class="fila-multi-pill">${g.agendamentos.length} Pacotes</span>` : ""}
            <span class="fila-status-pill status-${g.statusGrupo}">
              ${g.statusGrupo === "atendimento" ? "Em Andamento" : (g.statusGrupo === "aguardando" ? "Aguardando" : "Confirmado")}
            </span>
          </div>
        </div>
        <div class="fila-client-name">${g.clienteNome}</div>
        <div class="fila-areas-text">${areasResumo}${extraAreas || ""}</div>
        <div class="fila-sala-text">📍 ${g.salaPrincipal} • Meta ~${g.metaMin} min</div>
      </div>
    `;
  });

  if (elFilaLista) {
    elFilaLista.innerHTML = html;
    elFilaLista.querySelectorAll(".fila-card").forEach(card => {
      card.addEventListener("click", () => {
        const key = card.getAttribute("data-group-key");
        const found = filaAgrupada.find(g => g.key === key);
        if (found) {
          grupoSelecionadoPreview = found;
          renderizarFila();
        }
      });
    });
  }

  renderizarPreviewCabineLivre();
}

function renderizarPreviewCabineLivre() {
  if (!grupoSelecionadoPreview) {
    if (elNextPreview) elNextPreview.style.display = "none";
    if (elIdleTitle) elIdleTitle.textContent = "Cabine Livre & Pronta";
    if (elIdleSubtitle) elIdleSubtitle.textContent = "Nenhuma cliente aguardando ou confirmada no momento para esta sala.";
    if (elBtnIniciarProxima) {
      elBtnIniciarProxima.disabled = true;
      elBtnIniciarProxima.textContent = "Aguardando próxima cliente...";
    }
    if (elBtnMarcarFalhou) elBtnMarcarFalhou.style.display = "none";
    return;
  }

  const g = grupoSelecionadoPreview;
  if (elNextPreview) elNextPreview.style.display = "flex";
  if (elIdleTitle) elIdleTitle.textContent = "Próxima Cliente Selecionada";
  if (elIdleSubtitle) elIdleSubtitle.textContent = "Confira os pacotes abaixo e clique para iniciar o atendimento na cabine.";

  if (elNextStatus) {
    elNextStatus.textContent = g.statusGrupo === "aguardando" ? "🟡 Aguardando" : "🔵 Confirmado";
  }
  if (elNextTime) elNextTime.textContent = `⏰ ${g.horaIni}${g.horaFim ? ` - ${g.horaFim}` : ""} (Meta ~${g.metaMin}m)`;
  if (elNextMulti) {
    if (g.agendamentos.length > 1) {
      elNextMulti.textContent = `📦 ${g.agendamentos.length} Pacotes Unificados`;
      elNextMulti.style.display = "inline-block";
    } else {
      elNextMulti.style.display = "none";
    }
  }
  if (elNextName) elNextName.textContent = g.clienteNome;
  if (elNextPlanos) {
    elNextPlanos.innerHTML = g.agendamentos.map(a =>
      `<div>📦 ${a.nomePlano || a.procedimento || "Atendimento"} ${a.codOrcamento ? `(#${a.codOrcamento})` : ""}</div>`
    ).join("");
  }
  if (elNextAreas) {
    elNextAreas.innerHTML = g.servicosUnificados.map(s =>
      `<span class="next-area-chip">✨ ${s.nome.replace(/^\d+\s*-\s*/, "").trim()}</span>`
    ).join("");
  }
  if (elBtnIniciarProxima) {
    elBtnIniciarProxima.disabled = false;
    elBtnIniciarProxima.textContent = `▶ Iniciar Atendimento — ${g.clienteNome.split(" ")[0]}`;
  }
  if (elBtnMarcarFalhou) {
    // Exibe "Cliente Não Veio (Falhou)" apenas quando estiver Confirmado na fila
    elBtnMarcarFalhou.style.display = g.statusGrupo === "confirmado" ? "block" : "none";
    elBtnMarcarFalhou.disabled = false;
  }
}

// ================= SEMÁFORO & CRONÔMETRO DA CABINE =================
function iniciarCronometroCabine(metaMin = 15) {
  pararCronometroCabine();
  sessaoInicioMs = Date.now();
  if (elTimerMeta) elTimerMeta.textContent = `Meta: ${metaMin} min`;

  const atualizar = () => {
    if (!sessaoInicioMs || !grupoAtivo) return;
    const elapsedSec = Math.floor((Date.now() - sessaoInicioMs) / 1000);
    const metaSec = Math.max(1, metaMin) * 60;
    const pct = elapsedSec / metaSec;
    const texto = formatarTimer(elapsedSec);

    if (elTimerValue) elTimerValue.textContent = texto;

    if (elSessionBanner) {
      elSessionBanner.classList.remove("semaforo-verde", "semaforo-ambar", "semaforo-vermelho");
      if (pct > 1) {
        elSessionBanner.classList.add("semaforo-vermelho");
        const atrasoMin = Math.max(1, Math.floor((elapsedSec - metaSec) / 60));
        if (elTimerAlert) {
          elTimerAlert.textContent = `+${atrasoMin}m atraso`;
          elTimerAlert.style.display = "inline-block";
        }
      } else if (pct > 0.75) {
        elSessionBanner.classList.add("semaforo-ambar");
        if (elTimerAlert) elTimerAlert.style.display = "none";
      } else {
        elSessionBanner.classList.add("semaforo-verde");
        if (elTimerAlert) elTimerAlert.style.display = "none";
      }
    }

    notificarParentStatus(texto);
  };

  atualizar();
  timerInterval = setInterval(atualizar, 1000);
}

function pararCronometroCabine() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  sessaoInicioMs = null;
  notificarParentStatus("");
}

// ================= COPILOTO DE VENDAS IA (OPORTUNIDADE DA SESSÃO 360°) =================
const STORAGE_KEY_ORCAMENTOS_CABINE = "belle_cabine_orcamentos_lancados_v1";
const gruposComOrcamentoLancado = new Set((() => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY_ORCAMENTOS_CABINE);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
})());

function persistirOrcamentoLancadoCabine(chaveGrupo) {
  if (!chaveGrupo) return;
  gruposComOrcamentoLancado.add(chaveGrupo);
  try {
    sessionStorage.setItem(STORAGE_KEY_ORCAMENTOS_CABINE, JSON.stringify([...gruposComOrcamentoLancado]));
  } catch (e) {}
}

let abaAtendimentoAtiva = "ia"; // "ia" | "params"

function definirAbaAtendimentoCabine(aba) {
  abaAtendimentoAtiva = aba === "params" ? "params" : "ia";
  atualizarEstadoBotaoFinalizarCabine();
}

function atualizarEstadoBotaoFinalizarCabine() {
  const jaLancou = Boolean(grupoAtivo && gruposComOrcamentoLancado.has(grupoAtivo.key));
  const isAvaliacao = Boolean(grupoAtivo?.isAvaliacao);
  const abaAtual = isAvaliacao ? "ia" : abaAtendimentoAtiva;

  // Barra de abas clicáveis (1. IA Ao Vivo & Orçamento | 2. Parâmetros do Laser)
  const elStepsBar = document.getElementById("cab-session-steps-bar");
  const elStep1 = document.getElementById("cab-step-ind-1");
  const elStep2 = document.getElementById("cab-step-ind-2");
  if (elStepsBar) elStepsBar.style.display = isAvaliacao ? "none" : "flex";
  if (elStep1) {
    elStep1.classList.toggle("active", abaAtual === "ia");
    elStep1.classList.toggle("done", jaLancou && abaAtual !== "ia");
    const n1 = elStep1.querySelector(".cab-session-step-num");
    if (n1) n1.textContent = jaLancou ? "✓" : "1";
  }
  if (elStep2) {
    elStep2.classList.toggle("active", abaAtual === "params");
    elStep2.classList.remove("done");
  }

  // Exibe a aba selecionada (Parâmetros sempre acessível ao clicar na aba 2!)
  if (elAtendCardOfertas) {
    elAtendCardOfertas.style.display = (!isAvaliacao && abaAtual === "ia") ? "flex" : "none";
  }

  const elSecParams = document.getElementById("cab-section-params");
  if (elSecParams) {
    elSecParams.style.display = (!isAvaliacao && abaAtual === "params") ? "flex" : "none";
  }

  if (elBtnLancarOrcamentoFooter) {
    elBtnLancarOrcamentoFooter.classList.toggle("is-lancado", jaLancou);
    elBtnLancarOrcamentoFooter.textContent = jaLancou
      ? "✅ Orçamento Lançado (+ Novo)"
      : "🎙️ Lançar Orçamento";
  }

  // Finalizar sempre visível; se tentar finalizar sem orçamento, abre o modal de lançar orçamento
  if (elBtnFinalizar && !finalizando) {
    elBtnFinalizar.style.display = "inline-flex";
    elBtnFinalizar.classList.toggle("is-bloqueado-orcamento", !jaLancou);
    elBtnFinalizar.textContent = jaLancou
      ? "✅ Finalizar Atendimento"
      : "🔒 Finalizar Atendimento";
    elBtnFinalizar.title = jaLancou
      ? "Finalizar atendimento e liberar cabine"
      : "Obrigatório lançar orçamento — clique para abrir o lançamento";
  }
}

window.addEventListener("belle:orcamento-lancado", (evt) => {
  if (!grupoAtivo) return;
  const det = evt?.detail || {};
  orcamentoLancadoPorGrupo.set(grupoAtivo.key, {
    opportunityId: det.oportunidadeId || null,
    contactId: det.contatoId || null,
    titulo: det.titulo || null,
    valorNumerico: Number(det.valorNumerico || 0),
    resumoConversa: det.resumoConversa || null
  });
  persistirOrcamentoLancadoCabine(grupoAtivo.key);
  pararEscutaLiveCoach();
  abaAtendimentoAtiva = "params";
  atualizarEstadoBotaoFinalizarCabine();
  if (elAtendStatusSalvar && elAtendStatusSalvar.classList.contains("status-error")) {
    elAtendStatusSalvar.style.display = "none";
  }
  const elScroll = document.getElementById("cab-active-scroll");
  if (elScroll) elScroll.scrollTo({ top: 0, behavior: "smooth" });
});

let liveCoachEstado = {
  grupoKey: "",
  roteiro: null,
  perfil: null,
  estrategia: null,
  contextoAtendi: null,
  etapaAtual: "gancho", // "gancho" | "aprofundamento" | "fechamento_recepcao" | "objecao"
  modo: "roteiro", // "roteiro" | "objecao" | "fechamento"
  ofertaAtiva: null,
  falaAtual: "",
  timeline: [] // Histórico completo de sugestões da IA para auditoria no Atendi
};

function registrarEventoTimelineCoach(origem = "inicial") {
  const fala = String(liveCoachEstado.falaAtual || "").trim();
  if (!fala) return;
  liveCoachEstado.timeline.push({
    timestamp: new Date().toISOString(),
    origem,
    etapa: liveCoachEstado.etapaAtual || "gancho",
    modo: liveCoachEstado.modo || "roteiro",
    ofertaTitulo: liveCoachEstado.ofertaAtiva?.titulo || null,
    tipoFase: liveCoachEstado.ofertaAtiva?.tipoFase || null,
    oQue: liveCoachEstado.ofertaAtiva?.oQueOfertar || null,
    porQue: liveCoachEstado.ofertaAtiva?.porQueOfertar || null,
    fala
  });
}

// Motor de escuta contínua ao vivo (100% hands-free via Web Speech API)
const liveCoachAudio = {
  recognition: null,
  ativo: false,
  pausadoPeloModal: false,
  analisandoIa: false,
  transcricaoFinal: "",
  transcricaoCompleta: "", // Sem truncamento, enviada na auditoria ao finalizar
  charsNovosDesdeUltimaAnalise: 0,
  ultimaAnaliseMs: 0,
  errosConsecutivos: 0,
  timerDebounce: null,
  timerRestart: null
};

function atualizarStatusMicLiveCoach(estado, texto = "") {
  const pill = document.getElementById("cab-coach-mic-pill");
  const label = document.getElementById("cab-coach-mic-label");
  if (!pill || !label) return;
  pill.classList.remove("is-analyzing", "is-paused");
  if (estado === "analyzing") {
    pill.classList.add("is-analyzing");
    label.textContent = texto || "Atualizando...";
  } else if (estado === "paused") {
    pill.classList.add("is-paused");
    label.textContent = texto || "Pausado";
  } else {
    label.textContent = texto || "Ouvindo";
  }
}

function pararEscutaLiveCoach() {
  liveCoachAudio.ativo = false;
  liveCoachAudio.pausadoPeloModal = false;
  clearTimeout(liveCoachAudio.timerDebounce);
  clearTimeout(liveCoachAudio.timerRestart);
  if (liveCoachAudio.recognition) {
    try { liveCoachAudio.recognition.onend = null; } catch (e) {}
    try { liveCoachAudio.recognition.stop(); } catch (e) {}
    liveCoachAudio.recognition = null;
  }
  atualizarStatusMicLiveCoach("paused", "Escuta encerrada");
}

function pausarEscutaLiveCoachTemporariamente() {
  if (!liveCoachAudio.ativo) return;
  liveCoachAudio.pausadoPeloModal = true;
  clearTimeout(liveCoachAudio.timerDebounce);
  clearTimeout(liveCoachAudio.timerRestart);
  if (liveCoachAudio.recognition) {
    try { liveCoachAudio.recognition.stop(); } catch (e) {}
  }
  atualizarStatusMicLiveCoach("paused", "Pausado (modal aberto)");
}

function retomarEscutaLiveCoach() {
  if (!grupoAtivo || grupoAtivo.isAvaliacao) return;
  if (!liveCoachAudio.pausadoPeloModal) return;
  liveCoachAudio.pausadoPeloModal = false;
  iniciarEscutaLiveCoach();
}

const LIVE_COACH_MIN_NOVOS_CHARS = 18;
const LIVE_COACH_MIN_CHARS_GANCHO = 8;
const LIVE_COACH_COOLDOWN_MS = 4500;   // Máximo 1 chamada de IA a cada 4.5s para casos fora do padrão
const LIVE_COACH_DEBOUNCE_MS = 1200;   // Debounce rápido de 1.2s

/**
 * MOTOR INSTANTÂNEO (< 1s, 0ms de rede) PARA TRANSIÇÕES E OBJEÇÕES NA CABINE
 * Reage imediatamente a respostas reais da cliente ("sim, gosto", "tá caro", "quanto fica?", "vou pensar")
 * sem esperar 5-10 segundos por uma chamada de LLM!
 */
function detectarTransicaoInstantaneaAudio(trechoRecente) {
  if (!liveCoachEstado.estrategia || !grupoAtivo) return false;
  const txt = String(trechoRecente || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (txt.length < 3) return false;

  const oferta = liveCoachEstado.ofertaAtiva || liveCoachEstado.estrategia.ofertaPrincipal || {};
  const area = oferta.areaCurta || oferta.titulo || "essa área";
  const isManutencao = liveCoachEstado.estrategia.faseCiclo === "manutencao_reta_final";
  const etapa = liveCoachEstado.etapaAtual || "gancho";

  // Ignora quando é a própria aplicadora lendo a pergunta de abertura em voz alta
  if (/\b(voce gosta de usar|voce esta achando|o que voce esta|quer garantir a manutencao|faz sentido pra voce)\b/.test(txt)) {
    return false;
  }

  // 1. OBJEÇÕES (qualquer etapa -> resposta imediata do Playbook oficial em 0ms!)
  const falouPreco = /\b(caro|puxado|pesado|sem dinheiro|apertad[ao]|sem limite)\b/.test(txt) ||
    (etapa === "objecao_nao_posso" && /\b(valor|parcela|cartao|limite|preco)\b/.test(txt));
  if (falouPreco) {
    if (liveCoachEstado.etapaAtual === "objecao_preco") return false;
    liveCoachEstado.etapaAtual = "objecao_preco";
    liveCoachEstado.modo = "objecao";
    liveCoachEstado.falaAtual = `Entendo! Pra cliente da casa temos facilidade no crédito, débito, Pix ou até recorrente sem travar limite — quer só ver na recepção?`;
    renderizarLiveCoachCabine();
    return true;
  }

  if (etapa === "objecao_nao_posso" && /\b(data|dia|receber|salario|mes que vem|semana que vem|pagar depois)\b/.test(txt)) {
    liveCoachEstado.etapaAtual = "fechamento_recepcao";
    liveCoachEstado.modo = "fechamento";
    liveCoachEstado.falaAtual = `Tranquilo! Deixo o orçamento pronto na recepção pra combinar a melhor data pra você na saída, pode ser?`;
    renderizarLiveCoachCabine();
    return true;
  }

  if (/\b(nao posso|nao da|nao consigo|nao tenho como|agora nao da|hoje nao da|hoje nao posso|nao vou poder|nao vou conseguir)\b/.test(txt)) {
    if (liveCoachEstado.etapaAtual === "objecao_nao_posso") return false;
    liveCoachEstado.etapaAtual = "objecao_nao_posso";
    liveCoachEstado.modo = "objecao";
    const nomeCli = String(grupoAtivo.clienteNome || "").trim().split(/\s+/)[0];
    const nomeFmt = nomeCli ? nomeCli.charAt(0).toUpperCase() + nomeCli.slice(1).toLowerCase() : "";
    liveCoachEstado.falaAtual = `Entendo${nomeFmt ? `, ${nomeFmt}` : ""}! O que pesa mais hoje pra você: o valor da parcela ou a data de pagamento?`;
    renderizarLiveCoachCabine();
    return true;
  }

  if (/\b(vou pensar|pensar|marido|esposo|ver em casa|depois eu vejo|agora nao|outro dia)\b/.test(txt)) {
    if (liveCoachEstado.etapaAtual === "objecao_pensar") return false;
    liveCoachEstado.etapaAtual = "objecao_pensar";
    liveCoachEstado.modo = "objecao";
    liveCoachEstado.falaAtual = `Claro, super tranquilo! Deixo o valor anotadinho na recepção sem compromisso só pra você conversar em casa, pode ser?`;
    renderizarLiveCoachCabine();
    return true;
  }

  if (/\b(sem tempo|corrido|correria|nao tenho tempo)\b/.test(txt)) {
    if (liveCoachEstado.etapaAtual === "objecao_tempo") return false;
    liveCoachEstado.etapaAtual = "objecao_tempo";
    liveCoachEstado.modo = "objecao";
    liveCoachEstado.falaAtual = `Como você já vem todo mês, fazer junto leva só alguns minutinhos extras na mesma vinda — quer ver como fica na recepção?`;
    renderizarLiveCoachCabine();
    return true;
  }

  if (isManutencao && /\b(definitivo|nao volta|pra sempre|para sempre|achei que nao)\b/.test(txt)) {
    if (liveCoachEstado.etapaAtual === "objecao_definitivo") return false;
    liveCoachEstado.etapaAtual = "objecao_definitivo";
    liveCoachEstado.modo = "objecao";
    liveCoachEstado.falaAtual = `O laser reduz de 80% a 90%, mas por hormônios alguns fiozinhos podem voltar — a manutenção segura esse resultado!`;
    renderizarLiveCoachCabine();
    return true;
  }

  // 2. AVANÇO RÁPIDO: GANCHO -> APROFUNDAMENTO (resposta positiva da cliente)
  if (etapa === "gancho") {
    const respondeuPositivo = /\b(sim|gosto|amo|adoro|otimo|muito bom|maravilhoso|excelente|perfeito|uso muito|com certeza|demais|lindo|lisinho|quase nao nasce|adorando|amando|bom demais|claro)\b/.test(txt);
    if (respondeuPositivo) {
      liveCoachEstado.etapaAtual = "aprofundamento";
      liveCoachEstado.modo = "roteiro";
      liveCoachEstado.falaAtual = isManutencao
        ? `Que ótimo! Pra segurar esse resultado sem voltar pelos por hormônio, temos a manutenção de 5 sessões — faz sentido pra você?`
        : `Então você pode fazer ${area} também — já fazemos tudo junto quando você vier!`;
      renderizarLiveCoachCabine();
      return true;
    }
  }

  // 3. AVANÇO RÁPIDO: APROFUNDAMENTO -> FECHAMENTO NA RECEPÇÃO (interesse / perguntou valor)
  if (etapa === "aprofundamento" || etapa === "gancho") {
    const pediuValorOuFechou = /\b(quanto|valor|preco|custa|faz sentido|quero|pode ser|vamos|como funciona|gostaria|tenho interesse|me mostra|simula)\b/.test(txt);
    if (pediuValorOuFechou) {
      liveCoachEstado.etapaAtual = "fechamento_recepcao";
      liveCoachEstado.modo = "fechamento";
      liveCoachEstado.falaAtual = `Vou deixar a condição especial de cliente da casa separada na recepção pra você olhar na saída, pode ser?`;
      renderizarLiveCoachCabine();
      return true;
    }
  }

  return false;
}

async function processarTranscricaoLiveCoachIa() {
  if (!grupoAtivo || !liveCoachEstado.roteiro || liveCoachAudio.analisandoIa) return;
  const textoTotal = liveCoachAudio.transcricaoFinal.trim();
  const tempoDesdeUltima = Date.now() - liveCoachAudio.ultimaAnaliseMs;
  const minChars = liveCoachEstado.etapaAtual === "gancho" ? LIVE_COACH_MIN_CHARS_GANCHO : LIVE_COACH_MIN_NOVOS_CHARS;
  if (liveCoachAudio.charsNovosDesdeUltimaAnalise < minChars || tempoDesdeUltima < LIVE_COACH_COOLDOWN_MS) return;

  const chaveMomento = grupoAtivo.key;
  liveCoachAudio.analisandoIa = true;
  liveCoachAudio.charsNovosDesdeUltimaAnalise = 0;
  liveCoachAudio.ultimaAnaliseMs = Date.now();
  atualizarStatusMicLiveCoach("analyzing", "Atualizando...");

  try {
    const resp = await atualizarLiveCoachPeloAudioIa({
      clienteNome: grupoAtivo.clienteNome || "Cliente",
      transcricaoRecente: textoTotal,
      falaAnteriorNaTela: liveCoachEstado.falaAtual || "",
      etapaAtual: liveCoachEstado.etapaAtual || "gancho",
      estrategia: liveCoachEstado.estrategia,
      ofertaAtual: liveCoachEstado.ofertaAtiva || liveCoachEstado.roteiro.ofertaPrincipal,
      contextoAtendi: liveCoachEstado.contextoAtendi
    });

    if (!grupoAtivo || grupoAtivo.key !== chaveMomento) return;
    if (resp?.alterar !== true || !resp?.fala) return;
    if (!falaCabineEhSegura(resp.fala, grupoAtivo.clienteNome)) return;

    liveCoachEstado.modo = resp.modo || "roteiro";
    if (resp.etapa) liveCoachEstado.etapaAtual = resp.etapa;
    if (resp.ofertaTitulo) {
      const atual = liveCoachEstado.ofertaAtiva || {};
      const mesmoAlvo = atual.titulo && resp.ofertaTitulo.toLowerCase().trim() === atual.titulo.toLowerCase().trim();
      liveCoachEstado.ofertaAtiva = {
        ...atual,
        titulo: resp.ofertaTitulo,
        tipoFase: resp.tipoFase || atual.tipoFase || "expansao",
        fasePill: resp.fasePill || atual.fasePill || resp.ofertaTitulo,
        oQueOfertar: mesmoAlvo ? (atual.oQueOfertar || resp.ofertaTitulo) : `Ofertar ${resp.ofertaTitulo}`,
        porQueOfertar: mesmoAlvo ? (atual.porQueOfertar || "") : "Alternativa sugerida ao vivo conforme resposta da cliente."
      };
    }
    liveCoachEstado.falaAtual = String(resp.fala).replace(/^["'“”]+|["'“”]+$/g, "").trim();
    registrarEventoTimelineCoach("ao_vivo");

    renderizarLiveCoachCabine();
  } catch (err) {
    console.warn("[LiveCoach Áudio] Falha na atualização ao vivo:", err?.message || err);
  } finally {
    liveCoachAudio.analisandoIa = false;
    if (liveCoachAudio.ativo && !liveCoachAudio.pausadoPeloModal) {
      atualizarStatusMicLiveCoach("listening", "Ouvindo");
    }
  }
}

function iniciarEscutaLiveCoach() {
  if (!grupoAtivo || grupoAtivo.isAvaliacao) return;
  const SpeechRecClass = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecClass) {
    atualizarStatusMicLiveCoach("paused", "Sem suporte a voz neste navegador");
    return;
  }

  clearTimeout(liveCoachAudio.timerRestart);
  if (liveCoachAudio.recognition) {
    try { liveCoachAudio.recognition.onend = null; } catch (e) {}
    try { liveCoachAudio.recognition.stop(); } catch (e) {}
    liveCoachAudio.recognition = null;
  }

  const rec = new SpeechRecClass();
  rec.lang = "pt-BR";
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  liveCoachAudio.recognition = rec;
  liveCoachAudio.ativo = true;
  liveCoachAudio.pausadoPeloModal = false;

  rec.onstart = () => {
    liveCoachAudio.errosConsecutivos = 0;
    atualizarStatusMicLiveCoach("listening", "Ouvindo");
  };

  rec.onresult = (event) => {
    if (!liveCoachAudio.ativo || liveCoachAudio.pausadoPeloModal) return;
    liveCoachAudio.errosConsecutivos = 0;
    let houveFinal = false;
    let trechoParcial = "";

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const item = event.results[i];
      const txt = (item[0]?.transcript || "").trim();
      if (!txt) continue;
      if (item.isFinal) {
        liveCoachAudio.transcricaoFinal = `${liveCoachAudio.transcricaoFinal} ${txt}`.trim().slice(-2400);
        liveCoachAudio.transcricaoCompleta = `${liveCoachAudio.transcricaoCompleta} ${txt}`.trim();
        liveCoachAudio.charsNovosDesdeUltimaAnalise += txt.length;
        trechoParcial += ` ${txt}`;
        houveFinal = true;
      } else {
        trechoParcial += ` ${txt}`;
      }
    }

    // 1. REAÇÃO INSTANTÂNEA (< 1s, 0ms de rede) direto na fala parcial/final!
    if (trechoParcial.trim()) {
      const mudouInstantaneo = detectarTransicaoInstantaneaAudio(trechoParcial);
      if (mudouInstantaneo) {
        clearTimeout(liveCoachAudio.timerDebounce);
        liveCoachAudio.charsNovosDesdeUltimaAnalise = 0;
        liveCoachAudio.ultimaAnaliseMs = Date.now();
        return;
      }
    }

    // 2. Fallback para IA (casos fora do padrão, ex.: recusa de área -> Plano B, dúvidas específicas)
    if (houveFinal) {
      clearTimeout(liveCoachAudio.timerDebounce);
      const tempoDesdeUltima = Date.now() - liveCoachAudio.ultimaAnaliseMs;
      const minChars = liveCoachEstado.etapaAtual === "gancho" ? LIVE_COACH_MIN_CHARS_GANCHO : LIVE_COACH_MIN_NOVOS_CHARS;

      if (liveCoachAudio.charsNovosDesdeUltimaAnalise >= minChars) {
        const esperaMs = Math.max(LIVE_COACH_DEBOUNCE_MS, LIVE_COACH_COOLDOWN_MS - tempoDesdeUltima);
        liveCoachAudio.timerDebounce = setTimeout(() => {
          processarTranscricaoLiveCoachIa();
        }, esperaMs);
      }
    }
  };

  rec.onerror = (event) => {
    console.warn("[LiveCoach Áudio] Evento:", event.error);
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      liveCoachAudio.ativo = false;
      atualizarStatusMicLiveCoach("paused", "Mic bloqueado");
      return;
    }
    if (event.error === "network" || event.error === "audio-capture") {
      liveCoachAudio.errosConsecutivos += 1;
      if (liveCoachAudio.errosConsecutivos >= 3) {
        liveCoachAudio.ativo = false;
        atualizarStatusMicLiveCoach("paused", "Mic indisponível");
      }
    }
  };

  rec.onend = () => {
    if (liveCoachAudio.ativo && !liveCoachAudio.pausadoPeloModal && grupoAtivo) {
      liveCoachAudio.timerRestart = setTimeout(() => {
        if (liveCoachAudio.ativo && !liveCoachAudio.pausadoPeloModal && grupoAtivo) {
          iniciarEscutaLiveCoach();
        }
      }, 600);
    }
  };

  try {
    rec.start();
  } catch (e) {
    console.warn("[LiveCoach Áudio] Erro ao iniciar escuta:", e);
  }
}

function resetarLiveCoachCabine() {
  pararEscutaLiveCoach();
  liveCoachAudio.transcricaoFinal = "";
  liveCoachAudio.transcricaoCompleta = "";
  liveCoachAudio.charsNovosDesdeUltimaAnalise = 0;
  liveCoachAudio.ultimaAnaliseMs = 0;
  liveCoachAudio.errosConsecutivos = 0;
  liveCoachAudio.analisandoIa = false;

  liveCoachEstado = {
    grupoKey: "",
    roteiro: null,
    perfil: null,
    estrategia: null,
    contextoAtendi: liveCoachEstado.contextoAtendi,
    etapaAtual: "gancho",
    modo: "roteiro",
    ofertaAtiva: null,
    falaAtual: "",
    timeline: []
  };
}

function obterListaOfertasDoCoach() {
  if (!liveCoachEstado.roteiro || !grupoAtivo || liveCoachEstado.grupoKey !== grupoAtivo.key) return [];
  const lista = [];
  if (liveCoachEstado.ofertaAtiva?.titulo) lista.push(liveCoachEstado.ofertaAtiva.titulo);
  if (liveCoachEstado.roteiro.ofertaPrincipal?.titulo) {
    lista.push(liveCoachEstado.roteiro.ofertaPrincipal.titulo);
  }
  (liveCoachEstado.roteiro.planosB || []).forEach(pb => {
    if (pb?.titulo) lista.push(pb.titulo);
  });
  return [...new Set(lista)];
}

function obterOfertaAtivaDoCoach() {
  if (!grupoAtivo || liveCoachEstado.grupoKey !== grupoAtivo.key) return null;
  return liveCoachEstado.ofertaAtiva || liveCoachEstado.roteiro?.ofertaPrincipal || null;
}

function montarRoteiroLocalFallback(appContexto, perfil) {
  const rawCli = String(appContexto?.clienteNome || "Cliente").trim().split(/\s+/)[0];
  const nomeCli = rawCli ? rawCli.charAt(0).toUpperCase() + rawCli.slice(1).toLowerCase() : "Cliente";

  const limparRotuloAreaFala = (txt) => String(txt || "")
    .replace(/^\d+\s*-\s*/, "")
    .replace(/\s*-\s*depila[cç][aã]o.*$/i, "")
    .replace(/\(.*?\)/g, "")
    .replace(/\bEXCETO\s+PEITO\s+E\s+LINHA\s+ALBA\b/gi, "")
    .replace(/\bEXCETO\s+ANAL\b/gi, "")
    .replace(/\bFEM\.?\b/gi, "")
    .replace(/\bMASC\.?\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/(^|\s)\S/g, l => l.toUpperCase())
    .replace(/\b(E|De|Da|Do|Das|Dos)\b/g, m => m.toLowerCase());

  const pacotesAtivos = perfil?.pacotesAtivos || [];
  // Ordena por urgência real: 10/10 (última sessão hoje) primeiro, depois 9/10, depois 8/10
  const todasRetaFinal = pacotesAtivos
    .filter(p => p.total >= 5 && (p.saldo <= 2 || p.realizadas >= 8))
    .sort((a, b) => {
      const restA = Math.max(0, (a.total || 10) - (a.realizadas || 0));
      const restB = Math.max(0, (b.total || 10) - (b.realizadas || 0));
      if (restA !== restB) return restA - restB;
      return (b.realizadas || 0) - (a.realizadas || 0);
    });
  const temUltimaSessaoHoje = todasRetaFinal.some(p => (p.saldo ?? Math.max(0, (p.total || 10) - (p.realizadas || 0))) <= 0 || p.realizadas >= p.total);
  const orcamentosPendentesRecentes = (perfil?.orcamentosPendentes || []).filter(o => {
    const dias = Number(o.diasCorridos);
    return Number.isNaN(dias) || dias <= 30;
  });
  const maxSessaoAtiva = Math.max(0, ...pacotesAtivos.map(p => Number(p.realizadas || 0)));
  const resumoAreasHoje = pacotesAtivos
    .slice(0, 8)
    .map(p => `${limparRotuloAreaFala(p.area || p.plano)} (${p.realizadas || 0}/${p.total || 10})`)
    .join(", ");
  const areasProibidas = [...new Set(
    pacotesAtivos
      .filter(p => !todasRetaFinal.includes(p))
      .map(p => limparRotuloAreaFala(p.area || p.plano))
      .filter(Boolean)
  )];

  const planosB = [];
  let principal = null;
  let faseCiclo = "semente_inicio";

  // Ordem comercial real da cabine:
  // 1) Áreas na reta final HOJE (8/10, 9/10, 10/10) -> Manutenção urgente (senão a cliente encerra e sai sem renovar!)
  // 2) Orçamento pendente RECENTE (<= 30 dias) -> Resgate quente
  // 3) Áreas finalizadas/vencidas no passado -> Manutenção
  // 4) Nova área (meio do tratamento 4–7 ou semente leve 1–3)
  if (todasRetaFinal.length > 0) {
    faseCiclo = "manutencao_reta_final";
    const nomesReta = [...new Set(todasRetaFinal.map(p => limparRotuloAreaFala(p.area || p.plano)).filter(Boolean))];
    const top3 = nomesReta.slice(0, 3);
    const resumoAreas = top3.length === 1
      ? top3[0]
      : `${top3.slice(0, -1).join(", ")} e ${top3[top3.length - 1]}`;
    principal = {
      titulo: `Manutenção 5 Sessões: ${resumoAreas}`,
      tipoFase: "renovacao",
      fasePill: `💎 Manutenção • ${nomesReta.slice(0, 2).join(" + ")}${nomesReta.length > 2 ? ` +${nomesReta.length - 2}` : ""}`,
      areaCurta: resumoAreas,
      oQueOfertar: `Ofertar plano de manutenção com 5 sessões para ${resumoAreas}`,
      porQueOfertar: temUltimaSessaoHoje
        ? `Hoje é a última sessão (10/10) — garantir renovação antes de encerrar o ciclo.`
        : `Está na reta final (${todasRetaFinal[0].realizadas}/${todasRetaFinal[0].total}) — melhor momento para fechar a manutenção.`
    };
  } else if (orcamentosPendentesRecentes.length > 0) {
    faseCiclo = "resgate";
    const p = orcamentosPendentesRecentes[0];
    const area = limparRotuloAreaFala(p.area || p.plano || "seu pacote pendente");
    principal = {
      titulo: `Resgate: ${area}`,
      tipoFase: "pendente",
      fasePill: `🔥 Resgate • ${area}`,
      areaCurta: area,
      oQueOfertar: `Retomar proposta pendente de ${area}`,
      porQueOfertar: `Orçamento em aberto${p.valorFinal ? ` (${p.valorFinal})` : ""} — aproveitar que ela está na clínica hoje.`
    };
  } else if (perfil?.pacotesFinalizadosOuVencidos?.length > 0) {
    faseCiclo = "manutencao_reta_final";
    const f = perfil.pacotesFinalizadosOuVencidos[0];
    const area = limparRotuloAreaFala(f.area || f.plano || "área concluída");
    principal = {
      titulo: `Manutenção 5 Sessões: ${area}`,
      tipoFase: "renovacao",
      fasePill: `💎 Manutenção • ${area}`,
      areaCurta: area,
      oQueOfertar: `Ofertar plano de manutenção com 5 sessões para ${area}`,
      porQueOfertar: `Ela já concluiu ${area} no passado — manter o resultado liso sem voltar pelos.`
    };
  } else {
    faseCiclo = maxSessaoAtiva >= 4 ? "cross_sell_meio" : "semente_inicio";
    const novaArea = (perfil?.areasNuncaFeitas || [])[0] || "Meia Perna";
    const areasAtuaisLista = [...new Set(pacotesAtivos.map(p => limparRotuloAreaFala(p.area || p.plano)).filter(Boolean))].slice(0, 3);
    const textoAreasAtuais = areasAtuaisLista.length > 1
      ? `${areasAtuaisLista.slice(0, -1).join(", ")} e ${areasAtuaisLista[areasAtuaisLista.length - 1]}`
      : (areasAtuaisLista[0] || "outras áreas");
    principal = {
      titulo: `Nova Área: ${novaArea} (10 Sessões)`,
      tipoFase: "expansao",
      fasePill: `⚡ Nova Área • ${novaArea}`,
      areaCurta: novaArea,
      oQueOfertar: `Ofertar ${novaArea} (10 sessões)`,
      porQueOfertar: `A cliente já faz ${textoAreasAtuais}, mas ainda não faz ${novaArea}.`
    };
  }

  // Monta até 2 opções de Plano B (áreas livres diferentes da principal)
  (perfil?.areasNuncaFeitas || []).slice(0, 3).forEach(area => {
    const titulo = `Nova Área: ${area} (10 Sessões)`;
    if (principal && principal.titulo !== titulo && planosB.length < 2) {
      planosB.push({
        titulo,
        tipoFase: "expansao",
        fasePill: `⚡ Nova Área • ${area}`,
        areaCurta: area
      });
    }
  });

  // Fala local de abertura curta e objetiva adaptada à fase do ciclo
  const areaCurta = principal.areaCurta || principal.titulo;
  const areaNorm = areaCurta.toLowerCase();
  let ganchoRotina = `${nomeCli}, além de hoje, ${areaCurta} também te incomoda no dia a dia?`;
  if (areaNorm.includes("perna") || areaNorm.includes("coxa")) {
    ganchoRotina = `${nomeCli}, você gosta de usar bastante shorts ou ir à praia?`;
  } else if (areaNorm.includes("axila") || areaNorm.includes("braç") || areaNorm.includes("brac")) {
    ganchoRotina = `${nomeCli}, no dia a dia você usa bastante regata ou blusinha sem manga?`;
  } else if (areaNorm.includes("glút") || areaNorm.includes("glut") || areaNorm.includes("virilha")) {
    ganchoRotina = `${nomeCli}, você curte bastante praia ou piscina no fim de semana?`;
  }

  let falaAberturaLocal = ganchoRotina;
  if (faseCiclo === "resgate") {
    falaAberturaLocal = `${nomeCli}, ficou alguma dúvida na proposta de ${areaCurta} pra recepção te ajudar na saída?`;
  } else if (faseCiclo === "manutencao_reta_final") {
    falaAberturaLocal = temUltimaSessaoHoje
      ? `${nomeCli}, hoje é a última sessão do seu pacote — o que você está achando do resultado até aqui?`
      : `${nomeCli}, estamos chegando no final do seu pacote — o que você está achando do resultado até aqui?`;
  }

  return {
    faseCiclo,
    resumoAreasHoje,
    areasProibidas,
    ofertaPrincipal: principal,
    fala: falaAberturaLocal,
    planosB
  };
}

function renderizarLiveCoachCabine() {
  if (!elAtendCardOfertas) return;

  const ofertaAtiva = liveCoachEstado.ofertaAtiva || liveCoachEstado.roteiro?.ofertaPrincipal;
  const isObjecao = liveCoachEstado.modo === "objecao";

  const elHero = document.getElementById("cab-coach-hero");
  const elFasePill = document.getElementById("cab-coach-fase-pill");
  const elOQue = document.getElementById("cab-coach-o-que");
  const elPorQue = document.getElementById("cab-coach-por-que");
  const elFala = document.getElementById("cab-coach-fala");

  elHero?.classList.toggle("is-objecao", isObjecao);

  if (elFasePill && ofertaAtiva) {
    const tipo = ofertaAtiva.tipoFase || "expansao";
    elFasePill.className = `cab-coach-fase-pill fase-${tipo}`;
    elFasePill.textContent = isObjecao
      ? `🛡️ Contorno de Objeção`
      : (ofertaAtiva.fasePill || ofertaAtiva.titulo || "Oferta de Revenda");
  }

  if (elOQue && ofertaAtiva) {
    elOQue.textContent = ofertaAtiva.oQueOfertar || ofertaAtiva.titulo || "";
  }
  const elPorQueRow = document.getElementById("cab-coach-por-que-row");
  if (elPorQue && ofertaAtiva) {
    const pq = ofertaAtiva.porQueOfertar || "";
    elPorQue.textContent = pq;
    if (elPorQueRow) elPorQueRow.style.display = pq ? "flex" : "none";
  }

  if (elFala) {
    const falaLimpa = String(liveCoachEstado.falaAtual || "").replace(/^["'“”]+|["'“”]+$/g, "").trim();
    elFala.textContent = falaLimpa ? `"${falaLimpa}"` : "Preparando o que falar...";
  }
}

async function atualizarOfertasCabine(forcarIa = false) {
  if (!elAtendCardOfertas || !grupoAtivo) return;
  const appPrincipal = grupoAtivo.agendamentos[0];
  if (!appPrincipal || grupoAtivo.isAvaliacao || gruposComOrcamentoLancado.has(grupoAtivo.key)) {
    elAtendCardOfertas.style.display = "none";
    return;
  }

  elAtendCardOfertas.style.display = (abaAtendimentoAtiva === "ia") ? "flex" : "none";
  const chaveMomento = grupoAtivo.key;

  const appContexto = {
    ...appPrincipal,
    clienteNome: grupoAtivo.clienteNome || appPrincipal.clienteNome,
    codCliente: grupoAtivo.codCliente || appPrincipal.codCliente,
    arrServ: Array.isArray(grupoAtivo.servicosUnificados) && grupoAtivo.servicosUnificados.length > 0
      ? grupoAtivo.servicosUnificados
      : (appPrincipal.arrServ || [])
  };

  const perfil = consolidarPerfilClinicoCompleto(
    appContexto,
    state.todosSaldosCliente || saldosAtivosCabine || [],
    historicoLaserAtivo || [],
    sexoClienteAtivo
  );

  // Busca contexto comercial do MCP do AtendiAi (cache de 30 min -> quase 0ms)
  const contextoAtendi = await carregarContextoComercialAtendi({ forcar: forcarIa }).catch(() => null);
  if (!grupoAtivo || grupoAtivo.key !== chaveMomento) return;

  const estrategiaLocal = montarRoteiroLocalFallback(appContexto, perfil);
  liveCoachEstado.grupoKey = chaveMomento;
  liveCoachEstado.perfil = perfil;
  liveCoachEstado.estrategia = estrategiaLocal;
  liveCoachEstado.contextoAtendi = contextoAtendi;
  liveCoachEstado.etapaAtual = "gancho";

  // Gera UMA única fala pela IA já com fase + oferta decididas deterministicamente
  try {
    const roteiroIa = await gerarRoteiroLiveCoachCabineIa({
      clienteNome: appContexto.clienteNome,
      sexo: sexoClienteAtivo,
      resumoAreasHoje: estrategiaLocal.resumoAreasHoje,
      estrategia: estrategiaLocal,
      contextoAtendi,
      forcar: forcarIa
    });

    if (!grupoAtivo || grupoAtivo.key !== chaveMomento) return;
    const falaIaLimpa = String(roteiroIa?.fala || "").trim();
    if (!falaCabineEhSegura(falaIaLimpa, appContexto.clienteNome)) {
      throw new Error("Fala descartada pela trava anti-alucinação");
    }

    liveCoachEstado.roteiro = roteiroIa;
    liveCoachEstado.modo = "roteiro";
    liveCoachEstado.ofertaAtiva = roteiroIa.ofertaPrincipal;
    liveCoachEstado.falaAtual = falaIaLimpa;
    registrarEventoTimelineCoach("inicial_ia");
    renderizarLiveCoachCabine();
  } catch (err) {
    console.warn("[LiveCoach] Usando fala local:", err?.message || err);
    if (!grupoAtivo || grupoAtivo.key !== chaveMomento) return;
    liveCoachEstado.roteiro = estrategiaLocal;
    liveCoachEstado.modo = "roteiro";
    liveCoachEstado.ofertaAtiva = estrategiaLocal.ofertaPrincipal;
    liveCoachEstado.falaAtual = estrategiaLocal.fala || "";
    registrarEventoTimelineCoach("inicial_local");
    renderizarLiveCoachCabine();
  }

  // Liga a escuta ao vivo apenas DEPOIS que a fala inicial já está estável na tela
  iniciarEscutaLiveCoach();
}

// ================= INICIAR ATENDIMENTO NA CABINE =================
async function iniciarAtendimentoGrupo(grupo) {
  if (!grupo) return;
  silenciarAlertaAguardando();
  grupoAtivo = grupo;
  historicoLaserAtivo = [];
  saldosAtivosCabine = [];
  sexoClienteAtivo = null;
  state.todosPacotesCliente = [];
  state.todosSaldosCliente = [];
  state.selectedAppointment = grupo.agendamentos[0];
  state.currentServicosAgendadosHoje = [...grupo.servicosUnificados];
  state.currentListaServicosRegistro = [...grupo.servicosUnificados];

  playChime("start");
  iniciarGravacaoCabine().catch(() => {});

  // Alterna layout: Esquerda vira Parâmetros Anteriores, Direita vira Atendimento Ativo
  if (elLeftFila) elLeftFila.style.display = "none";
  if (elLeftHistorico) elLeftHistorico.style.display = "flex";
  if (elRightIdle) elRightIdle.style.display = "none";
  if (elRightActive) elRightActive.style.display = "flex";

  // Preenche cabeçalho da sessão
  if (elAtendNome) elAtendNome.textContent = grupo.clienteNome;
  if (elAtendMultiBadge) {
    if (grupo.agendamentos.length > 1) {
      elAtendMultiBadge.textContent = `📦 ${grupo.agendamentos.length} Pacotes Unificados`;
      elAtendMultiBadge.style.display = "inline-block";
    } else {
      elAtendMultiBadge.style.display = "none";
    }
  }
  if (elAtendStatusBadge) elAtendStatusBadge.textContent = "Em Atendimento";
  if (elAtendSubline) {
    elAtendSubline.textContent = `⏰ ${grupo.horaIni}${grupo.horaFim ? ` - ${grupo.horaFim}` : ""} • 📍 ${grupo.salaPrincipal} • Meta: ~${grupo.metaMin} min`;
  }
  if (elAtendPlanos) {
    elAtendPlanos.innerHTML = grupo.agendamentos.map(a =>
      `<span class="session-plano-tag">📦 ${a.nomePlano || a.procedimento || "Atendimento"} ${a.horario ? `(${a.horario})` : ""}</span>`
    ).join("");
  }

  iniciarCronometroCabine(grupo.metaMin);
  abaAtendimentoAtiva = gruposComOrcamentoLancado.has(grupo.key) ? "params" : "ia";
  atualizarEstadoBotaoFinalizarCabine();

  // Renderiza saldos iniciais e formulários imediatamente (0ms)
  resetarLiveCoachCabine();
  renderizarSaldosCabine([]);
  renderizarFormulariosCabine(grupo.servicosUnificados, []);
  atualizarEstadoBotaoFinalizarCabine();
  if (elAtendCardOfertas && !grupo.isAvaliacao && !gruposComOrcamentoLancado.has(grupo.key)) {
    const elFase = document.getElementById("cab-coach-fase-pill");
    const elOQue = document.getElementById("cab-coach-o-que");
    const elPorQue = document.getElementById("cab-coach-por-que");
    const elFala = document.getElementById("cab-coach-fala");
    if (elFase) {
      elFase.className = "cab-coach-fase-pill";
      elFase.textContent = "✨ Preparando oferta...";
    }
    if (elOQue) elOQue.textContent = "Analisando perfil da cliente...";
    const elPorQueRow = document.getElementById("cab-coach-por-que-row");
    if (elPorQue) elPorQue.textContent = "";
    if (elPorQueRow) elPorQueRow.style.display = "none";
    if (elFala) elFala.textContent = "Preparando o que falar...";
  }

  // Carrega histórico de parâmetros na coluna esquerda
  if (elHistDataBadge) elHistDataBadge.textContent = "Buscando...";
  if (elHistLista) {
    elHistLista.innerHTML = `<div class="cabine-empty-state"><div class="cabine-spinner"></div><p>Consultando prontuário da cliente...</p></div>`;
  }

  const promessasContexto = [];

  if (grupo.codCliente && state.currentToken) {
    promessasContexto.push(
      buscarParametrosLaserApi(state.currentToken, grupo.codCliente, state.currentCodEstab)
        .then(registros => {
          if (!grupoAtivo || grupoAtivo.key !== grupo.key) return;
          historicoLaserAtivo = Array.isArray(registros) ? registros : [];
          state.ultimosRegistrosLaserCliente = historicoLaserAtivo;
          renderizarHistoricoEsquerda(historicoLaserAtivo);
          atualizarFormulariosComHistorico(historicoLaserAtivo);
        })
        .catch(() => {
          if (!grupoAtivo || grupoAtivo.key !== grupo.key) return;
          renderizarHistoricoEsquerda([]);
        })
    );

    promessasContexto.push(
      buscarDadosClienteApi(state.currentToken, grupo.codCliente)
        .then(dados => {
          if (!grupoAtivo || grupoAtivo.key !== grupo.key) return;
          if (dados?.sexo) sexoClienteAtivo = normalizarSexo(dados.sexo);
          const telCadastro = dados?.celular || dados?.tel_celular || dados?.fone_celular || dados?.telefone || dados?.tel_residencial || dados?.fone || dados?.whatsapp || "";
          if (telCadastro && state.selectedAppointment && !state.selectedAppointment.telefone) {
            state.selectedAppointment.telefone = String(telCadastro).trim();
          }
          const emailCadastro = dados?.email || dados?.e_mail || "";
          if (emailCadastro && state.selectedAppointment && !state.selectedAppointment.email) {
            state.selectedAppointment.email = String(emailCadastro).trim();
          }
        })
        .catch(() => {})
    );
  } else {
    renderizarHistoricoEsquerda([]);
  }

  // Busca TODOS os pacotes da cliente + saldos de hoje + saldos de pacotes adicionais (visão 360° idêntica ao sidepanel)
  const agsComOrc = grupo.agendamentos.filter(a => a.codOrcamento);
  if (state.currentToken && (agsComOrc.length > 0 || grupo.codCliente)) {
    const pSaldosAgendados = agsComOrc.length > 0
      ? Promise.all(agsComOrc.map(a =>
          buscarSaldoVendaPlanoApi(state.currentToken, a.codOrcamento, a.codPlano, a.idGeinfo, state.currentCodEstab)
        )).then(resps => resps.flat().filter(Boolean)).catch(() => [])
      : Promise.resolve([]);

    const pTodosPacotes = grupo.codCliente
      ? buscarVendasPlanosClienteApi(state.currentToken, grupo.codCliente, state.currentCodEstab).catch(() => [])
      : Promise.resolve([]);

    promessasContexto.push(
      Promise.all([pSaldosAgendados, pTodosPacotes]).then(async ([saldosAgendados, vendasCliente]) => {
        if (!grupoAtivo || grupoAtivo.key !== grupo.key) return;

        const listaPacotes = Array.isArray(vendasCliente) ? vendasCliente : [];
        state.todosPacotesCliente = listaPacotes;

        let saldosFinais = [...saldosAgendados];
        renderizarSaldosCabine(saldosFinais);

        // Busca saldos dos demais pacotes ativos/pendentes (ignora cancelados e limita a 5 para não gerar rajada de requisições)
        const orcsAdicionais = listaPacotes
          .filter(p => {
            if (!p.cod_orcamento) return false;
            if (agsComOrc.some(a => String(a.codOrcamento) === String(p.cod_orcamento))) return false;
            const st = String(p.stOrc || p.status || "").toLowerCase();
            if (st.includes("cancel")) return false;
            return true;
          })
          .slice(0, 5);

        if (orcsAdicionais.length > 0) {
          const respsExtras = await Promise.all(orcsAdicionais.map(p =>
            buscarSaldoVendaPlanoApi(state.currentToken, p.cod_orcamento, p.cod_plano || 0, p.id_geinfo, state.currentCodEstab)
              .catch(() => [])
          ));
          if (!grupoAtivo || grupoAtivo.key !== grupo.key) return;
          const saldosExtras = respsExtras.flat().filter(Boolean);
          saldosFinais.push(...saldosExtras);
        }

        saldosAtivosCabine = saldosFinais;
        state.todosSaldosCliente = saldosFinais;
        renderizarSaldosCabine(saldosFinais);
      }).catch(() => {})
    );
  }

  // Aguarda TODAS as fontes de dados terminarem juntas e dispara a IA 360° completa
  Promise.allSettled(promessasContexto).then(() => {
    if (!grupoAtivo || grupoAtivo.key !== grupo.key) return;
    atualizarOfertasCabine();
  });
}

function voltarParaFila() {
  salvarRascunhoCabine();
  cancelarGravacaoCabine();
  pararCronometroCabine();
  resetarLiveCoachCabine();
  grupoAtivo = null;
  historicoLaserAtivo = [];

  if (elLeftHistorico) elLeftHistorico.style.display = "none";
  if (elLeftFila) elLeftFila.style.display = "flex";
  if (elRightActive) elRightActive.style.display = "none";
  if (elRightIdle) elRightIdle.style.display = "flex";

  renderizarFila();
}

// ================= COLUNA ESQUERDA: HISTÓRICO ANTERIOR =================
function gerarCardHistHtml(r, exibirData = false) {
  const parts = String(r.data_hora || r.data || "").split(" ");
  const dataPt = parts[0] ? formatarDataPtBr(parts[0]) : "";
  const hora = parts[1]?.substring(0, 5) || "";

  let tags = "";
  if (r.energia) tags += `<span class="hist-tag tag-energia">⚡ Energia: ${r.energia}</span>`;
  if (r.fototipo) tags += `<span class="hist-tag tag-fototipo">Fototipo: ${r.fototipo}</span>`;
  if (r.modo_aplicacao) tags += `<span class="hist-tag tag-modo">Modo: ${r.modo_aplicacao}</span>`;
  if (r.frequencia) tags += `<span class="hist-tag">Freq: ${r.frequencia}</span>`;
  if (r.qtd_disparos) tags += `<span class="hist-tag">Disparos: ${r.qtd_disparos}</span>`;

  return `
    <div class="hist-laser-card">
      <div class="hist-laser-header">
        <span class="hist-laser-area">⚡ ${r.area || "Área"}</span>
        <span class="hist-laser-time">${exibirData && dataPt ? `📅 ${dataPt} ` : ""}${hora ? `⏰ ${hora}` : ""}</span>
      </div>
      ${r.profissional ? `<div class="hist-laser-prof">👩‍⚕️ <strong>${r.profissional}</strong></div>` : ""}
      ${tags ? `<div class="hist-laser-tags">${tags}</div>` : ""}
      ${r.observacao ? `<div class="hist-laser-obs">${r.observacao}</div>` : ""}
    </div>
  `;
}

function renderizarHistoricoEsquerda(registros) {
  if (!elHistLista) return;
  if (!Array.isArray(registros) || registros.length === 0) {
    if (elHistDataBadge) elHistDataBadge.textContent = "1ª Sessão";
    elHistLista.innerHTML = `
      <div class="cabine-empty-state">
        <span style="font-size:26px;">🆕</span>
        <strong>Sem registros anteriores</strong>
        <p>Nenhum parâmetro de laser gravado anteriormente para esta cliente.</p>
      </div>
    `;
    return;
  }

  const hojeIso = obterDataHojeIso();
  const primeiraData = String(registros[0].data_hora || registros[0].data || "").split(" ")[0];
  const primeiraIso = normalizarDataParaIso(primeiraData);

  const regsUltimoDia = primeiraIso
    ? registros.filter(r => normalizarDataParaIso(r.data_hora || r.data) === primeiraIso)
    : [registros[0]];

  if (elHistDataBadge) {
    elHistDataBadge.textContent = primeiraIso === hojeIso
      ? `Hoje (${formatarDataPtBr(primeiraData)})`
      : formatarDataPtBr(primeiraData);
  }

  const idsExibidos = new Set(regsUltimoDia.map(r => r.id));
  const outrasSessoes = registros.filter(r => !idsExibidos.has(r.id));

  let html = regsUltimoDia.map(r => gerarCardHistHtml(r, false)).join("");
  if (outrasSessoes.length > 0) {
    html += `
      <button type="button" class="hist-btn-more" id="cab-btn-more-hist">
        📜 Ver sessões anteriores (${outrasSessoes.length}) ▾
      </button>
      <div id="cab-more-hist-box" style="display: none; flex-direction: column; gap: 10px;">
        ${outrasSessoes.map(r => gerarCardHistHtml(r, true)).join("")}
      </div>
    `;
  }

  elHistLista.innerHTML = html;

  const btnMore = document.getElementById("cab-btn-more-hist");
  const boxMore = document.getElementById("cab-more-hist-box");
  if (btnMore && boxMore) {
    btnMore.addEventListener("click", () => {
      const aberto = boxMore.style.display === "flex";
      boxMore.style.display = aberto ? "none" : "flex";
    });
  }
}

// ================= SALDOS DAS ÁREAS DE HOJE =================
function renderizarSaldosCabine(saldosLista) {
  if (!grupoAtivo || !elAtendSaldos) return;
  const servs = grupoAtivo.servicosUnificados;
  if (elAtendQtdServicos) elAtendQtdServicos.textContent = `${servs.length} área${servs.length === 1 ? "" : "s"}`;

  const html = servs.map(s => {
    const nomeLimpo = s.nome.replace(/^\d+\s*-\s*/, "").trim();
    const normAlvo = normalizarNomeAreaParaMatch(nomeLimpo);
    const saldo = (saldosLista || []).find(item => {
      const c = item.cod_servico || item.codServ;
      if (s.cod_servico && c && String(c) === String(s.cod_servico)) return true;
      const nItem = normalizarNomeAreaParaMatch(item.servico || item.nome || "");
      return normAlvo && nItem && (nItem.includes(normAlvo) || normAlvo.includes(nItem));
    });

    const feitas = saldo ? (parseInt(saldo.gasto ?? saldo.realizadas ?? 0, 10) || 0) : 0;
    const total = saldo ? (parseInt(saldo.quantidade ?? saldo.contratadas ?? 0, 10) || 0) : 0;
    const pct = total > 0 ? Math.min(100, Math.round((feitas / total) * 100)) : 0;

    return `
      <div class="saldo-mini-card">
        <div class="saldo-mini-top">
          <span>${nomeLimpo}</span>
          <span style="color:#6b21a8;">${total > 0 ? `${feitas}/${total}` : "Agendada"}</span>
        </div>
        ${total > 0 ? `<div class="saldo-mini-bar"><div class="saldo-mini-fill" style="width:${pct}%"></div></div>` : ""}
      </div>
    `;
  }).join("");

  elAtendSaldos.innerHTML = html || `<div class="cabine-muted-text">Nenhuma área discriminada.</div>`;
}

// ================= FORMULÁRIOS DE PARÂMETROS DE HOJE =================
function gerarSubzonaCabineHtml(sub, subIdx, totalSubzonas) {
  const isMulti = totalSubzonas > 1;
  const rotulo = sub.rotulo || (subIdx === 0 ? "Geral" : `Sub-Zona ${subIdx + 1}`);
  const energiaValor = (sub.energiaValor !== undefined && sub.energiaValor !== null && sub.energiaValor !== "")
    ? sub.energiaValor
    : (sub.temEnergiaAnterior ? sub.energiaAnterior : "");
  const freqNum = sub.freqNum || 0.8;
  const disparosNum = sub.disparosNum || (subIdx > 0 ? 150 : 200);
  const fVal = String(sub.fototipo || "IV").toUpperCase();
  const fClean = (fVal.match(/^(I|II|III|IV|V|VI)\b/i) || [])[1] || "IV";
  const isHR = !String(sub.modo || "HR").toUpperCase().includes("SHR");

  return `
    <div class="cab-subzona-item"
         data-sub-idx="${subIdx}"
         data-orig-energia="${sub.origEnergia || 0}"
         data-orig-fototipo="${sub.origFototipo || fClean}"
         data-orig-modo="${sub.origModo || (isHR ? "HR" : "SHR")}">
      ${isMulti ? `
        <div class="cab-subzona-header">
          <span class="cab-subzona-tag">Zona ${subIdx + 1}</span>
          <input type="text" class="cab-subzona-input" value="${rotulo}" placeholder="Ex: Externa, Interna, Lábios">
          ${subIdx > 0 ? `<button type="button" class="cab-btn-remove-sub">🗑️ Excluir</button>` : ""}
        </div>
      ` : ""}

      <div class="cab-controls-grid">
        <div class="cab-field-group">
          <label class="cab-field-label">
            <span>Energia (J)</span>
            <span class="cab-anterior-hint">${sub.temEnergiaAnterior ? `Ant: ${sub.energiaAnterior}J` : "1ª vez"}</span>
          </label>
          <div class="cab-stepper stepper-energia">
            <button type="button" class="cab-step-btn" data-delta="-1">−</button>
            <input type="number" step="1" min="0" max="100" class="cab-step-input cab-param-energia" value="${energiaValor}" placeholder="J" ${!sub.temEnergiaAnterior ? 'data-sem-historico="1"' : ""}>
            <button type="button" class="cab-step-btn" data-delta="1">+</button>
          </div>
        </div>

        <div class="cab-field-group">
          <label class="cab-field-label">Fototipo</label>
          <select class="cab-select cab-param-fototipo">
            <option value="I" ${fClean === "I" ? "selected" : ""}>I • Muito clara</option>
            <option value="II" ${fClean === "II" ? "selected" : ""}>II • Clara</option>
            <option value="III" ${fClean === "III" ? "selected" : ""}>III • Morena clara</option>
            <option value="IV" ${fClean === "IV" ? "selected" : ""}>IV • Morena</option>
            <option value="V" ${fClean === "V" ? "selected" : ""}>V • Morena escura</option>
            <option value="VI" ${fClean === "VI" ? "selected" : ""}>VI • Negra</option>
          </select>
        </div>

        <div class="cab-field-group">
          <label class="cab-field-label">Modo</label>
          <select class="cab-select cab-param-modo">
            <option value="HR" ${isHR ? "selected" : ""}>HR (Pontual)</option>
            <option value="SHR" ${!isHR ? "selected" : ""}>SHR (Varredura)</option>
          </select>
        </div>

        <div class="cab-field-group">
          <label class="cab-field-label">Freq (Hz)</label>
          <div class="cab-stepper">
            <button type="button" class="cab-step-btn" data-delta="-0.2">−</button>
            <input type="number" step="0.1" min="0.1" max="10" class="cab-step-input cab-param-freq" value="${freqNum}">
            <button type="button" class="cab-step-btn" data-delta="0.2">+</button>
          </div>
        </div>

        <div class="cab-field-group">
          <label class="cab-field-label">Disparos</label>
          <div class="cab-stepper">
            <button type="button" class="cab-step-btn" data-delta="-50">−</button>
            <input type="number" step="10" min="0" max="9999" class="cab-step-input cab-param-disparos" value="${disparosNum}">
            <button type="button" class="cab-step-btn" data-delta="50">+</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function salvarRascunhoCabine() {
  if (!grupoAtivo || !elAtendForms) return;
  const cards = elAtendForms.querySelectorAll(".cab-param-card");
  if (!cards || cards.length === 0) return;

  const mapaAreas = new Map();
  cards.forEach((card, idx) => {
    const sCod = card.getAttribute("data-cod-serv") || "";
    const sNome = card.getAttribute("data-area-nome") || "";
    const status = card.getAttribute("data-status") || "realizada";
    const obsGeral = card.querySelector(".cab-param-obs")?.value || "";
    const skipObs = card.querySelector(".cab-skip-obs")?.value || "";
    const remover = card.querySelector(".cab-chk-remover")?.checked !== false;

    const subzonas = Array.from(card.querySelectorAll(".cab-subzona-item")).map(sub => ({
      rotulo: sub.querySelector(".cab-subzona-input")?.value?.trim() || "",
      energiaValor: sub.querySelector(".cab-param-energia")?.value || "",
      fototipo: sub.querySelector(".cab-param-fototipo")?.value || "IV",
      modo: sub.querySelector(".cab-param-modo")?.value || "HR",
      freqNum: sub.querySelector(".cab-param-freq")?.value || "0.8",
      disparosNum: sub.querySelector(".cab-param-disparos")?.value || "200"
    }));

    const confirmado = card.getAttribute("data-confirmado") === "true";
    const chave = `${sCod}_${normalizarAreaSemCodigo(sNome)}_${idx}`;
    mapaAreas.set(chave, { status, obsGeral, skipObs, remover, confirmado, subzonas });
  });

  rascunhoCabinePorGrupo.set(grupoAtivo.key, mapaAreas);
}

function atualizarResumoHeaderCard(card) {
  if (!card) return;
  const idxNum = Number(card.getAttribute("data-area-idx") || 0) + 1;
  const isRealizada = (card.getAttribute("data-status") || "realizada") === "realizada";
  const indexBadge = card.querySelector(".cab-param-index-badge");
  const summaryEl = card.querySelector(".cab-param-summary");
  const statusPill = card.querySelector(".cab-accordion-status-pill");

  if (!isRealizada) {
    const motivo = card.querySelector(".cab-skip-obs")?.value?.trim();
    if (indexBadge) {
      indexBadge.className = "cab-param-index-badge is-skip";
      indexBadge.textContent = "!";
    }
    if (summaryEl) {
      summaryEl.innerHTML = motivo ? `✕ Não Feito • ${motivo}` : "✕ Marcado como Não Feito";
    }
    if (statusPill) {
      statusPill.className = "cab-accordion-status-pill pill-skip";
      statusPill.textContent = "⚠️ Não Feito";
    }
    return;
  }

  const subItems = Array.from(card.querySelectorAll(".cab-subzona-item"));
  const todasComEnergia = subItems.length > 0 && subItems.every(s => parseFloat(s.querySelector(".cab-param-energia")?.value) > 0);
  const isConfirmado = card.getAttribute("data-confirmado") === "true";
  const estaOk = todasComEnergia && isConfirmado;

  if (indexBadge) {
    indexBadge.className = `cab-param-index-badge ${estaOk ? "is-ok" : ""}`;
    indexBadge.textContent = estaOk ? "✓" : String(idxNum);
  }

  if (summaryEl) {
    if (subItems.length > 1) {
      const partes = subItems.map((s, i) => {
        const rot = s.querySelector(".cab-subzona-input")?.value?.trim() || `Z${i + 1}`;
        const en = s.querySelector(".cab-param-energia")?.value?.trim();
        return `${rot}: <strong>${en ? `${en}J` : "--"}</strong>`;
      });
      summaryEl.innerHTML = (!isConfirmado && todasComEnergia ? "Última: " : "") + partes.join(" • ");
    } else if (subItems[0]) {
      const en = subItems[0].querySelector(".cab-param-energia")?.value?.trim();
      const fot = subItems[0].querySelector(".cab-param-fototipo")?.value || "IV";
      const mod = subItems[0].querySelector(".cab-param-modo")?.value || "HR";
      const disp = subItems[0].querySelector(".cab-param-disparos")?.value || "200";
      if (en && isConfirmado) {
        summaryEl.innerHTML = `⚡ <strong>${en}J</strong> • Fototipo ${fot} • ${mod} • ${disp} disp.`;
      } else if (en) {
        summaryEl.innerHTML = `Última sessão: ⚡ <strong>${en}J</strong> • Fototipo ${fot} • clique para revisar`;
      } else {
        summaryEl.innerHTML = `Aguardando definir energia (J) • Fototipo ${fot} • ${mod}`;
      }
    }
  }

  if (statusPill) {
    if (estaOk) {
      statusPill.className = "cab-accordion-status-pill pill-ok";
      statusPill.textContent = "✓ Confirmado";
    } else if (todasComEnergia) {
      statusPill.className = "cab-accordion-status-pill pill-pending";
      statusPill.textContent = "⏳ Revisar";
    } else {
      statusPill.className = "cab-accordion-status-pill pill-pending";
      statusPill.textContent = "Aguardando";
    }
  }
}

function alternarAcordeaoCardCabine(cardAlvo, forcarAberto = null) {
  if (!cardAlvo || !elAtendForms) return;
  const jaAberto = cardAlvo.classList.contains("is-open");
  const deveAbrir = forcarAberto !== null ? forcarAberto : !jaAberto;

  // Salva rascunho antes de alternar
  salvarRascunhoCabine();

  // Fecha todos os outros cards (regra do acordeão: apenas 1 aberto por vez)
  elAtendForms.querySelectorAll(".cab-param-card").forEach(c => {
    if (c !== cardAlvo) {
      c.classList.remove("is-open");
      atualizarResumoHeaderCard(c);
    }
  });

  if (deveAbrir) {
    cardAlvo.classList.add("is-open");
  } else {
    cardAlvo.classList.remove("is-open");
  }
  atualizarResumoHeaderCard(cardAlvo);
}

function renderizarFormulariosCabine(servicos, historico) {
  if (!elAtendForms) return;
  if (elAtendQtdParams) elAtendQtdParams.textContent = `${servicos.length} área${servicos.length === 1 ? "" : "s"}`;

  const temMultiplosAgs = grupoAtivo && grupoAtivo.agendamentos.length > 1;
  const rascunhoGrupo = grupoAtivo ? rascunhoCabinePorGrupo.get(grupoAtivo.key) : null;

  const html = servicos.map((s, idx) => {
    const sCod = s.cod_servico || s.codServ || (55556400 + idx);
    const sNome = s.nome || `Área #${idx + 1}`;
    const sNomeLimpo = sNome.replace(/^\d+\s*-\s*/, "").trim() || sNome;
    const areaFormatada = `${sCod} - ${sNome}`;
    let subzonas = extrairSubzonasHistorico(sNome, historico, sCod, null, s.codAgendamento);
    const jaGravada = subzonas.some(sz => sz.jaSalvoHoje);
    const jaNaoFeita = subzonas.some(sz => sz.isNaoRealizadaHoje);

    // Restaura rascunho se a aplicadora já digitou algo nesta cliente antes
    const chaveRasc = `${sCod}_${normalizarAreaSemCodigo(sNome)}_${idx}`;
    const rasc = rascunhoGrupo?.get(chaveRasc);
    if (rasc && Array.isArray(rasc.subzonas) && rasc.subzonas.length > 0) {
      subzonas = rasc.subzonas.map((rs, sIdx) => {
        const h = subzonas[sIdx] || subzonas[0] || {};
        return {
          ...h,
          rotulo: rs.rotulo || h.rotulo || (sIdx === 0 ? "Geral" : `Zona ${sIdx + 1}`),
          energiaValor: rs.energiaValor !== "" ? rs.energiaValor : (h.energiaValor || ""),
          fototipo: rs.fototipo || h.fototipo || "IV",
          modo: rs.modo || h.modo || "HR",
          freqNum: rs.freqNum || h.freqNum || 0.8,
          disparosNum: rs.disparosNum || h.disparosNum || 200
        };
      });
    }

    const isRealizada = rasc ? (rasc.status === "realizada") : !jaNaoFeita;
    const isConfirmado = jaGravada || Boolean(rasc?.confirmado);
    const obsGeral = rasc?.obsGeral || "";
    const skipObs = rasc?.skipObs || "";
    const removerChk = rasc ? rasc.remover !== false : true;
    const ehVirilha = sNomeLimpo.toLowerCase().includes("virilha");

    let badgeHtml = "";
    if (jaNaoFeita) {
      badgeHtml = `<span class="cab-badge-gravado nao-feita">✕ Não Feita Hoje</span>`;
    } else if (jaGravada) {
      badgeHtml = `<span class="cab-badge-gravado">✓ Gravado Hoje</span>`;
    }

    return `
      <div class="cab-param-card ${!isRealizada ? "is-skipped" : ""} ${jaGravada ? "is-gravado" : ""}"
           data-area-idx="${idx}"
           data-cod-serv="${sCod}"
           data-cod-agendamento="${s.codAgendamento || ""}"
           data-area-nome="${sNome}"
           data-area-formatada="${areaFormatada}"
           data-confirmado="${isConfirmado ? "true" : "false"}"
           data-status="${isRealizada ? "realizada" : "nao_realizada"}">

        <!-- CABEÇALHO DO ACORDEÃO (CLICÁVEL — COMEÇA FECHADO) -->
        <div class="cab-param-top cab-accordion-toggle" role="button" tabindex="0">
          <div class="cab-param-left">
            <span class="cab-param-index-badge">${idx + 1}</span>
            <div class="cab-param-header-text">
              <div class="cab-param-title-wrap">
                <span class="cab-param-name">${sNomeLimpo}</span>
                ${temMultiplosAgs && s.agendamentoHorario ? `<span class="cab-param-hora">⏰ ${s.agendamentoHorario}</span>` : ""}
                ${badgeHtml}
              </div>
              <div class="cab-param-summary">Clique para configurar parâmetros</div>
            </div>
          </div>

          <div class="cab-param-right">
            <span class="cab-accordion-status-pill pill-pending">Aguardando</span>
            <span class="cab-accordion-chevron">▾</span>
          </div>
        </div>

        <!-- CORPO EXPANSÍVEL (OCULTO POR PADRÃO, PRESERVA DOM AO FECHAR) -->
        <div class="cab-param-body">
          <div class="cab-param-status-bar">
            <span class="cab-param-status-bar-label">Status desta área hoje:</span>
            <div class="cab-status-toggle">
              <button type="button" class="cab-btn-status status-realizada ${isRealizada ? "active" : ""}" data-status="realizada">✓ Feito</button>
              <button type="button" class="cab-btn-status status-nao-realizada ${!isRealizada ? "active" : ""}" data-status="nao_realizada">✕ Não Feito</button>
            </div>
          </div>

          <div class="cab-sec-realizada" style="display:${isRealizada ? "flex" : "none"}; flex-direction:column; gap:10px;">
            <div class="cab-subzonas-list" style="display:flex; flex-direction:column; gap:8px;">
              ${subzonas.map((sz, sIdx) => gerarSubzonaCabineHtml(sz, sIdx, subzonas.length)).join("")}
            </div>

            <div class="cab-param-actions-row">
              <button type="button" class="cab-btn-subzona btn-cab-add-sub">➕ Dividir Sub-Zona</button>
              ${ehVirilha && subzonas.length === 1 ? `<button type="button" class="cab-btn-subzona btn-cab-3zonas">⚡ Dividir 3 Zonas (Externa / Interna / Lábios)</button>` : ""}
            </div>

            <input type="text" class="cab-obs-input cab-param-obs" value="${obsGeral}" placeholder="💬 Observação clínica desta área (opcional)...">

            <button type="button" class="cab-btn-confirmar-area">
              ✓ Confirmar Parâmetros desta Área
            </button>
          </div>

          <div class="cab-sec-nao-realizada" style="display:${!isRealizada ? "block" : "none"};">
            <div class="cab-skip-box">
              <label class="cab-skip-chk">
                <input type="checkbox" class="cab-chk-remover" ${removerChk ? "checked" : ""}>
                <span>Remover do agendamento (preserva saldo da cliente no Belle)</span>
              </label>
              <input type="text" class="cab-obs-input cab-skip-obs" value="${skipObs}" placeholder="Motivo (ex: Sensibilidade / Sol recente / Menstruada)...">
            </div>
          </div>
        </div>
      </div>
    `;
  }).join("");

  elAtendForms.innerHTML = html;
  elAtendForms.querySelectorAll(".cab-param-card").forEach(c => atualizarResumoHeaderCard(c));
  atualizarBannerStatusGravacaoCabine();
}

function atualizarFormulariosComHistorico(historico) {
  if (!elAtendForms) return;
  const cards = elAtendForms.querySelectorAll(".cab-param-card");
  cards.forEach(card => {
    const sCod = card.getAttribute("data-cod-serv") || "";
    const sNome = card.getAttribute("data-area-nome") || "";
    const sCodAg = card.getAttribute("data-cod-agendamento") || "";
    const subzonasHist = extrairSubzonasHistorico(sNome, historico, sCod, null, sCodAg);
    if (!subzonasHist || subzonasHist.length === 0) return;

    const jaGravada = subzonasHist.some(sz => sz.jaSalvoHoje);
    const jaNaoFeita = subzonasHist.some(sz => sz.isNaoRealizadaHoje);
    card.classList.toggle("is-gravado", jaGravada);
    if (jaGravada) card.setAttribute("data-confirmado", "true");

    const titleWrap = card.querySelector(".cab-param-title-wrap");
    if (titleWrap) {
      const badgeExist = titleWrap.querySelector(".cab-badge-gravado");
      if (jaNaoFeita) {
        if (badgeExist) { badgeExist.className = "cab-badge-gravado nao-feita"; badgeExist.textContent = "✕ Não Feita Hoje"; }
        else titleWrap.insertAdjacentHTML("beforeend", `<span class="cab-badge-gravado nao-feita">✕ Não Feita Hoje</span>`);
      } else if (jaGravada) {
        if (badgeExist) { badgeExist.className = "cab-badge-gravado"; badgeExist.textContent = "✓ Gravado Hoje"; }
        else titleWrap.insertAdjacentHTML("beforeend", `<span class="cab-badge-gravado">✓ Gravado Hoje</span>`);
      }
    }

    const subItems = card.querySelectorAll(".cab-subzona-item");
    subItems.forEach((subItem, sIdx) => {
      const h = subzonasHist[sIdx] || subzonasHist[0] || {};
      const hint = subItem.querySelector(".cab-anterior-hint");
      if (hint) hint.textContent = h.temEnergiaAnterior ? `Ant: ${h.energiaAnterior}J` : "1ª vez";
      if (h.temEnergiaAnterior) subItem.setAttribute("data-orig-energia", h.origEnergia || h.energiaAnterior || 0);

      const inpEnergia = subItem.querySelector(".cab-param-energia");
      if (inpEnergia && h.temEnergiaAnterior && h.energiaAnterior) {
        if (inpEnergia.value.trim() === "" || inpEnergia.hasAttribute("data-sem-historico")) {
          inpEnergia.value = h.energiaAnterior;
          inpEnergia.removeAttribute("data-sem-historico");
        }
      }
    });
    atualizarResumoHeaderCard(card);
  });

  salvarRascunhoCabine();
  atualizarBannerStatusGravacaoCabine();
}

// ================= VERIFICAÇÃO DE PENDENTES (MULTI-PLANOS SEM DUPLICIDADE) =================
function normalizarAreaSemCodigo(texto) {
  return normalizarNomeAreaParaMatch(
    String(texto || "").replace(/^\d+\s*-\s*/, "").replace(/\[.*?\]/g, "").trim()
  );
}

function registroBateComAreaHoje(reg, areaAlvo) {
  if (!reg || !areaAlvo) return false;
  const regCodAg = String(reg.codAgendamento || reg.cod_agendamento || reg.codConsulta || reg.cod_consulta || "").trim();
  const alvoCodAg = String(areaAlvo.codAgendamento || "").trim();
  if (regCodAg && alvoCodAg && regCodAg !== alvoCodAg) return false;

  const areaRegRaw = String(reg.area || "").trim();
  const codAlvo = String(areaAlvo.codServ || areaAlvo.cod_servico || "").trim();
  const ehCodReal = codAlvo && !/^555564\d+$/.test(codAlvo);
  if (ehCodReal) {
    const regCodServ = String(reg.codServ || reg.cod_serv || "").trim();
    if (regCodServ && regCodServ === codAlvo) return true;
    if (areaRegRaw.startsWith(`${codAlvo} -`) || areaRegRaw.startsWith(`${codAlvo}-`)) return true;
  }

  const nomeAlvo = normalizarAreaSemCodigo(areaAlvo.nomeArea || areaAlvo.nome || areaAlvo.area || "");
  const nomeReg = normalizarAreaSemCodigo(areaRegRaw);
  if (nomeAlvo && nomeReg) {
    if (nomeReg === nomeAlvo) return true;
    if (nomeAlvo.length >= 4 && (nomeReg.includes(nomeAlvo) || nomeAlvo.includes(nomeReg))) return true;
  }
  return false;
}

function filtrarPendentesHojeCabine(parametros) {
  const regsHoje = (historicoLaserAtivo || []).filter(r => isRegistroDeHoje(r, grupoAtivo?.agendamentos?.[0]));
  if (regsHoje.length === 0) return parametros;
  return parametros.filter(p => !regsHoje.some(r => registroBateComAreaHoje(r, p)));
}

function atualizarBannerStatusGravacaoCabine() {
  if (!elAtendStatusSalvar || !elAtendForms) return;
  const cards = Array.from(elAtendForms.querySelectorAll(".cab-param-card"));
  if (cards.length === 0) {
    elAtendStatusSalvar.style.display = "none";
    return;
  }
  const regsHoje = (historicoLaserAtivo || []).filter(r => isRegistroDeHoje(r, grupoAtivo?.agendamentos?.[0]));
  let salvas = 0;
  cards.forEach(c => {
    const area = {
      codServ: c.getAttribute("data-cod-serv") || "",
      nomeArea: c.getAttribute("data-area-nome") || "",
      codAgendamento: c.getAttribute("data-cod-agendamento") || ""
    };
    if (regsHoje.some(r => registroBateComAreaHoje(r, area))) salvas++;
  });

  if (salvas === cards.length) {
    elAtendStatusSalvar.style.display = "block";
    elAtendStatusSalvar.className = "cabine-save-banner status-success";
    elAtendStatusSalvar.textContent = `✓ Todos os parâmetros de hoje já foram gravados no prontuário (${salvas} área(s)).`;
  } else if (salvas > 0) {
    elAtendStatusSalvar.style.display = "block";
    elAtendStatusSalvar.className = "cabine-save-banner status-info";
    elAtendStatusSalvar.textContent = `ℹ️ ${salvas} de ${cards.length} área(s) já gravada(s) hoje. Ao finalizar, serão gravadas apenas as ${cards.length - salvas} área(s) pendente(s).`;
  } else {
    elAtendStatusSalvar.style.display = "none";
  }
}

function coletarParametrosCabine() {
  if (!elAtendForms || !grupoAtivo) return [];
  const d = new Date();
  const horaStr = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
  const hojeStr = `${obterDataHojeIso()} ${horaStr}`;
  const lista = [];

  elAtendForms.querySelectorAll(".cab-param-card").forEach(card => {
    const codServ = card.getAttribute("data-cod-serv") || "";
    const codAgendamento = card.getAttribute("data-cod-agendamento") || "";
    const areaNome = card.getAttribute("data-area-nome") || "Área";
    const areaFormatada = card.getAttribute("data-area-formatada") || areaNome;
    const isRealizada = (card.getAttribute("data-status") || "realizada") === "realizada";

    if (!isRealizada) {
      const removerDoAgendamento = card.querySelector(".cab-chk-remover")?.checked !== false;
      const skipObs = card.querySelector(".cab-skip-obs")?.value?.trim() || "";
      const obsFinal = skipObs ? (skipObs.startsWith("NÃO REALIZADA") ? skipObs : `NÃO REALIZADA: ${skipObs}`) : "NÃO REALIZADA HOJE";
      lista.push({
        cod_paciente: String(grupoAtivo.codCliente || ""),
        codAgendamento,
        data_hora: hojeStr,
        area: areaFormatada,
        codServ,
        fototipo: "IV",
        modo_aplicacao: "HR",
        energia: "",
        semEnergiaDefinida: false,
        frequencia: "",
        largura_pulso: "",
        qtd_disparos: "0",
        observacao: obsFinal,
        obs: obsFinal,
        profissional: state.currentUserName || "Profissional",
        isRealizada: false,
        removerDoAgendamento,
        isSemEvolucao: false,
        origEnergia: 0,
        currentEnergia: 0,
        nomeArea: areaNome
      });
      return;
    }

    const obsGeral = card.querySelector(".cab-param-obs")?.value?.trim() || "";
    const subItems = card.querySelectorAll(".cab-subzona-item");
    const multi = subItems.length > 1;

    subItems.forEach((sub, sIdx) => {
      const rotulo = sub.querySelector(".cab-subzona-input")?.value?.trim() || (multi ? (sIdx === 0 ? "Geral" : `Zona ${sIdx + 1}`) : "");
      const energia = (sub.querySelector(".cab-param-energia")?.value || "").trim();
      const fototipo = sub.querySelector(".cab-param-fototipo")?.value || "IV";
      const modo = sub.querySelector(".cab-param-modo")?.value || "HR";
      const freq = sub.querySelector(".cab-param-freq")?.value || "0,8";
      const disparos = sub.querySelector(".cab-param-disparos")?.value || "200";

      const origEnergia = parseFloat(sub.getAttribute("data-orig-energia")) || 0;
      const currentEnergia = parseFloat(energia) || 0;
      const isSemEvolucao = origEnergia > 0 && currentEnergia <= origEnergia;

      lista.push({
        cod_paciente: String(grupoAtivo.codCliente || ""),
        codAgendamento,
        data_hora: hojeStr,
        area: multi && rotulo ? `${areaFormatada} [${rotulo}]` : areaFormatada,
        codServ,
        fototipo,
        modo_aplicacao: modo,
        energia: String(energia),
        semEnergiaDefinida: !(currentEnergia > 0),
        frequencia: String(freq).replace(".", ","),
        largura_pulso: "",
        qtd_disparos: String(disparos),
        observacao: multi && rotulo ? (obsGeral ? `[${rotulo}] ${obsGeral}` : `[${rotulo}]`) : obsGeral,
        obs: multi && rotulo ? (obsGeral ? `[${rotulo}] ${obsGeral}` : `[${rotulo}]`) : obsGeral,
        profissional: state.currentUserName || "Profissional",
        isRealizada: true,
        removerDoAgendamento: false,
        isSemEvolucao,
        origEnergia,
        currentEnergia,
        nomeArea: multi && rotulo ? `${areaNome} [${rotulo}]` : areaNome
      });
    });
  });

  return lista;
}

// ================= FINALIZAR ATENDIMENTO (UNIFICANDO TODOS OS PLANOS) =================
async function finalizarAtendimentoCabine() {
  if (!grupoAtivo || finalizando) return;

  // Regra obrigatória: só libera a finalização se o orçamento da sessão foi lançado
  if (!gruposComOrcamentoLancado.has(grupoAtivo.key)) {
    if (elAtendStatusSalvar) {
      elAtendStatusSalvar.style.display = "block";
      elAtendStatusSalvar.className = "cabine-save-banner status-error";
      elAtendStatusSalvar.textContent = "🔒 Obrigatório: lance o orçamento desta sessão antes de finalizar o atendimento.";
      elAtendStatusSalvar.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    elBtnLancarOrcamentoFooter?.click();
    return;
  }

  finalizando = true;

  const isAvaliacao = Boolean(grupoAtivo.isAvaliacao);
  const todosParams = isAvaliacao ? [] : coletarParametrosCabine();
  const pendentes = isAvaliacao ? [] : filtrarPendentesHojeCabine(todosParams);

  const areasRealizadas = todosParams.filter(p => p.isRealizada !== false);
  const areasParaRemover = todosParams.filter(p => p.isRealizada === false && p.removerDoAgendamento !== false);

  // Trava de segurança: se TODAS as áreas foram marcadas como Não Feito com remoção do agendamento,
  // grava apenas o motivo no prontuário e NÃO finaliza como Atendido para preservar o saldo no Belle.
  if (!isAvaliacao && todosParams.length > 0 && areasRealizadas.length === 0 && areasParaRemover.length > 0) {
    if (pendentes.length > 0) {
      await salvarParametrosLaserEmLoteApi(pendentes);
    }
    finalizando = false;
    if (elAtendStatusSalvar) {
      elAtendStatusSalvar.style.display = "block";
      elAtendStatusSalvar.className = "cabine-save-banner status-info";
      elAtendStatusSalvar.textContent = "ℹ️ Todas as áreas foram marcadas como 'Não Feito'. Motivo registrado no prontuário e agendamento NÃO finalizado para preservar o saldo da cliente.";
    }
    return;
  }

  // Valida energia obrigatória nos pendentes (apenas quando não for Avaliação)
  const { possuiPendencia, areasSemEnergia } = isAvaliacao
    ? { possuiPendencia: false, areasSemEnergia: [] }
    : verificarParametrosObrigatorios(pendentes);
  if (possuiPendencia) {
    finalizando = false;
    definirAbaAtendimentoCabine("params");
    const nomes = areasSemEnergia.map(a => a.nomeArea).join(", ");
    let primeiroCardErro = null;
    let primeiroInpErro = null;
    elAtendForms.querySelectorAll(".cab-param-card").forEach(card => {
      if ((card.getAttribute("data-status") || "realizada") !== "realizada") return;
      card.querySelectorAll(".cab-param-energia").forEach(inp => {
        if (!(parseFloat(inp.value) > 0)) {
          inp.classList.add("input-erro");
          if (!primeiroCardErro) {
            primeiroCardErro = card;
            primeiroInpErro = inp;
          }
        }
      });
    });
    if (primeiroCardErro) {
      alternarAcordeaoCardCabine(primeiroCardErro, true);
      setTimeout(() => primeiroInpErro?.focus(), 50);
    }
    if (elAtendStatusSalvar) {
      elAtendStatusSalvar.style.display = "block";
      elAtendStatusSalvar.className = "cabine-save-banner status-error";
      elAtendStatusSalvar.textContent = `⚠️ Informe a energia (J) aplicada hoje em: ${nomes}.`;
    }
    return;
  }

  // Trava de revisão: impede finalizar com áreas pré-preenchidas da última sessão sem revisar/confirmar hoje
  if (!isAvaliacao && elAtendForms) {
    const cardsNaoConfirmados = Array.from(elAtendForms.querySelectorAll(".cab-param-card")).filter(c => {
      const isReal = (c.getAttribute("data-status") || "realizada") === "realizada";
      const jaConfirmou = c.getAttribute("data-confirmado") === "true";
      return isReal && !jaConfirmou;
    });
    if (cardsNaoConfirmados.length > 0) {
      finalizando = false;
      definirAbaAtendimentoCabine("params");
      const nomesPend = cardsNaoConfirmados
        .map(c => (c.getAttribute("data-area-nome") || "Área").replace(/^\d+\s*-\s*/, "").trim())
        .join(", ");
      const primeiroPend = cardsNaoConfirmados[0];
      alternarAcordeaoCardCabine(primeiroPend, true);
      primeiroPend.scrollIntoView({ behavior: "smooth", block: "center" });
      if (elAtendStatusSalvar) {
        elAtendStatusSalvar.style.display = "block";
        elAtendStatusSalvar.className = "cabine-save-banner status-error";
        elAtendStatusSalvar.textContent = `⏳ Revise e confirme os parâmetros de hoje antes de finalizar: ${nomesPend}.`;
      }
      return;
    }
  }

  // Checa trava de evolução nos pendentes
  const { possuiSemEvolucao, areasSemEvolucao } = verificarEvolucaoParametros(pendentes);

  const executarConclusao = async () => {
    if (elBtnFinalizar) {
      elBtnFinalizar.disabled = true;
      elBtnFinalizar.textContent = "⏳ Salvando parâmetros...";
    }

    // 1. Grava apenas parâmetros pendentes no prontuário
    if (pendentes.length > 0) {
      const resSalvar = await salvarParametrosLaserEmLoteApi(pendentes);
      if (!resSalvar || !resSalvar.success) {
        finalizando = false;
        if (elBtnFinalizar) {
          elBtnFinalizar.disabled = false;
          elBtnFinalizar.textContent = "✅ Finalizar Atendimento";
        }
        if (elAtendStatusSalvar) {
          elAtendStatusSalvar.style.display = "block";
          elAtendStatusSalvar.className = "cabine-save-banner status-error";
          elAtendStatusSalvar.textContent = `Erro ao salvar parâmetros no Belle: ${resSalvar?.error || "Verifique a conexão."}`;
        }
        return;
      }
    }

    // 2. Edita (gravando o tempo de cabine e códigos dos planos formatados na observação) e finaliza TODOS os planos juntos
    const agsAlvo = grupoAtivo.agendamentos;
    const elapsedSec = sessaoInicioMs ? Math.max(1, Math.floor((Date.now() - sessaoInicioMs) / 1000)) : 0;
    const tempoTotalTexto = formatarTimer(elapsedSec);
    const resumoPlanos = agsAlvo.map(a => {
      const cod = String(a.codConsulta || a.id || "").trim();
      const nomePlano = String(a.nomePlano || a.procedimento || "Plano").trim();
      return `#${cod} - ${nomePlano}`;
    });
    const observacaoTempoCabine = agsAlvo.length > 1
      ? [
          "--- REGISTRO CABINE (UNIFICADO) ---",
          "Planos atendidos juntos:",
          ...resumoPlanos.map(p => `• ${p}`),
          `Tempo total em cabine: ${tempoTotalTexto}`
        ].join("\n")
      : [
          "--- REGISTRO CABINE ---",
          `Plano: ${resumoPlanos[0]}`,
          `Tempo em cabine: ${tempoTotalTexto}`
        ].join("\n");

    let falhas = 0;

    for (let i = 0; i < agsAlvo.length; i++) {
      const ag = agsAlvo[i];
      const codAg = String(ag.codConsulta || ag.id);
      if (elBtnFinalizar) {
        elBtnFinalizar.textContent = agsAlvo.length > 1
          ? `⏳ Finalizando plano ${i + 1} de ${agsAlvo.length}...`
          : "⏳ Finalizando no Belle...";
      }

      const removerAg = areasParaRemover.filter(p => String(p.codAgendamento) === codAg || agsAlvo.length === 1);
      const realizadasAg = areasRealizadas.filter(p => String(p.codAgendamento) === codAg || agsAlvo.length === 1);

      const resEd = await atualizarServicosAgendamentoApi(
        state.currentToken,
        ag,
        {
          areasParaRemover: removerAg,
          areasRealizadas: realizadasAg,
          observacaoExtra: observacaoTempoCabine
        },
        state.currentCodEstab
      );

      if (!resEd || !resEd.success) {
        falhas++;
        continue;
      }

      const okFin = await finalizarAtendimentoApi(state.currentToken, codAg, state.currentCodEstab);
      if (okFin) {
        ag.status = "finalizado";
        ag.statusFormatado = "Atendido";
      } else {
        falhas++;
      }
    }

    finalizando = false;
    if (elBtnFinalizar) {
      elBtnFinalizar.disabled = false;
      elBtnFinalizar.textContent = "✅ Finalizar Atendimento";
    }

    if (falhas === 0) {
      // Snapshot da telemetria ANTES de resetar o Live Coach para envio assíncrono ao Atendi
      const codsAg = agsAlvo.map(a => String(a.codConsulta || a.id || "").trim()).filter(Boolean);
      const orcInfo = orcamentoLancadoPorGrupo.get(grupoAtivo.key) || {};
      const payloadTelemetriaCabine = {
        applicator_name: state.currentUserName || "Aplicadora",
        applicator_belle_code:
          state.currentUserData?.cod_usuario ||
          state.currentUserData?.login ||
          state.currentCodUsuario ||
          null,
        client_name: grupoAtivo.clienteNome || "Cliente",
        client_phone: state.selectedAppointment?.telefone || agsAlvo[0]?.telefone || null,
        client_belle_id: grupoAtivo.codCliente ? String(grupoAtivo.codCliente) : null,
        belle_appointment_ids: codsAg,
        room_name: grupoAtivo.salaPrincipal || null,
        session_status: isAvaliacao ? "avaliacao" : "finalizado",
        started_at: sessaoInicioMs ? new Date(sessaoInicioMs).toISOString() : null,
        finished_at: new Date().toISOString(),
        duration_seconds: elapsedSec,
        target_minutes: Number(grupoAtivo.metaMin || 15),
        areas_planned: (grupoAtivo.servicosUnificados || []).map(s => s.nome || s.servico).filter(Boolean),
        areas_done: areasRealizadas.map(p => p.nomeArea).filter(Boolean),
        had_evolution_warning: Boolean(possuiSemEvolucao),
        cycle_phase: liveCoachEstado.ofertaAtiva?.tipoFase || liveCoachEstado.estrategia?.faseCiclo || null,
        ai_suggested_offer: liveCoachEstado.ofertaAtiva || liveCoachEstado.roteiro?.ofertaPrincipal || null,
        coach_timeline: Array.isArray(liveCoachEstado.timeline) ? [...liveCoachEstado.timeline] : [],
        transcript: (liveCoachAudio.transcricaoCompleta || liveCoachAudio.transcricaoFinal || "").trim() || null,
        opportunity_id: orcInfo.opportunityId || null,
        contact_id: orcInfo.contactId || null,
        launched_offer_title: orcInfo.titulo || null,
        launched_offer_value: Number(orcInfo.valorNumerico || 0),
        launched_offer_summary: orcInfo.resumoConversa || null
      };

      const nomeUnidadeAtual = String(
        state.currentClinicaNome ||
        elUnidadeNome?.textContent ||
        `Unidade ${state.currentCodEstab || "1"}`
      ).trim();
      const metaAudio = {
        unidade: nomeUnidadeAtual,
        codCliente: grupoAtivo.codCliente,
        nomeCliente: grupoAtivo.clienteNome,
        data: obterDataHojeIso(),
        horario: grupoAtivo.horaIni,
        codsAgendamento: codsAg
      };

      resetarLiveCoachCabine();
      // Captura o áudio imediatamente (libera o microfone em <50ms) e envia sessão + áudio em segundo plano
      const capturaAudio = await capturarBlobGravacaoAtual();
      (async () => {
        try {
          const resSessao = await registrarSessaoCabineNoAtendi(payloadTelemetriaCabine).catch((err) => {
            console.warn("[Cabine -> Atendi] Falha ao registrar sessão:", err);
            return null;
          });
          if (capturaAudio) {
            const resDrive = await enviarBlobGravacaoParaDrive(capturaAudio, metaAudio).catch(() => null);
            if (resSessao?.id && resDrive?.ok && (resDrive.url || resDrive.fileId)) {
              await anexarAudioSessaoCabineNoAtendi(resSessao.id, {
                url: resDrive.url || "",
                fileId: resDrive.fileId || ""
              }).catch(() => {});
            }
          }
        } catch (err) {
          console.warn("[Cabine -> Atendi] Erro assíncrono na telemetria:", err);
        }
      })();

      if (grupoAtivo?.key) {
        rascunhoCabinePorGrupo.delete(grupoAtivo.key);
        orcamentoLancadoPorGrupo.delete(grupoAtivo.key);
      }
      playChime("finish");
      voltarParaFila();
      await carregarAgendaCabine();
    } else if (elAtendStatusSalvar) {
      elAtendStatusSalvar.style.display = "block";
      elAtendStatusSalvar.className = "cabine-save-banner status-error";
      elAtendStatusSalvar.textContent = "⚠️ Não foi possível finalizar todos os planos no Belle. Tente novamente.";
    }
  };

  if (possuiSemEvolucao) {
    if (elModalTravaLista) {
      elModalTravaLista.innerHTML = areasSemEvolucao.map(a =>
        `<li>${a.nomeArea}: Anterior ${a.origEnergia}J → Hoje ${a.currentEnergia}J</li>`
      ).join("");
    }
    callbackConfirmarTrava = executarConclusao;
    if (elModalTrava) elModalTrava.style.display = "flex";
  } else {
    await executarConclusao();
  }
}

// ================= ABA 2: ATENDIDOS HOJE (AGRUPADO POR CLIENTE) =================
function agruparPorCliente(lista) {
  const mapa = new Map();
  (lista || []).forEach(ag => {
    const key = ag.codCliente
      ? `cli_${ag.codCliente}`
      : `nom_${String(ag.clienteNome || "").toLowerCase().trim()}`;
    if (!mapa.has(key)) {
      mapa.set(key, {
        key,
        clienteNome: ag.clienteNome || "Cliente",
        codCliente: ag.codCliente || "",
        agendamentos: []
      });
    }
    mapa.get(key).agendamentos.push(ag);
  });

  return Array.from(mapa.values()).map(g => {
    g.agendamentos.sort((a, b) => (a.horario || "").localeCompare(b.horario || ""));
    const horaIni = g.agendamentos[0]?.horario || "--:--";
    const horaFim = g.agendamentos[g.agendamentos.length - 1]?.hrFim || "";
    const planos = [...new Set(g.agendamentos.map(a => a.nomePlano || a.procedimento).filter(Boolean))];
    const areas = [...new Set(
      g.agendamentos.flatMap(a => extrairServicosDeAgendamento(a).map(s => s.nome.replace(/^\d+\s*-\s*/, "").trim())).filter(Boolean)
    )];
    const salas = [...new Set(g.agendamentos.map(a => a.salaNome || a.sala).filter(Boolean))];
    return {
      ...g,
      horaIni,
      horaFim,
      planos,
      areas,
      sala: salas.join(" / ") || "-"
    };
  }).sort((a, b) => (a.horaIni || "").localeCompare(b.horaIni || ""));
}

function renderizarHistoricoDia() {
  const todos = (state.appointmentsData || []).filter(a => {
    if (a.isBloqueado || a.status === "bloqueado") return false;
    if (salaSelecionada !== "todas") {
      const sNome = String(a.salaNome || a.sala || "").trim().toLowerCase();
      if (sNome !== salaSelecionada.toLowerCase()) return false;
    }
    return true;
  });

  const finalizadosPorCliente = agruparPorCliente(todos.filter(a => a.status === "finalizado"));
  const aguardandoPorCliente = agruparPorCliente(todos.filter(a => a.status === "aguardando"));
  const confirmadosPorCliente = agruparPorCliente(todos.filter(a => a.status === "confirmado"));
  const faltasPorCliente = agruparPorCliente(todos.filter(a => a.status === "falta"));

  if (elBadgeAtendidos) elBadgeAtendidos.textContent = finalizadosPorCliente.length;
  if (elKpiFinalizados) elKpiFinalizados.textContent = finalizadosPorCliente.length;
  if (elKpiAguardando) elKpiAguardando.textContent = aguardandoPorCliente.length;
  if (elKpiConfirmados) elKpiConfirmados.textContent = confirmadosPorCliente.length;
  if (elKpiFaltas) elKpiFaltas.textContent = faltasPorCliente.length;

  if (!elHistTbody) return;
  if (finalizadosPorCliente.length === 0) {
    elHistTbody.innerHTML = `<tr><td colspan="5" class="cabine-table-empty">Nenhum atendimento finalizado neste dia ainda.</td></tr>`;
    return;
  }

  elHistTbody.innerHTML = finalizadosPorCliente.map(g => {
    const multiBadge = g.agendamentos.length > 1
      ? ` <span class="fila-multi-pill">${g.agendamentos.length} Pacotes</span>`
      : "";
    const planosHtml = g.planos.length > 0
      ? `<div style="font-weight:700;color:#0f172a;">${g.planos.join(" • ")}</div>`
      : "";
    const areasHtml = g.areas.length > 0
      ? `<div style="font-size:11.5px;color:#64748b;margin-top:2px;">${g.areas.join(", ")}</div>`
      : "";

    return `
      <tr>
        <td><strong>${g.horaIni}</strong></td>
        <td><strong>${g.clienteNome}</strong>${multiBadge}</td>
        <td>${planosHtml}${areasHtml}</td>
        <td>${g.sala}</td>
        <td><span class="cab-badge-gravado">✓ Atendido</span></td>
      </tr>
    `;
  }).join("");
}

// ================= CARREGAMENTO DE SESSÃO & AGENDA =================
function popularSelectSalas() {
  if (!elSelectSala) return;
  const salasSet = new Set();
  (state.currentSalas || []).forEach(s => { if (s.nome || s.title) salasSet.add(s.nome || s.title); });
  (state.appointmentsData || []).forEach(a => { if (a.salaNome || a.sala) salasSet.add(a.salaNome || a.sala); });

  const salas = Array.from(salasSet).sort();
  const valorAtual = salaSelecionada;
  elSelectSala.innerHTML = `<option value="todas">Todas as Cabines (${salas.length})</option>` +
    salas.map(s => `<option value="${s}" ${s === valorAtual ? "selected" : ""}>${s}</option>`).join("");
}

async function carregarAgendaCabine() {
  if (!state.currentToken) return;
  const dataIso = obterDataHojeIso();
  atualizarLabelDataCabine(dataIso);

  try {
    let arrGrid = arrGridDaUnidade(state.currentCodEstab);
    if (!arrGrid || arrGrid.length === 0) {
      const gridSalas = await buscarGridSalaApi(state.currentToken, state.currentCodEstab);
      if (Array.isArray(gridSalas) && gridSalas.length > 0) {
        state.currentSalas = gridSalas;
        arrGrid = montarArrGridDeGridSala(gridSalas, state.currentCodEstab);
        definirArrGrid(state.currentCodEstab, arrGrid);
      }
    }

    const rawAgenda = await buscarAgendaApi(state.currentToken, dataIso, arrGrid, state.currentCodEstab);
    state.appointmentsData = Array.isArray(rawAgenda) ? processarItensAgenda(rawAgenda) : [];
    popularSelectSalas();
    verificarNovosAguardandoNaFila();
    if (!grupoAtivo) renderizarFila();
    renderizarHistoricoDia();
  } catch (err) {
    console.warn("[Cabine] Erro ao carregar agenda:", err);
  }
}

async function inicializarCabine() {
  iniciarRelogio();
  inicializarModalLancamentoOrcamento();

  // Pré-carrega em background o catálogo, campanha e playbook oficial do AtendiAi MCP
  carregarContextoComercialAtendi().catch(() => {});

  // Clique nas abas da sessão (1. IA Ao Vivo & Orçamento | 2. Parâmetros do Laser)
  document.getElementById("cab-step-ind-1")?.addEventListener("click", () => {
    definirAbaAtendimentoCabine("ia");
  });
  document.getElementById("cab-step-ind-2")?.addEventListener("click", () => {
    definirAbaAtendimentoCabine("params");
  });

  // Botão do rodapé fixo: pausa a escuta do Coach para o microfone do modal ficar 100% livre
  elBtnLancarOrcamentoFooter?.addEventListener("click", () => {
    pausarEscutaLiveCoachTemporariamente();
    const ofertaAtiva = obterOfertaAtivaDoCoach();
    const ofertasLista = obterListaOfertasDoCoach();
    abrirModalLancamentoOrcamento({
      sugestaoInicial: ofertaAtiva?.titulo || "",
      ofertas: ofertasLista
    });
  });

  // Retoma a escuta ao vivo se o modal de orçamento for fechado sem lançar
  const retomarSeAindaEmSessao = () => {
    if (grupoAtivo && gruposComOrcamentoLancado.has(grupoAtivo.key)) return;
    setTimeout(() => retomarEscutaLiveCoach(), 250);
  };
  document.getElementById("btn-fechar-modal-orcamento")?.addEventListener("click", retomarSeAindaEmSessao);
  document.getElementById("btn-fechar-cancelar-orcamento")?.addEventListener("click", retomarSeAindaEmSessao);
  document.getElementById("modal-lancar-orcamento")?.addEventListener("click", (e) => {
    if (e.target?.id === "modal-lancar-orcamento") retomarSeAindaEmSessao();
  });

  try {
    const saved = await chrome.storage.local.get(["cabine_sala_selecionada"]);
    if (saved?.cabine_sala_selecionada) salaSelecionada = saved.cabine_sala_selecionada;
  } catch (e) {}

  try {
    const sessao = await resolverSessaoBelle();
    aplicarSessaoNoEstado(sessao);

    if (elUnidadeNome) elUnidadeNome.textContent = sessao.nomeUnidade || `Unidade #${sessao.unidade || "1"}`;
    if (sessao.dataAgenda) state.currentDataAgenda = sessao.dataAgenda;

    if (state.currentToken) {
      const userData = sessao.usuario || await buscarDadosUsuarioApi(state.currentToken, state.currentCodUsuario);
      if (userData) {
        state.currentUserData = userData;
        state.currentUserName = userData.nom_usuario || userData.nomeUsuario || state.currentUserName;
      }
      if (elUsuarioNome) elUsuarioNome.textContent = `👤 ${state.currentUserName || "Aplicadora"}`;
      await carregarAgendaCabine();
    } else {
      if (elUsuarioNome) elUsuarioNome.textContent = "⚠️ Faça login no Belle para conectar";
      if (elFilaLista) elFilaLista.innerHTML = `<div class="cabine-empty-state"><p>Sessão do Belle não encontrada. Recarregue a página do Belle.</p></div>`;
    }
  } catch (err) {
    console.error("[Cabine] Erro na inicialização:", err);
  }

  // Monitora chegadas de clientes ("Aguardando") a cada 10s sem interromper atendimento em curso
  setInterval(() => {
    if (document.visibilityState === "visible") {
      carregarAgendaCabine();
    }
  }, 10000);
}

// ================= EVENT LISTENERS =================
elBtnVoltarBelle?.addEventListener("click", () => {
  window.parent.postMessage({ type: "BELLE_CABINE_MINIMIZE" }, "*");
});

elBtnPrevDay?.addEventListener("click", () => deslocarDataCabine(-1));
elBtnNextDay?.addEventListener("click", () => deslocarDataCabine(1));
elBtnToday?.addEventListener("click", () => alterarDataCabine(obterDataLocalHojeIso()));
elBtnDatePicker?.addEventListener("click", () => {
  if (!elDateInput) return;
  if (typeof elDateInput.showPicker === "function") {
    try { elDateInput.showPicker(); return; } catch (e) {}
  }
  elDateInput.focus();
  elDateInput.click();
});
elDateInput?.addEventListener("change", (e) => {
  if (e.target.value) alterarDataCabine(e.target.value);
});

// Sincroniza automaticamente quando a data for alterada na agenda do Belle
try {
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.action === "BELLE_DATE_SELECTED" && msg.data && !grupoAtivo) {
      const iso = normalizarDataParaIso(msg.data);
      if (iso && iso !== obterDataHojeIso()) {
        alterarDataCabine(iso);
      }
    }
  });
} catch (e) {}

elTabLive?.addEventListener("click", () => {
  elTabLive.classList.add("active");
  elTabHistory?.classList.remove("active");
  if (elViewLive) elViewLive.style.display = "flex";
  if (elViewHistory) elViewHistory.style.display = "none";
});

elTabHistory?.addEventListener("click", () => {
  elTabHistory.classList.add("active");
  elTabLive?.classList.remove("active");
  if (elViewLive) elViewLive.style.display = "none";
  if (elViewHistory) elViewHistory.style.display = "flex";
  renderizarHistoricoDia();
});

elSelectSala?.addEventListener("change", (e) => {
  salaSelecionada = e.target.value;
  primeiraCargaFilaConcluida = false;
  silenciarAlertaAguardando();
  chrome.storage.local.set({ cabine_sala_selecionada: salaSelecionada }).catch(() => {});
  renderizarFila();
  renderizarHistoricoDia();
});

elBtnDismissWaiting?.addEventListener("click", () => silenciarAlertaAguardando());

elBtnRefresh?.addEventListener("click", () => carregarAgendaCabine());
elBtnRefreshHist?.addEventListener("click", () => carregarAgendaCabine());

let grupoParaMarcarFalhou = null;

elBtnIniciarProxima?.addEventListener("click", () => {
  if (grupoSelecionadoPreview) iniciarAtendimentoGrupo(grupoSelecionadoPreview);
});

elBtnMarcarFalhou?.addEventListener("click", () => {
  if (!grupoSelecionadoPreview || grupoSelecionadoPreview.statusGrupo !== "confirmado") return;
  grupoParaMarcarFalhou = grupoSelecionadoPreview;
  const qtdPlanos = grupoParaMarcarFalhou.agendamentos.length;
  if (elModalFalhouTexto) {
    elModalFalhouTexto.innerHTML = qtdPlanos > 1
      ? `Confirma que <strong>${grupoParaMarcarFalhou.clienteNome}</strong> não compareceu?<br><br>Os <strong>${qtdPlanos} planos agendados</strong> dela serão marcados como <strong>Falhou</strong>.`
      : `Confirma que <strong>${grupoParaMarcarFalhou.clienteNome}</strong> não compareceu ao atendimento das <strong>${grupoParaMarcarFalhou.horaIni}</strong>?`;
  }
  if (elModalFalhou) elModalFalhou.style.display = "flex";
});

elBtnFalhouCancelar?.addEventListener("click", () => {
  grupoParaMarcarFalhou = null;
  if (elModalFalhou) elModalFalhou.style.display = "none";
});

elBtnFalhouConfirmar?.addEventListener("click", async () => {
  const grupo = grupoParaMarcarFalhou;
  if (!grupo) return;

  if (elBtnFalhouConfirmar) {
    elBtnFalhouConfirmar.disabled = true;
    elBtnFalhouConfirmar.textContent = "⏳ Atualizando no Belle...";
  }

  let falhas = 0;
  for (const ag of grupo.agendamentos) {
    const res = await alterarStatusAgendamentoApi(state.currentToken, ag, "Falhou", state.currentCodEstab);
    if (res?.success) {
      ag.status = "falta";
      ag.statusFormatado = "Falhou";
    } else {
      falhas++;
    }
  }

  if (elBtnFalhouConfirmar) {
    elBtnFalhouConfirmar.disabled = false;
    elBtnFalhouConfirmar.textContent = "Confirmar Falhou";
  }
  if (elModalFalhou) elModalFalhou.style.display = "none";
  grupoParaMarcarFalhou = null;

  if (falhas > 0) {
    alert("Não foi possível alterar todos os agendamentos para 'Falhou' no Belle. Verifique a conexão e tente novamente.");
  }

  renderizarFila();
  renderizarHistoricoDia();
  carregarAgendaCabine();
});

elBtnVoltarFila?.addEventListener("click", () => voltarParaFila());
elBtnFinalizar?.addEventListener("click", () => finalizarAtendimentoCabine());

elBtnTravaCancelar?.addEventListener("click", () => {
  if (elModalTrava) elModalTrava.style.display = "none";
  finalizando = false;
  callbackConfirmarTrava = null;
});

elBtnTravaConfirmar?.addEventListener("click", async () => {
  if (elModalTrava) elModalTrava.style.display = "none";
  const fn = callbackConfirmarTrava;
  callbackConfirmarTrava = null;
  if (typeof fn === "function") await fn();
});

// Delegação de eventos nos formulários de parâmetros
elAtendForms?.addEventListener("click", (e) => {
  // 0. Acordeão (abrir esta área e fechar automaticamente as outras, preservando tudo)
  const toggleHeader = e.target.closest(".cab-accordion-toggle");
  if (toggleHeader) {
    const card = toggleHeader.closest(".cab-param-card");
    if (card) alternarAcordeaoCardCabine(card);
    return;
  }

  // 1. Toggle Feito / Não Feito
  const btnStatus = e.target.closest(".cab-btn-status");
  if (btnStatus) {
    const card = btnStatus.closest(".cab-param-card");
    if (!card) return;
    const novoStatus = btnStatus.getAttribute("data-status");
    card.setAttribute("data-status", novoStatus);
    card.querySelectorAll(".cab-btn-status").forEach(b => b.classList.remove("active"));
    btnStatus.classList.add("active");
    const isReal = novoStatus === "realizada";
    card.classList.toggle("is-skipped", !isReal);
    const secReal = card.querySelector(".cab-sec-realizada");
    const secNao = card.querySelector(".cab-sec-nao-realizada");
    if (secReal) secReal.style.display = isReal ? "flex" : "none";
    if (secNao) secNao.style.display = isReal ? "none" : "block";
    atualizarResumoHeaderCard(card);
    salvarRascunhoCabine();
    return;
  }

  // 2. Steppers (- / +)
  const stepBtn = e.target.closest(".cab-step-btn");
  if (stepBtn) {
    const wrap = stepBtn.closest(".cab-stepper");
    const inp = wrap?.querySelector("input");
    const card = stepBtn.closest(".cab-param-card");
    if (inp) {
      const delta = parseFloat(stepBtn.getAttribute("data-delta")) || 0;
      const min = inp.hasAttribute("min") ? parseFloat(inp.getAttribute("min")) : 0;
      const max = inp.hasAttribute("max") ? parseFloat(inp.getAttribute("max")) : 9999;
      const val = Math.min(max, Math.max(min, Number(((parseFloat(inp.value) || 0) + delta).toFixed(1))));
      inp.value = val;
      inp.classList.remove("input-erro");
      inp.removeAttribute("data-sem-historico");
    }
    if (card) {
      card.setAttribute("data-confirmado", "true");
      atualizarResumoHeaderCard(card);
    }
    salvarRascunhoCabine();
    return;
  }

  // 2.5. Confirmar Parâmetros desta Área (quando manteve a mesma energia ou revisou)
  const btnConfirmarArea = e.target.closest(".cab-btn-confirmar-area");
  if (btnConfirmarArea) {
    const card = btnConfirmarArea.closest(".cab-param-card");
    if (!card) return;
    const subItems = Array.from(card.querySelectorAll(".cab-subzona-item"));
    const inpVazio = subItems
      .map(s => s.querySelector(".cab-param-energia"))
      .find(inp => !(parseFloat(inp?.value) > 0));
    if (inpVazio) {
      inpVazio.classList.add("input-erro");
      inpVazio.focus();
      return;
    }
    card.setAttribute("data-confirmado", "true");
    atualizarResumoHeaderCard(card);
    salvarRascunhoCabine();

    // Avança automaticamente para a próxima área ainda não confirmada
    const proximoPendente = Array.from(elAtendForms.querySelectorAll(".cab-param-card")).find(c =>
      c !== card &&
      (c.getAttribute("data-status") || "realizada") === "realizada" &&
      c.getAttribute("data-confirmado") !== "true"
    );
    if (proximoPendente) {
      alternarAcordeaoCardCabine(proximoPendente, true);
      proximoPendente.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      alternarAcordeaoCardCabine(card, false);
      if (elAtendStatusSalvar && elAtendStatusSalvar.classList.contains("status-error")) {
        elAtendStatusSalvar.style.display = "none";
      }
    }
    return;
  }

  // 3. Adicionar 1 Sub-Zona
  const btnAdd = e.target.closest(".btn-cab-add-sub");
  if (btnAdd) {
    const card = btnAdd.closest(".cab-param-card");
    const list = card?.querySelector(".cab-subzonas-list");
    if (!list) return;
    const items = list.querySelectorAll(".cab-subzona-item");
    if (items.length >= 4) return;
    if (items.length === 1 && !items[0].querySelector(".cab-subzona-header")) {
      items[0].insertAdjacentHTML("afterbegin", `
        <div class="cab-subzona-header">
          <span class="cab-subzona-tag">Zona 1</span>
          <input type="text" class="cab-subzona-input" value="Geral">
        </div>
      `);
    }
    list.insertAdjacentHTML("beforeend", gerarSubzonaCabineHtml({ rotulo: `Zona ${items.length + 1}`, fototipo: "IV", modo: "HR", freqNum: 0.8, disparosNum: 150 }, items.length, items.length + 1));
    atualizarResumoHeaderCard(card);
    salvarRascunhoCabine();
    return;
  }

  // 4. Atalho 3 Zonas (Virilha: Externa / Interna / Lábios)
  const btn3Zonas = e.target.closest(".btn-cab-3zonas");
  if (btn3Zonas) {
    const card = btn3Zonas.closest(".cab-param-card");
    const list = card?.querySelector(".cab-subzonas-list");
    if (!list) return;
    const zonas = [
      { rotulo: "Externa", fototipo: "III", modo: "HR", freqNum: 0.8, disparosNum: 180 },
      { rotulo: "Interna", fototipo: "IV", modo: "HR", freqNum: 0.8, disparosNum: 140 },
      { rotulo: "Lábios", fototipo: "V", modo: "HR", freqNum: 0.8, disparosNum: 100 }
    ];
    list.innerHTML = zonas.map((z, i) => gerarSubzonaCabineHtml(z, i, 3)).join("");
    btn3Zonas.remove();
    atualizarResumoHeaderCard(card);
    salvarRascunhoCabine();
    return;
  }

  // 5. Remover Sub-Zona
  const btnRem = e.target.closest(".cab-btn-remove-sub");
  if (btnRem) {
    const item = btnRem.closest(".cab-subzona-item");
    const card = item?.closest(".cab-param-card");
    const list = item?.closest(".cab-subzonas-list");
    item?.remove();
    if (list && list.querySelectorAll(".cab-subzona-item").length === 1) {
      list.querySelector(".cab-subzona-header")?.remove();
    }
    if (card) atualizarResumoHeaderCard(card);
    salvarRascunhoCabine();
  }
});

elAtendForms?.addEventListener("input", (e) => {
  if (e.target?.classList?.contains("cab-param-energia")) {
    e.target.classList.remove("input-erro");
    e.target.removeAttribute("data-sem-historico");
  }
  const card = e.target?.closest?.(".cab-param-card");
  if (card) {
    card.setAttribute("data-confirmado", "true");
    atualizarResumoHeaderCard(card);
  }
  salvarRascunhoCabine();
});

elAtendForms?.addEventListener("change", (e) => {
  const card = e.target?.closest?.(".cab-param-card");
  if (card) {
    card.setAttribute("data-confirmado", "true");
    atualizarResumoHeaderCard(card);
  }
  salvarRascunhoCabine();
});

document.addEventListener("DOMContentLoaded", inicializarCabine);
