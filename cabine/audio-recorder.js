/**
 * BELLE COPILOT — GRAVADOR DE ÁUDIO DA CABINE (OPUS 24KBPS + UPLOAD GOOGLE DRIVE)
 * - 1 hora de voz em audio/webm;codecs=opus @ 24kbps ≈ 10,8 MB.
 * - Envia automaticamente ao Google Apps Script criando:
 *   {Pasta Raiz} / {codCliente} - {Nome} / {AAAA-MM-DD} / {HHhMM}_#{codAgendamento}.webm
 * - Fallback automático: se falhar o upload por rede, baixa o arquivo localmente para não perder o áudio.
 */

const DRIVE_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbwQaAKD2g4tJX-Vwiz8m-uhIE0-5Cg-doNtIAEudVF9GPG9UHQnxY3O3Ol3KzR3xs9mIQ/exec";
const DRIVE_WEBHOOK_TOKEN = "BELLE_CABINE_2026";

let mediaRecorder = null;
let mediaStream = null;
let audioChunks = [];
let mimeTypeAtivo = "audio/webm";
let gravandoAtualmente = false;

function escolherMelhorMimeType() {
  const candidatos = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4"
  ];
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  return candidatos.find(t => MediaRecorder.isTypeSupported(t)) || "";
}

function blobParaBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || "");
      const idx = dataUrl.indexOf(",");
      resolve(idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function baixarBackupLocal(blob, nomeArquivo) {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomeArquivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (e) {
    console.warn("[AudioCabine] Falha no backup local:", e);
  }
}

export function estaGravandoAudio() {
  return gravandoAtualmente;
}

export function abrirPaginaPermissaoMic() {
  try {
    const url = chrome.runtime.getURL("sidepanel/mic-permissao.html");
    window.open(url, "_blank", "width=520,height=420");
  } catch (e) {}
}

export async function iniciarGravacaoCabine() {
  cancelarGravacaoCabine();

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return { ok: false, motivo: "unsupported", erro: "Navegador sem suporte a gravação de áudio." };
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });

    const mime = escolherMelhorMimeType();
    const opcoes = { audioBitsPerSecond: 24000 }; // ~10.8 MB por hora (voz nítida)
    if (mime) opcoes.mimeType = mime;

    mediaRecorder = new MediaRecorder(mediaStream, opcoes);
    mimeTypeAtivo = mediaRecorder.mimeType || mime || "audio/webm";
    audioChunks = [];

    mediaRecorder.ondataavailable = (evt) => {
      if (evt.data && evt.data.size > 0) {
        audioChunks.push(evt.data);
      }
    };

    mediaRecorder.start(5000); // coleta pedaços a cada 5s
    gravandoAtualmente = true;
    console.log(`[AudioCabine] 🔴 Gravação iniciada (${mimeTypeAtivo} @ 24kbps).`);
    return { ok: true, mimeType: mimeTypeAtivo };
  } catch (err) {
    cancelarGravacaoCabine();
    const nome = String(err?.name || "");
    console.warn("[AudioCabine] Não foi possível iniciar microfone:", err);
    if (nome === "NotAllowedError" || nome === "PermissionDeniedError") {
      return { ok: false, motivo: "permission_denied", erro: "Permissão de microfone bloqueada." };
    }
    if (nome === "NotFoundError" || nome === "DevicesNotFoundError") {
      return { ok: false, motivo: "no_device", erro: "Nenhum microfone detectado." };
    }
    return { ok: false, motivo: "error", erro: err?.message || "Erro ao acessar microfone." };
  }
}

export function cancelarGravacaoCabine() {
  try {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.ondataavailable = null;
      mediaRecorder.onstop = null;
      mediaRecorder.stop();
    }
  } catch (e) {}

  try {
    if (mediaStream) {
      mediaStream.getTracks().forEach(t => t.stop());
    }
  } catch (e) {}

  mediaRecorder = null;
  mediaStream = null;
  audioChunks = [];
  gravandoAtualmente = false;
}

