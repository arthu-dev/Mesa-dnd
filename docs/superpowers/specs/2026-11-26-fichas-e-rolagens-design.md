# Fichas de imagem, cor de dono e rolagens salvas — design curto

Data: 2026-11-26 · Status: aprovado no chat

## Intenção
O mestre quer usar imagens (retratos) como miniaturas além dos modelos 3D, e ver de quem é cada peça pela cor. E quer guardar rolagens que repete muito.

## O que muda
1. **Ficha de imagem:** miniatura pode ser PNG/JPG/WebP (limite de miniatura: 100 MB). Aparece como **ficha redonda deitada no tabuleiro** (decisão do mestre: opção "moeda", não medalhão virado para a câmera). Retrato recortado em círculo, preenchendo sem distorcer. Encaixe na grade, arrastar, girar, esconder, travar, dono, tamanho e apagar funcionam igual às miniaturas 3D.
2. **Cor de dono:** cada pessoa tem uma cor fixa, guardada no servidor: mestre dourado `#e0a84f`; jogadores recebem, na primeira vez que entram, a próxima cor livre da paleta (azul, verde, roxo, vermelho, ciano, rosa, laranja, lima). A cor aparece na **borda da ficha de imagem** e no **anel da base das miniaturas 3D**. Peça sem dono = cor do mestre. A barra de pessoas mostra a cor de cada um.
3. **Rolagens salvas:** no painel de dados, campo de nome + botão **Salvar** guardam `{nome, fórmula}` no navegador (localStorage, chave `mesa:rolagens`). Viram botões que rolam com um clique; cada um tem ✕ para apagar. Fórmula inválida não é salva (mostra o erro). Se o navegador não deixar guardar, o resto continua funcionando.

## Abordagens consideradas
| Opção | Decisão |
| --- | --- |
| Retrato em medalhão sempre virado para a câmera | Descartada pelo mestre |
| **Retrato em ficha deitada (moeda)** | **Escolhida** |
| Rolagens salvas no servidor, por nome | Descartada pelo mestre |
| **Rolagens salvas no navegador** | **Escolhida** |

## Fora do escopo
Mudanças na grade (o mestre confirmou que está boa), compartilhar rolagens salvas entre computadores.

## Decisões minhas
- Cada pessoa com cor própria (não só "mestre vs. jogadores"), guardada no servidor para não mudar entre sessões.
- O analisador de dados passa para `shared/` para o navegador validar a fórmula antes de salvar.
