# Script Google Drive — Upload de Áudio da Cabine (Belle Copilot)

## Passo a passo de instalação (1 minuto)

1. Acesse [script.google.com](https://script.google.com) logado na conta Google que tem acesso de **Editor** à pasta.
2. Clique em **Novo projeto**.
3. Apague o código inicial e cole o código abaixo.
4. Clique em **Implantar → Nova implantação**:
   - Tipo: **App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
5. Autorize o acesso ao Google Drive quando solicitado e copie a **URL do App da Web** (`https://script.google.com/macros/s/.../exec`).

---

## Código do Google Apps Script

```javascript
const PASTA_RAIZ_ID = "152S4PEOgIxh2leHs8fco86v4h_eGrCql";
const CHAVE_SECRETA = "BELLE_CABINE_2026"; // pode trocar se quiser

function obterOuCriarPasta(pastaPai, nome) {
  const nomeLimpo = String(nome || "Sem Nome").replace(/[\\/:*?"<>|]/g, "-").trim();
  const iter = pastaPai.getFoldersByName(nomeLimpo);
  return iter.hasNext() ? iter.next() : pastaPai.createFolder(nomeLimpo);
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.token !== CHAVE_SECRETA) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: "Token inválido" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const raiz = DriveApp.getFolderById(PASTA_RAIZ_ID);
    const pastaUnidade = obterOuCriarPasta(raiz, body.unidade || "Sem Unidade");
    const nomePastaCliente = `${body.codCliente || "SEM_COD"} - ${body.nomeCliente || "Cliente"}`.trim();
    const pastaCliente = obterOuCriarPasta(pastaUnidade, nomePastaCliente);
    const pastaDia = obterOuCriarPasta(pastaCliente, body.data || "sem-data");

    const bytes = Utilities.base64Decode(body.audioBase64);
    const blob = Utilities.newBlob(bytes, body.mimeType || "audio/webm", body.nomeArquivo || "atendimento.webm");
    const arquivo = pastaDia.createFile(blob);

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      fileId: arquivo.getId(),
      url: arquivo.getUrl()
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
```

---

## Estrutura criada automaticamente no Google Drive

```text
📁 Pasta Raiz (152S4PEOgIxh2leHs8fco86v4h_eGrCql)
└── 📁 {Unidade}
    └── 📁 {codCliente} - {Nome da Cliente}
        └── 📁 {AAAA-MM-DD}
            └── 🎙️ {HHhMM}_#{codAgendamento}.webm
```
