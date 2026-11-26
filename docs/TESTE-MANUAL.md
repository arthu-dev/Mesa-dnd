# Roteiro de teste manual

Use dois navegadores (ou uma janela anônima) para mestre e jogador. Marque cada item.

## Entrada
- [ ] Link do mestre e dos jogadores abrem a tela de nome; os dois se veem na barra de baixo.
- [ ] Link errado mostra "link inválido". Desligar o Wi-Fi do jogador por 10 segundos e religar: ele volta sozinho.

## Mapa e grade
- [ ] Arrastar uma imagem de mapa para a mesa: aparece para os dois.
- [ ] Ajustar Quadrado/X/Y até a grade bater com um mapa quadriculado; trocar cor e transparência; desligar.
- [ ] Travar o mapa (cadeado): campos da grade ficam desativados.
- [ ] Vista de cima liga e desliga; girar e aproximar com o mouse.

## Miniaturas
- [ ] Arrastar um .glb, um .gltf e um .stl de verdade (ex.: miniatura baixada) para a mesa: aparecem de pé, do tamanho de um quadrado.
- [ ] Jogador arrasta a própria miniatura e vê a distância ("4,5 m" para 3 quadrados).
- [ ] Jogador não consegue arrastar a do mestre.
- [ ] Mestre esconde um monstro: some para o jogador, fica transparente para o mestre. Revelar: aparece.
- [ ] Mestre muda tamanho para Grande: ocupa 2×2. Muda o dono para o jogador: ele passa a mover.

## Dados
- [ ] d20, "2d6+3", vantagem e desvantagem aparecem no histórico dos dois.
- [ ] Rolagem secreta do mestre não aparece para o jogador.

## Música (precisa de pessoas reais)
- [ ] Mestre (Chrome/Edge): "Transmitir som" → aba do YouTube → marcar "Compartilhar áudio da aba". O jogador ouve.
- [ ] Jogador no Firefox também ouve.
- [ ] Jogador recarrega a página: volta a ouvir em poucos segundos.
- [ ] Volume e "Parar de ouvir" mexem só no jogador. "Parar" do mestre encerra para todos.
- [ ] Pelo túnel da Cloudflare (de fora de casa), a música continua sincronizada.

## PDFs
- [ ] PDF para todos: aparece e abre na janela, com páginas e zoom; a janela arrasta e muda de tamanho.
- [ ] PDF só para um jogador: o outro não vê; o mestre vê.
- [ ] Livro de 300 páginas abre rápido.

## Mestre
- [ ] "Olhem aqui": a câmera do jogador vai até o ponto.
- [ ] "Nova chave": o jogador é desconectado; o link novo funciona e o velho não.

## Pontos de atenção
- [ ] Desligar o servidor (`sudo systemctl restart mesa-dnd`) no meio: ao voltar, a mesa está igual.
- [ ] Enviar um arquivo errado (ex.: .exe renomeado para .png): aparece erro, nada quebra.
