/**
 * ALERTA DE ETD / SLA - VERSÃO GENÉRICA (GRANDE VOLUME)
 * -------------------------------------------------------
 * Objetivo: varrer uma base grande de registros e sinalizar
 * o que está ESTOURADO, em ALERTA (perto do prazo) ou NO PRAZO,
 * tanto pra ETD quanto pra SLA.
 *
 * ESTRUTURA ESPERADA na aba "Dados" (ajuste os índices em CONFIG
 * pra bater com sua planilha real):
 *
 *   A       B          C            D
 *   ID      Status     ETD          SLA
 *   12345   Pendente   13/07/2026   15/07/2026
 *   12346   Pendente   10/07/2026   11/07/2026
 *   ...
 *
 * SAÍDA na aba "Alertas": só os registros que estão em risco
 * ou estourados, ordenados por urgência.
 *
 * PERFORMANCE: para volume grande, o segredo é NUNCA ler/escrever
 * célula por célula dentro de um loop. Aqui a gente lê tudo de
 * uma vez (getValues) e escreve tudo de uma vez (setValues) no final.
 */

// ---------- CONFIGURAÇÃO (ajuste aqui conforme sua planilha) ----------
const CONFIG = {
  ABA_DADOS: "Página1",
  ABA_ALERTAS: "Alertas",
  COL_ID: 0,       // coluna A
  COL_STATUS: 1,   // coluna B
  COL_ETD: 2,      // coluna C
  COL_SLA: 3,       // coluna D
  DIAS_ALERTA: 1,   // quantos dias antes do prazo já considera "ALERTA"
  STATUS_IGNORAR: ["Concluído", "Cancelado"], // não gera alerta pra esses status
  EMAIL_DESTINO: "ffleugim@gmail.com" // opcional: coloque um e-mail aqui pra receber o resumo
};

function gerarAlertasETDeSLA() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const abaDados = planilha.getSheetByName(CONFIG.ABA_DADOS);
  const abaAlertas = planilha.getSheetByName(CONFIG.ABA_ALERTAS) || planilha.insertSheet(CONFIG.ABA_ALERTAS);

  // Leitura única de tudo (rápido mesmo com dezenas de milhares de linhas)
  const dados = abaDados.getDataRange().getValues();
  const linhas = dados.slice(1); // remove cabeçalho

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0); // zera hora pra comparar só a data

  const resultado = [];
  const contagem = { etdEstourado: 0, etdAlerta: 0, slaEstourado: 0, slaAlerta: 0 };

  linhas.forEach(function (linha) {
    const id = linha[CONFIG.COL_ID];
    const status = linha[CONFIG.COL_STATUS];

    // pula linha vazia ou status que não interessa (ex: já concluído)
    if (!id || CONFIG.STATUS_IGNORAR.indexOf(status) !== -1) return;

    const etd = linha[CONFIG.COL_ETD];
    const sla = linha[CONFIG.COL_SLA];

    const situacaoETD = avaliarPrazo(etd, hoje);
    const situacaoSLA = avaliarPrazo(sla, hoje);

    // conta pra resumo geral
    if (situacaoETD === "ESTOURADO") contagem.etdEstourado++;
    if (situacaoETD === "ALERTA") contagem.etdAlerta++;
    if (situacaoSLA === "ESTOURADO") contagem.slaEstourado++;
    if (situacaoSLA === "ALERTA") contagem.slaAlerta++;

    // só entra no relatório de alertas se pelo menos um dos dois está em risco
    if (situacaoETD !== "NO_PRAZO" || situacaoSLA !== "NO_PRAZO") {
      resultado.push([
        id,
        status,
        formatarData(etd),
        situacaoETD,
        formatarData(sla),
        situacaoSLA
      ]);
    }
  });

  // Ordena: ESTOURADO primeiro, depois ALERTA (prioriza o pior caso entre ETD/SLA)
  const prioridade = { ESTOURADO: 0, ALERTA: 1, NO_PRAZO: 2 };
  resultado.sort(function (a, b) {
    const piorA = Math.min(prioridade[a[3]], prioridade[a[5]]);
    const piorB = Math.min(prioridade[b[3]], prioridade[b[5]]);
    return piorA - piorB;
  });

  // Escreve tudo de uma vez (essencial pra performance em volume grande)
  abaAlertas.clear();
  const cabecalho = ["ID", "Status", "ETD", "Situação ETD", "SLA", "Situação SLA"];
  abaAlertas.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]).setFontWeight("bold");

  if (resultado.length > 0) {
    abaAlertas.getRange(2, 1, resultado.length, cabecalho.length).setValues(resultado);
    aplicarCoresDeAlerta(abaAlertas, resultado.length);
  }

  abaAlertas.autoResizeColumns(1, cabecalho.length);

  // Envia e-mail resumido, se configurado
  if (CONFIG.EMAIL_DESTINO) {
    enviarResumoPorEmail(contagem, resultado.length);
  }

  return contagem;
}

