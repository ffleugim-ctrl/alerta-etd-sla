# Alerta Automático de ETD/SLA — Google Apps Script

Script em Google Apps Script (JavaScript) que monitora uma base operacional de pedidos/registros e sinaliza automaticamente quais estão com **ETD** (Estimated Time of Delivery) ou **SLA** estourado ou próximo do vencimento — sem precisar de conferência manual linha a linha.

## Contexto

Em operações de alto volume (ex: devolução ao vendedor / rezagos em logística), acompanhar prazos de milhares de registros manualmente é lento e sujeito a erro humano. Esse script automatiza essa checagem: roda diariamente, identifica riscos e reporta de forma visual e por e-mail.

## O que o script faz

1. Lê todos os registros de uma planilha (ID, Status, ETD, SLA)
2. Ignora o que já está resolvido (ex: status `Concluído` ou `Cancelado`)
3. Para cada registro, calcula se o prazo já **estourou**, está em **alerta** (perto do vencimento) ou **no prazo**
4. Gera uma aba separada (`Alertas`) só com os registros em risco, ordenados por urgência e com destaque visual (vermelho = estourado, amarelo = alerta)
5. Envia um resumo por e-mail com a contagem de casos em risco
6. Pode ser agendado para rodar sozinho todos os dias em um horário fixo, via gatilho (trigger)

## Decisões técnicas

- **Processamento em lote, não célula a célula.** Toda leitura (`getValues`) e escrita (`setValues`) é feita de uma vez só, fora de loops. Isso é essencial em planilhas de grande volume — chamar a API do Google Sheets célula a célula dentro de um loop deixaria a execução lenta e poderia estourar o tempo limite de execução do Apps Script.
- **Configuração centralizada.** Nomes de aba, colunas, dias de alerta e status ignorados ficam em um único objeto `CONFIG` no topo do arquivo, facilitando adaptar o script para outras planilhas sem mexer na lógica.
- **Separação em funções pequenas.** Cada função tem uma responsabilidade só (avaliar prazo, formatar data, colorir, enviar e-mail), facilitando teste e manutenção.

## Como usar

1. Abra a planilha com os dados (colunas: `ID`, `Status`, `ETD`, `SLA`)
2. Vá em `Extensões > Apps Script`
3. Cole o conteúdo de [`alerta_etd_sla.gs`](./alerta_etd_sla.gs)
4. Ajuste o bloco `CONFIG` no topo do arquivo (nome da aba de dados, colunas, dias de antecedência do alerta, e-mail de destino)
5. Execute a função `gerarAlertasETDeSLA` para rodar manualmente
6. (Opcional) Execute `criarGatilhoDiario` uma única vez para deixar o script rodando sozinho todos os dias

## Evidências de execução

**Aba de alertas gerada automaticamente na planilha**, com registros ordenados por urgência e destacados por cor:

![Aba de Alertas](./evidencias/aba_alertas_planilha.png)

**Execução do script no editor do Apps Script**, sem erros:

![Execução no Apps Script](./evidencias/execucao_apps_script.png)

**Resumo por e-mail** recebido automaticamente após a execução:

![Notificação por e-mail](./evidencias/notificacao_email.png)

## Possíveis evoluções

- Conectar via `SpreadsheetApp.openByUrl()` para centralizar o monitoramento de múltiplas bases em uma única planilha de controle
- Adicionar envio para Slack/Google Chat além de e-mail
- Registrar histórico diário de contagens para análise de tendência (ex: SLA piorando ao longo da semana)
