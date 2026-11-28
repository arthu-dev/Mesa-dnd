# Mesa de D&D

Mesa virtual 3D no navegador para jogar D&D 5e com os amigos: mapas com grade, miniaturas 3D (.glb, .gltf, .stl), dados, PDFs e a música do mestre transmitida para todos.

- **Instalar no servidor:** veja [docs/INSTALACAO.md](docs/INSTALACAO.md).
- **Testar depois de mexer:** `npm test` (servidor) e `npm run test:e2e` (navegador, precisa do Chrome), e o roteiro em [docs/TESTE-MANUAL.md](docs/TESTE-MANUAL.md).

## Como usar
- Ao ligar, o servidor mostra dois links (também ficam em `dados/LINKS.txt`): o do **mestre** (não compartilhe) e o dos **jogadores**.
- **Mapa:** o mestre arrasta uma imagem para a mesa (ou "Enviar mapa"). Ajuste a grade no painel do mestre até os quadrados baterem com os do desenho.
- **Miniaturas:** qualquer um arrasta um .glb/.gltf/.stl para a mesa, no quadrado onde quer. Clique numa miniatura para girar (Q/E) e, se for o mestre, esconder, travar, escolher o dono e o tamanho.
- **Fichas de imagem:** uma imagem (PNG/JPG/WebP) também vira miniatura: uma ficha redonda deitada no tabuleiro. Jogadores arrastam a imagem para a mesa; o mestre usa "Adicionar miniatura" (imagem solta pelo mestre na mesa vira mapa).
- **Cor de dono:** cada pessoa tem uma cor fixa (mestre: dourado). Ela aparece na borda das fichas, na base das miniaturas 3D e na barra de pessoas.
- **Dados:** botões ou texto como `2d6+3`. O mestre pode rolar em segredo. **Salvar** guarda a fórmula com um nome (ex.: "Ataque") como botão — fica só neste navegador.
- **Música:** o mestre clica em "Transmitir som", escolhe a aba do YouTube e marca **Compartilhar áudio da aba**. Chrome ou Edge.
- **PDFs:** "Enviar PDF" escolhendo para quem (todos ou uma pessoa), ou arraste o PDF para a mesa (vai para todos).
- **Testar rápido:** "Carregar exemplos" no painel do mestre cria um mapa de teste com peças prontas (as mesmas da pasta `exemplos/`, que também dá para arrastar para a mesa).
- **Olhem aqui:** botão no painel do mestre, depois clique na mesa.
- **Link vazou?** "Nova chave" no painel do mestre gera outro link dos jogadores.