// Avalia se uma data está ESTOURADO, ALERTA (perto do prazo) ou NO_PRAZO
function avaliarPrazo(valorData, hoje) {
  if (!valorData) return "NO_PRAZO"; // sem data, ignora

  const data = new Date(valorData);
  data.setHours(0, 0, 0, 0);

  const diffMs = data - hoje;
  const diffDias = diffMs / (1000 * 60 * 60 * 24);

  if (diffDias < 0) return "ESTOURADO";
  if (diffDias <= CONFIG.DIAS_ALERTA) return "ALERTA";
  return "NO_PRAZO";
}

function formatarData(valor) {
  if (Object.prototype.toString.call(valor) === "[object Date]") {
    return Utilities.formatDate(valor, Session.getScriptTimeZone(), "dd/MM/yyyy");
  }
  return valor;
}

// Colore as linhas conforme a gravidade (vermelho = estourado, amarelo = alerta)
function aplicarCoresDeAlerta(aba, totalLinhas) {
  const situacoesETD = aba.getRange(2, 4, totalLinhas, 1).getValues();
  const situacoesSLA = aba.getRange(2, 6, totalLinhas, 1).getValues();

  for (let i = 0; i < totalLinhas; i++) {
    const linhaRange = aba.getRange(i + 2, 1, 1, 6);
    const pior = situacoesETD[i][0] === "ESTOURADO" || situacoesSLA[i][0] === "ESTOURADO"
      ? "ESTOURADO"
      : (situacoesETD[i][0] === "ALERTA" || situacoesSLA[i][0] === "ALERTA" ? "ALERTA" : null);

    if (pior === "ESTOURADO") {
      linhaRange.setBackground("#f4cccc"); // vermelho claro
    } else if (pior === "ALERTA") {
      linhaRange.setBackground("#fff2cc"); // amarelo claro
    }
  }
}

function enviarResumoPorEmail(contagem, totalAlertas) {
  const assunto = "Resumo de Alertas ETD/SLA - " + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
  const corpo =
    "Resumo automático de hoje:\n\n" +
    "ETD estourado: " + contagem.etdEstourado + "\n" +
    "ETD em alerta: " + contagem.etdAlerta + "\n" +
    "SLA estourado: " + contagem.slaEstourado + "\n" +
    "SLA em alerta: " + contagem.slaAlerta + "\n\n" +
    "Total de registros em risco: " + totalAlertas + "\n\n" +
    "Veja o detalhamento completo na aba 'Alertas' da planilha.";

  MailApp.sendEmail(CONFIG.EMAIL_DESTINO, assunto, corpo);
}

/**
 * Roda uma vez pra criar o gatilho automático (ex: todo dia às 7h,
 * antes do início do turno).
 */
function criarGatilhoDiario() {
  ScriptApp.newTrigger("gerarAlertasETDeSLA")
    .timeBased()
    .everyDays(1)
    .atHour(7)
    .create();
}
