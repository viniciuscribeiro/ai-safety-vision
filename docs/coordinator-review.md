# Revisão coordenada — 12/12/2026

## Evidência executada

- `12` testes Python aprovados; saída em `coordinator-tests.txt`.
- Build TypeScript/Vite executado pela frente responsável; logs locais no diretório docs.
- Auditoria Python de dependências travadas: zero vulnerabilidades conhecidas encontradas no momento da consulta (`dependency-audit.json`).
- Bandit sobre backends: zero findings finais; gerador pseudoaleatório do mercado usado exclusivamente para dados sintéticos, com justificativa explícita.
- Varredura de padrões de segredos: nenhum valor correspondente encontrado na revisão coordenada. Isso não prova ausência absoluta de segredos.
- Licenças verificadas: código original AGPL-3.0-only, fontes sintéticas declaradas, nenhum peso/modelo privado incluído.

## Operação no navegador

Cena com seis caixas, alerta explícito no_helmet, stream de20 eventos que encerra, histórico e avaliação de uma anotação. Rótulos sobrepostos corrigidos e cena sem capacete coerente com caixa. Layout de375px sem overflow horizontal de documento.

Verificação interativa realizada via browser automation no Chromium local. Não confundir com execução automatizada do suite Playwright: os resultados deste último ficam no GitHub Actions após publicação.

## Correções verificadas

Alertas restritos a classes explícitas; conexões SQLite fechadas; threshold/imgsz/run_id registrados; títulos e caixas ajustados; histórico real não reutiliza imagem sintética.

## Limites da validação

Docker não disponível no ambiente; receita não executada. Nenhum serviço pago contratado. Modelos externos opcionais não foram carregados; mocks validam contratos, não precisão/inferência neural real. TestClient emite aviso de depreciação de httpx, sem falha de testes. Esta revisão é direcionada ao demonstrador local e não uma certificação de produção.

## Demonstração visual

`demo-trace.json` contém fatos extraídos de chamadas reais às APIs locais; `site/demo.gif` é a renderização offline desses fatos. Não representa captura do frontend nem backend hospedado. As interfaces também foram inspecionadas separadamente no navegador.
