/**
 * ALERTA DE ETD / SLA - VERSAO GENERICA (GRANDE VOLUME)
 */

const CONFIG = {
  ABA_DADOS: "Página1",
  ABA_ALERTAS: "Alertas",
  COL_ID: 0,
  COL_STATUS: 1,
  COL_ETD: 2,
  COL_SLA: 3,
  DIAS_ALERTA: 1,
  STATUS_IGNORAR: ["Concluído", "Cancelado"],
  EMAIL_DESTINO: "ffleugim@gmail.com",
  LINK_DASHBOARD: "https://lookerstudio.google.com/reporting/684166b0-31e9-4239-8c5e-978301efa550/page/neP5F"
};

function gerarAlertasETDeSLA() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const abaDados = planilha.getSheetByName(CONFIG.ABA_DADOS);
  const abaAlertas = planilha.getSheetByName(CONFIG.ABA_ALERTAS) || planilha.insertSheet(CONFIG.ABA_ALERTAS);

  const dados = abaDados.getDataRange().getValues();
  const linhas = dados.slice(1);

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const resultado = [];
  const contagem = { etdEstourado: 0, etdAlerta: 0, slaEstourado: 0, slaAlerta: 0 };

  linhas.forEach(function (linha) {
    const id = linha[CONFIG.COL_ID];
    const status = linha[CONFIG.COL_STATUS];

    if (!id || CONFIG.STATUS_IGNORAR.indexOf(status) !== -1) return;

    const etd = linha[CONFIG.COL_ETD];
    const sla = linha[CONFIG.COL_SLA];

    const situacaoETD = avaliarPrazo(etd, hoje);
    const situacaoSLA = avaliarPrazo(sla, hoje);

    if (situacaoETD === "ESTOURADO") contagem.etdEstourado++;
    if (situacaoETD === "ALERTA") contagem.etdAlerta++;
    if (situacaoSLA === "ESTOURADO") contagem.slaEstourado++;
    if (situacaoSLA === "ALERTA") contagem.slaAlerta++;

    if (situacaoETD !== "NO_PRAZO" || situacaoSLA !== "NO_PRAZO") {
      resultado.push([id, status, formatarData(etd), situacaoETD, formatarData(sla), situacaoSLA]);
    }
  });

  const prioridade = { ESTOURADO: 0, ALERTA: 1, NO_PRAZO: 2 };
  resultado.sort(function (a, b) {
    const piorA = Math.min(prioridade[a[3]], prioridade[a[5]]);
    const piorB = Math.min(prioridade[b[3]], prioridade[b[5]]);
    return piorA - piorB;
  });

  abaAlertas.clear();
  const cabecalho = ["ID", "Status", "ETD", "Situação ETD", "SLA", "Situação SLA"];
  abaAlertas.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]).setFontWeight("bold");

  if (resultado.length > 0) {
    abaAlertas.getRange(2, 1, resultado.length, cabecalho.length).setValues(resultado);
    aplicarCoresDeAlerta(abaAlertas, resultado.length);
  }

  abaAlertas.autoResizeColumns(1, cabecalho.length);

  if (CONFIG.EMAIL_DESTINO) {
    enviarResumoPorEmail(contagem, resultado.length);
  }

  return contagem;
}

function avaliarPrazo(valorData, hoje) {
  if (!valorData) return "NO_PRAZO";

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

function aplicarCoresDeAlerta(aba, totalLinhas) {
  const situacoesETD = aba.getRange(2, 4, totalLinhas, 1).getValues();
  const situacoesSLA = aba.getRange(2, 6, totalLinhas, 1).getValues();

  for (let i = 0; i < totalLinhas; i++) {
    const linhaRange = aba.getRange(i + 2, 1, 1, 6);
    const pior = situacoesETD[i][0] === "ESTOURADO" || situacoesSLA[i][0] === "ESTOURADO"
      ? "ESTOURADO"
      : (situacoesETD[i][0] === "ALERTA" || situacoesSLA[i][0] === "ALERTA" ? "ALERTA" : null);

    if (pior === "ESTOURADO") {
      linhaRange.setBackground("#f4cccc");
    } else if (pior === "ALERTA") {
      linhaRange.setBackground("#fff2cc");
    }
  }
}

function enviarResumoPorEmail(contagem, totalAlertas) {
  const dataHoje = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
  const assunto = "Alerta ETD/SLA — " + totalAlertas + " registros em risco (" + dataHoje + ")";

  const nivelUrgencia = contagem.etdEstourado + contagem.slaEstourado > 0 ? "CRÍTICO" : "ATENÇÃO";

  const corpo =
    "RESUMO DIÁRIO DE ALERTAS — ETD/SLA\n" +
    "═══════════════════════════════════════\n\n" +
    "Nível de urgência: " + nivelUrgencia + "\n" +
    "Data de referência: " + dataHoje + "\n\n" +
    "ETD\n" +
    "  Estourado: " + contagem.etdEstourado + "\n" +
    "  Em alerta: " + contagem.etdAlerta + "\n\n" +
    "SLA\n" +
    "  Estourado: " + contagem.slaEstourado + "\n" +
    "  Em alerta: " + contagem.slaAlerta + "\n\n" +
    "═══════════════════════════════════════\n" +
    "Total de registros em risco: " + totalAlertas + "\n" +
    "═══════════════════════════════════════\n\n" +
    "Veja o detalhamento completo:\n" +
    "• Aba Alertas da planilha\n" +
    "• Painel visual: " + CONFIG.LINK_DASHBOARD + "\n\n" +
    "Este é um alerta automático gerado diariamente às 7h.";

  MailApp.sendEmail(CONFIG.EMAIL_DESTINO, assunto, corpo);
}

function criarGatilhoDiario() {
  ScriptApp.newTrigger("gerarAlertasETDeSLA")
    .timeBased()
    .everyDays(1)
    .atHour(7)
    .create();
}
