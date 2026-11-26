# Mesa virtual de D&D — documento de design

Data: 2026-11-26 · Dono: o mestre (usuário) · Status: aguardando aprovação

## 1. Intenção
Uma mesa virtual 3D no navegador para o mestre jogar D&D 5e com 2 a 5 amigos, cada um em casa. Ela substitui o Tabletop Simulator, que é "muito bugado" e não integra bem mapas e PDFs. A ideia é manter o que o mestre gosta nele (mesa 3D, miniaturas 3D, música que todos ouvem sem anúncio pela conta do mestre), mas com foco em D&D e com o mestre no comando.

**O que importa mais:** ser **confiável e prática**. Poucos recursos funcionando bem valem mais que muitos meio quebrados.

## 2. Metas
- Mesa 3D com câmera livre (girar, aproximar) e um botão de vista de cima.
- Mapas: arrastar uma imagem para a mesa; grade quadrada ajustável por cima.
- Miniaturas 3D (.glb, .gltf e .stl) que encaixam na grade e mostram a distância ao serem arrastadas.
- Dados visíveis para todos, com histórico e rolagem secreta do mestre.
- Música: o mestre transmite o som de uma aba do navegador dele, e todos ouvem ao mesmo tempo.
- PDFs (fichas, livros, cartas) enviados por qualquer um e lidos dentro da mesa, com controle de quem vê.
- O mestre controla: esconder e revelar, travar, mover qualquer coisa, apontar a câmera de todos.
- Tudo fica salvo entre sessões.

## 3. Fora do escopo (v1)
- Chat de voz: o grupo continua no Discord.
- Ficha de personagem editável dentro da mesa.
- Contas e login. A entrada é por link.
- Celular e tablet. A v1 é para navegador de computador; não precisa quebrar no celular, mas não precisa ser bom lá.
- Física de objetos, como dados 3D rolando na mesa. Os dados são rolados pelo servidor e mostrados no painel.

## 4. Anti-metas (seria um fracasso mesmo funcionando)
- Ficar travando, dessincronizar ou perder coisas no meio da sessão, como no Tabletop Simulator.
- O mestre precisar configurar algo complicado só para usar um mapa ou um PDF.
- Jogadores verem o que o mestre escondeu (monstros ocultos, documentos privados, rolagens secretas).
- Anúncio ou música fora de sincronia entre jogadores.

## 5. Restrições
- Roda no servidor Ubuntu da casa do mestre (o mesmo que roda Minecraft). Node.js LTS.
- Acesso de fora pelo Cloudflare Tunnel (gratuito), sem abrir portas no roteador. **Todo o tráfego passa por uma única conexão HTTPS/WebSocket**, porque o túnel não carrega conexões diretas entre navegadores (WebRTC ponto a ponto pode falhar atrás de NAT/CGNAT).
- O mestre usa Chrome ou Edge (para compartilhar o áudio de uma aba). Jogadores: Chrome, Edge ou Firefox atuais.
- Interface em português.
- Tamanho máximo dos arquivos: mapas 50 MB, miniaturas 100 MB, PDFs 200 MB.
- Até 6 pessoas por mesa (mestre + 5).

## 6. Abordagens consideradas
**Onde roda**
| Opção | Prós e contras | Decisão |
| --- | --- | --- |
| Servidor em casa + Cloudflare Tunnel | Grátis, sem limite de arquivos, dados com o mestre; servidor precisa estar ligado | **Escolhida pelo mestre** |
| Hospedagem na internet | Sempre online; plano grátis dorme e tem pouco espaço | Descartada |
| PC do mestre só na sessão | Simples; PC sobrecarregado, mesa some quando desliga | Descartada (serve para testar) |

**Visual da mesa**
| Opção | Decisão |
| --- | --- |
| Mesa 3D de verdade, câmera livre | **Escolhida pelo mestre** |
| Mapa de cima com figuras 3D | Descartada; perde a graça dos modelos |

**Música**
| Opção | Decisão |
| --- | --- |
| Arquivos mp3 enviados para a mesa | Descartada |
| Link do YouTube aberto por cada jogador | Descartada: quem não tem Premium vê anúncio e dessincroniza |
| **O mestre transmite o áudio da aba dele** | **Escolhida**: igual ao "tablet" do Tabletop Simulator; toca qualquer coisa, na conta dele, sem anúncio |

## 7. Como funciona (decidido)
### Entrada e papéis
- Um servidor = uma mesa (a campanha). Na primeira vez que o servidor liga, ele cria a mesa e mostra os dois links no terminal e num arquivo de texto; o mestre pode gerar uma chave nova se o link vazar.
- O mestre recebe dois links: o **link do mestre** (com uma chave secreta longa) e o **link dos jogadores**.
- Cada pessoa entra digitando um nome. O nome fica lembrado no navegador.
- **Mestre:** faz tudo. **Jogador:** move só as próprias miniaturas, rola dados, envia PDFs e miniaturas, vê só o que é visível para ele.
- O servidor é quem decide: toda ação é checada no servidor, não só escondida na tela. Coisa escondida **não é enviada** para os jogadores.

