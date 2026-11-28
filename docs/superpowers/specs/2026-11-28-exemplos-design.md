# Peças de exemplo — design curto
Data: 2026-11-28 · Status: aprovado no chat (opção 2)

**Intenção:** testar e mostrar a mesa em segundos, sem procurar arquivos.
**Abordagens:** pasta `exemplos/` só com arquivos (descartada) · **botão "Carregar exemplos" no painel do mestre + a pasta** (escolhida).

**O que muda**
- `exemplos/` no projeto, com figuras originais simples geradas por script (`scripts/gerar-exemplos.mjs`): guerreiro, mago, goblin, esqueleto (.glb), ogro (.glb, Grande), barril (.stl), fichas de imagem (elfa, anão, lobo) e um mapa de teste 1200×840 px já quadriculado (20×14 quadrados).
- Botão **Carregar exemplos** (só mestre): cria o mapa "Mapa de teste", ativa, grade alinhada ao desenho, e coloca as peças posicionadas. Goblin começa **escondido** (para testar revelar). Peças sem dono; o mestre distribui. Não apaga nada que já exista.
- Ação no servidor `exemplos.carregar` (só mestre), que copia os arquivos para `dados/arquivos`.

**Decisões minhas:** peças sem dono; goblin escondido; carregar de novo cria outro mapa de teste.