function pararGravacaoEObterBlob() {
  return new Promise((resolve) => {
    if (!mediaRecorder || mediaRecorder.state === "inactive") {
      const blob = audioChunks.length > 0 ? new Blob(audioChunks, { type: mimeTypeAtivo }) : null;
      cancelarGravacaoCabine();
      resolve(blob);
      return;
    }

    mediaRecorder.onstop = () => {
      const blob = audioChunks.length > 0 ? new Blob(audioChunks, { type: mimeTypeAtivo }) : null;
      try {
        if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());
      } catch (e) {}
      mediaRecorder = null;
      mediaStream = null;
      audioChunks = [];
      gravandoAtualmente = false;
      resolve(blob);
    };

    try {
      mediaRecorder.stop();
    } catch (e) {
      cancelarGravacaoCabine();
      resolve(null);
    }
  });
}

export async function capturarBlobGravacaoAtual() {
  if (!gravandoAtualmente && audioChunks.length === 0) {
    return null;
  }
  const blob = await pararGravacaoEObterBlob();
  if (!blob || blob.size < 200) {
    return null;
  }
  return { blob, mimeType: mimeTypeAtivo };
}

export async function enviarBlobGravacaoParaDrive(captura, {
  unidade = "",
  codCliente = "",
  nomeCliente = "Cliente",
  data = "",
  horario = "",
  codsAgendamento = []
} = {}) {
  if (!captura || !captura.blob || captura.blob.size < 200) {
    return { ok: true, ignorado: true };
  }

  const { blob, mimeType } = captura;
  const mimeBase = String(mimeType || "audio/webm");
  const ext = mimeBase.includes("ogg") ? "ogg" : (mimeBase.includes("mp4") ? "m4a" : "webm");
  const horaLimpa = String(horario || "").replace(":", "h").replace(/[^0-9h]/g, "") ||
    (() => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}`; })();
  const agsStr = (Array.isArray(codsAgendamento) && codsAgendamento.length > 0)
    ? `_#${codsAgendamento.join("-")}`
    : "";
  const nomeArquivo = `${horaLimpa}${agsStr}.${ext}`;
  const tamanhoMb = (blob.size / (1024 * 1024)).toFixed(2);
  const unidadeLimpa = String(unidade || "Sem Unidade").trim();

  console.log(`[AudioCabine] 📤 Enviando áudio (${tamanhoMb} MB) para Google Drive: ${unidadeLimpa} / ${codCliente} - ${nomeCliente} / ${data} / ${nomeArquivo}`);

  try {
    const audioBase64 = await blobParaBase64(blob);
    const payload = {
      token: DRIVE_WEBHOOK_TOKEN,
      unidade: unidadeLimpa,
      codCliente: String(codCliente || "SEM_COD").trim(),
      nomeCliente: String(nomeCliente || "Cliente").trim(),
      data: String(data || "").trim(),
      nomeArquivo,
      mimeType: mimeBase.split(";")[0] || "audio/webm",
      audioBase64
    };

    const res = await fetch(DRIVE_WEBHOOK_URL, {
      method: "POST",
      redirect: "follow",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(payload)
    });

    const json = await res.json().catch(() => null);
    if (res.ok && json && json.ok) {
      console.log(`[AudioCabine] ✅ Áudio salvo no Google Drive com sucesso!`, json.url || json.fileId);
      return { ok: true, fileId: json.fileId, url: json.url, tamanhoMb };
    }

    throw new Error(json?.error || `HTTP ${res.status}`);
  } catch (err) {
    console.warn("[AudioCabine] ⚠️ Falha ao enviar para o Google Drive. Salvando backup local:", err);
    const nomeBackup = `${codCliente || "cliente"}_${data || "hoje"}_${nomeArquivo}`.replace(/[\\/:*?"<>|]/g, "-");
    baixarBackupLocal(blob, nomeBackup);
    return { ok: false, backupLocal: true, erro: err?.message || "Falha de rede" };
  }
}

export async function finalizarEEnviarGravacaoCabine(meta = {}) {
  const captura = await capturarBlobGravacaoAtual();
  if (!captura) return { ok: true, ignorado: true };
  return enviarBlobGravacaoParaDrive(captura, meta);
}