### Mesa 3D e mapas
- Uma cena 3D (Three.js). O mapa ativo é um plano com a imagem; a câmera gira em volta e aproxima. Um botão alterna para vista de cima.
- O mestre arrasta uma imagem (png, jpg, webp) para a mesa → ela entra na biblioteca de mapas e pode virar o mapa ativo. Trocar o mapa ativo troca para todos.
- **Grade:** quadrada, por cima da imagem. O mestre ajusta tamanho do quadrado, posição (deslocamento), cor e transparência, e pode desligar. A grade fica salva junto com cada mapa. Cada quadrado vale **1,5 m** (regra padrão do Livro do Jogador; diagonal também conta 1,5 m).

### Miniaturas
- Formatos: **.glb** e **.gltf** (arquivo único com tudo embutido) e **.stl** (sem cor: o mestre escolhe uma cor sólida).
- Ao entrar, a miniatura é ajustada automaticamente para caber num quadrado. O mestre escolhe o tamanho de D&D: Pequeno/Médio (1×1), Grande (2×2), Enorme (3×3), Imenso (4×4).
- Ao arrastar: encaixa no centro do quadrado e mostra a distância em metros a partir de onde saiu.
- O mestre define o dono de cada miniatura (qual jogador pode mover).
- O dono pode girar a própria miniatura. O mestre pode esconder/revelar, travar, apagar e girar qualquer uma.

### Controles do mestre
- Esconder e revelar miniaturas.
- Travar mapa, grade e miniaturas.
- Mover qualquer miniatura e tirar/dar controle a um jogador.
- "Olhem aqui": clicar num ponto leva a câmera de todos até ele.

### Dados
- Botões d4, d6, d8, d10, d12, d20, d100 e um campo de texto com notação: `2d6+3`, `1d20-1`, `4d6`, e vantagem/desvantagem com botões que rolam 2d20 e pegam o maior/menor.
- **O servidor rola** (ninguém trapaceia pelo navegador). Limite de 100 dados por rolagem; texto inválido mostra um aviso em vez de rolar.
- Histórico visível para todos: quem rolou, o quê, cada dado e o total.
- Rolagem secreta do mestre: aparece só para o mestre.

### Música
- O mestre clica em "Transmitir som", escolhe a aba (ex.: YouTube logado na conta dele) e marca "compartilhar áudio".
- O navegador do mestre grava o áudio em pedaços curtos e manda pela mesma conexão para o servidor, que repassa para todos. Cada jogador tem controle de volume próprio e um botão "parar de ouvir".
- Quem entra no meio já começa a ouvir. Atraso aceitável: até cerca de 2 segundos, igual para todos.

### PDFs
- Qualquer um arrasta um PDF para a mesa. Quem envia escolhe: **todos** ou **uma pessoa**. O mestre vê todos.
- Abre numa janela dentro da mesa (PDF.js), que dá para mover e redimensionar, com páginas e zoom.

### Salvamento
- O estado da mesa (mapas, grade, miniaturas e posições, permissões, documentos, histórico de dados) é salvo no servidor a cada mudança. Os arquivos ficam numa pasta no servidor.
- Se o servidor reiniciar, a mesa volta como estava. Se um jogador cair, ele volta e vê tudo atualizado.

## 8. Fase 2 (depois que a v1 estiver estável, nesta ordem)
1. Névoa de guerra (o mestre revela áreas do mapa).
2. Ordem de iniciativa.
3. Vida e condições nas miniaturas (vida dos monstros escondida).
4. Áreas de magia (cone, esfera, linha).

## 9. Fica a critério de quem constrói
- Estilo visual, cores e disposição exata dos painéis (seguir o esboço: mesa grande à esquerda; dados e música à direita; jogadores e botões embaixo).
- Bibliotecas além das já decididas (Three.js, Node.js, Socket.IO, PDF.js).
- Formato do áudio em pedaços (ex.: WebM/Opus pelo MediaRecorder), desde que funcione no Chrome, Edge e Firefox.
- Como guardar o estado (arquivo JSON ou SQLite).
- Testes: o servidor (dados, permissões, grade e distância, salvamento) tem testes automáticos; a parte 3D e o áudio têm um roteiro de teste manual.
- Instruções de instalação no servidor Ubuntu e do Cloudflare Tunnel, passo a passo, em português, para alguém que não é programador.

## Decisões que eu tomei (para o mestre conferir)
- Entrada só por link e nome, sem conta.
- Cada quadrado = 1,5 m, diagonal conta 1,5 m.
- Limites de arquivo: 50 MB mapa, 100 MB miniatura, 200 MB PDF.
- Até 6 pessoas por mesa.
- Jogadores também podem enviar as próprias miniaturas; o mestre decide onde ficam.
- Só navegador de computador na v1.
- A música vai pelo servidor (não direto entre navegadores) para funcionar pelo túnel.
- Fase 2 na ordem acima.
- Um servidor guarda uma mesa só; os links aparecem no terminal quando ele liga.
- A grade é salva por mapa; o dono gira a própria miniatura.
- Máximo de 100 dados por rolagem.
