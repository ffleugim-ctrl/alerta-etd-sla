# Alerta Automático de ETD/SLA — Google Apps Script + Looker Studio

Script em Google Apps Script (JavaScript) que monitora uma base operacional de pedidos/registros e sinaliza automaticamente quais estão com **ETD** (Estimated Time of Delivery) ou **SLA** estourado ou próximo do vencimento — sem precisar de conferência manual linha a linha. O alerta gerado é resumido por e-mail e complementado por um **dashboard visual no Looker Studio**.

## Contexto

Em operações de alto volume (ex: devolução ao vendedor / rezagos em logística), acompanhar prazos de milhares de registros manualmente é lento e sujeito a erro humano. Esse projeto automatiza essa checagem: roda diariamente, identifica riscos e reporta de forma visual e por e-mail.

## O que o script faz

1. Lê todos os registros de uma planilha (ID, Status, ETD, SLA)
2. Ignora o que já está resolvido (ex: status `concluído` ou `cancelado`)
3. Para cada registro, calcula se o prazo já estourou, está em **alerta** (perto do vencimento) ou **no prazo**
4. Gera uma aba separada (`Alertas`) só com os registros em risco, ordenados por urgência e com destaque visual (vermelho = estourado, amarelo = alerta)
5. Envia um resumo por e-mail com a contagem de casos em risco, nível de urgência (crítico / atenção) e o link do dashboard
6. Pode ser agendado para rodar sozinho todos os dias em um horário fixo, via gatilho (trigger)

## Dashboard (Looker Studio)

Painel visual complementar ao alerta por e-mail, com:
- Scorecards no topo: total em risco, ETD/SLA estourado, ETD/SLA em alerta, SLA pendente
- Dois gráficos de rosca (Status ETD e Status SLA), com as categorias Estourado / Alerta / No prazo / Resolvido
- Tabela detalhada, com filtro por status, para investigar caso a caso

O link do painel é enviado automaticamente no corpo do e-mail de resumo, para quem recebe o alerta poder abrir o detalhamento visual sem precisar acessar a planilha diretamente.

### Dados de exemplo com datas dinâmicas

Como esse é um projeto de portfólio (não uma planilha de produção real), os dados de exemplo usam formulas que se atualizam sozinhas, para o dashboard nunca ficar parado no tempo:

Coluna ETD: =HOJE()+ALEATORIOENTRE(-10;10)
Coluna SLA: =C2+ALEATORIOENTRE(2;5)

Atencao ao separador: no Google Sheets em portugues (pt-BR), o ponto e virgula (;) separa os argumentos de uma funcao, e a virgula (,) e o separador decimal. Usar virgula entre os argumentos faz o Sheets interpretar como um unico numero decimal, gerando erro de argumento incorreto.

Isso faz a base se recalcular sozinha toda vez que a planilha e aberta, sempre distribuindo os registros entre passado e futuro em relacao a data atual — sem precisar de atualizacao manual.

## Decisões técnicas

- **Processamento em lote, não célula a célula.** Toda leitura (`getValues`) e escrita (`setValues`) é feita de uma vez só, fora de loops. Isso é essencial em planilhas de grande volume — chamar a API do Google Sheets célula a célula dentro de um loop deixaria a execução lenta e poderia estourar o tempo limite de execução do Apps Script.
- **Configuração centralizada.** Nomes de aba, colunas, dias de alerta e status ignorados ficam em um único objeto `CONFIG` no topo do arquivo, facilitando adaptar o script para outras planilhas sem mexer na lógica.

## Evidências

Ver pasta `evidencias/` para prints do dashboard, do e-mail de alerta e da configuração da planilha.
