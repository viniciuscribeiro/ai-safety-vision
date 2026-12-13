# Sentinel · AI Safety Vision

![Banner](docs/portfolio-banner.svg)

**Bancada demonstrativa de visão computacional para EPIs**, com pipeline local, caixas, stream de eventos, avaliação por anotações e integração opcional com YOLO. Projeto independente desenvolvido com assistência de IA. **Não certificado para aplicações críticas de segurança.**

[English](README.en.md) · [Arquitetura](docs/architecture.md) · [Evidências](docs/validation.md) · [Licenciamento](NOTICE.md)

![Visualização offline do pipeline de fixtures — não é inferência de modelo](docs/site/demo.gif)

O GIF representa respostas reais registradas da API de fixtures; não é gravação de navegador, inferência YOLO ou backend hospedado. [Rastro reproduzido](docs/demo-trace.json).

## Duas modalidades, sem confusão

| Modalidade | Implementação | O que demonstra |
|---|---|---|
| Cena sintética | Ilustração original + caixas fixas, filtradas por confiança | Integração UI/API, persistência, alertas e stream. **Não é inferência.** |
| YOLO local | Adaptador `ultralytics.YOLO`, pesos PPE locais fornecidos pelo usuário | Imagens e vídeos, classes, caixas, scores e tempos reportados pelo modelo. **Ainda não validado com pesos PPE nesta entrega.** |

Sem pesos baixados automaticamente, dados privados ou pessoas identificáveis. Nenhuma métrica histórica do TCC é reutilizada. A experiência com YOLOv8m motivou o domínio do projeto, mas esta implementação não reproduz nem valida o TCC.

## Funcionalidades implementadas

- Dashboard React/TypeScript responsivo, temas claro/escuro, bounding boxes e confiança.
- Filtro de confiança, execução sintética, stream SSE de 20 eventos em 10 segundos e parada pelo usuário.
- Upload de imagem/vídeo para o adaptador real: JPG, PNG, MP4, AVI, WEBM; 20 MB; até 300 quadros; arquivos temporários removidos após processamento.
- Histórico SQLite (últimos 200 na UI), inspeção de eventos, alertas para classes explícitas `no_helmet` e `no_vest`, exportação JSON.
- Avaliação de predictions/truth por classe, correspondência única e IoU ≥ 0,5; precision, recall e F1. **Não calcula mAP.**
- API FastAPI/OpenAPI, chave opcional, validação, limites de corpo, Host allowlist, logs JSON e cabeçalhos de segurança.

## Execução reproduzível

Python 3.12 e Node 22.12+.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.lock.txt
cd frontend
npm ci
npm run build
cd ..
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8106
```

Windows: use `py -3.12 -m venv .venv` e `.venv\Scripts\python.exe`. Abra http://127.0.0.1:8106 e execute a cena sintética. OpenAPI em `/docs`. Desenvolvimento: `npm run dev` em frontend, porta 5106 com proxy para 8106.

`docker compose up --build` fornece o modo sintético e persistência em volume. Docker não estava instalado no ambiente de validação; a execução da imagem não é alegada como testada.

## Configurar inferência real

1. Crie um ambiente separado e instale PyTorch compatível com seu hardware seguindo [a documentação oficial](https://pytorch.org/get-started/locally/), e [Ultralytics](https://docs.ultralytics.com/quickstart/). Não há download/instalação automática destes componentes na demonstração básica.
2. Forneça **pesos locais confiáveis e devidamente licenciados** de um modelo treinado para EPIs. Arquivos `.pt` podem desserializar código: nunca carregue pesos desconhecidos. Nenhum arquivo de pesos é incluído no repositório.
3. As classes esperadas incluem `helmet`, `vest`, `no_helmet`, `no_vest` (em inglês, nomes exatos). Modelos COCO genéricos não constituem detectores de EPIs. Um modelo sem qualquer classe PPE compatível é rejeitado.
4. Exporte `YOLO_WEIGHTS=/caminho/absoluto/ppe.pt` e `YOLO_DEVICE=cpu` (ou `0` quando CUDA estiver comprovadamente funcional) antes de iniciar o servidor.
5. Envie apenas imagens e vídeos autorizados. Registre a licença dos pesos e do conjunto de teste; avalie com ground truth independente antes de interpretar precisão.

A máquina da missão possui RTX 5070 de 12 GB, mas PyTorch/CUDA e inferência nessa GPU **não foram validados**. O projeto não afirma aceleração efetiva ou FPS nessa GPU. Pesos, dependências de inferência e licenças precisam ser configurados pelo operador. Para vídeo, o player e o quadro selecionado são exibidos separadamente; não há sincronização automática de overlays com reprodução.

## Avaliação

No painel, forneça:

```json
{"predictions":[{"label":"helmet","confidence":0.9,"box":[10,10,50,50]}],"truth":[{"label":"helmet","box":[10,10,50,50]}]}
```

O exemplo testa apenas o algoritmo de matching e deve resultar em precision/recall 1. Não é evidência de qualidade de um modelo. Para comparação entre configurações, execute inferências com threshold/imgsz diferentes e exporte os eventos; o endpoint `POST /api/infer?threshold=0.5&imgsz=640` registra threshold, imgsz, run_id compartilhado entre quadros e tempos do backend; o último quadro inclui tempo total de parede. Ainda não há experimento de desempenho YOLO publicado.

```bash
python -m pytest -q
python benchmark.py
```

Veja [validation.md](docs/validation.md). O benchmark mede exclusivamente pipeline de fixtures, SQLite e TestClient, nunca FPS de modelo.

## Configuração e limites

`API_KEY` protege endpoints via `X-API-Key`; a chave digitada na UI fica apenas em memória. Sem chave, modo local aberto: bind padrão em loopback. `DATABASE_PATH` define o arquivo SQLite. `ALLOWED_HOSTS` lista hosts aceitos para proxy. `.env.example` é referência; exporte as variáveis explicitamente ou use Compose.

Não há multi-tenancy, identidade de trabalhadores, reconhecimento facial, câmera ao vivo, treinamento, rastreamento temporal ou certificação de conformidade. Ausência de uma caixa de EPI não gera automaticamente alerta: apenas classes explícitas de ausência. Retenção em disco não é automaticamente purgada; o operador controla seu volume. Sem backend público hospedado ou custos pagos.

Licença **AGPL-3.0-only**. Consulte [NOTICE.md](NOTICE.md) sobre integração opcional e obrigações de distribuição/rede.

