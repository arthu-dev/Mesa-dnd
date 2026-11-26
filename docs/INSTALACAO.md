# Instalação no servidor Ubuntu

Passo a passo para colocar a mesa no seu servidor e deixar os amigos entrarem pela internet. Cada bloco de comando é para copiar e colar no terminal do servidor.

## 1. Instalar o Node.js 20 ou mais novo
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # deve mostrar v22.x (ou v20+)
```

## 2. Baixar a mesa do GitHub
O repositório é privado, então o git vai pedir login. O jeito mais simples é instalar o GitHub CLI e entrar uma vez:
```bash
sudo apt install -y gh git
gh auth login            # escolha GitHub.com → HTTPS → entrar pelo navegador
sudo mkdir -p /opt/mesa-dnd && sudo chown $USER /opt/mesa-dnd
git clone https://github.com/arthu-dev/mesa-dnd /opt/mesa-dnd
cd /opt/mesa-dnd
npm ci --omit=dev
```

## 3. Testar ligando na mão
```bash
cd /opt/mesa-dnd
npm start
```
Vão aparecer os dois links. Na rede da sua casa, troque `localhost` pelo IP do servidor (ex.: `http://192.168.0.50:3000/?k=...`) e abra no navegador. `Ctrl+C` desliga.

## 4. Ligar sozinha junto com o servidor
```bash
sudo cp deploy/mesa-dnd.service /etc/systemd/system/
sudo nano /etc/systemd/system/mesa-dnd.service   # troque SEU_USUARIO pelo seu usuário
sudo systemctl daemon-reload
sudo systemctl enable --now mesa-dnd
systemctl status mesa-dnd        # deve dizer "active (running)"
cat /opt/mesa-dnd/dados/LINKS.txt
```

## 5. Deixar os amigos entrarem de fora (Cloudflare Tunnel)
Não precisa abrir porta no roteador.
```bash
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb -o cloudflared.deb
sudo dpkg -i cloudflared.deb
```

**Jeito rápido (bom para começar):**
```bash
cloudflared tunnel --url http://localhost:3000
```
Ele mostra um endereço `https://alguma-coisa.trycloudflare.com`. Abra a mesa por esse endereço, com a chave do mestre no fim (`https://alguma-coisa.trycloudflare.com/?k=CHAVE_DO_MESTRE`). O painel do mestre já mostra o link certo dos jogadores para copiar. Esse endereço **muda toda vez** que você liga o túnel.

**Jeito fixo (endereço que não muda):** precisa de uma conta grátis na Cloudflare e de um domínio seu cadastrado nela. Siga "Create a tunnel" no painel Zero Trust da Cloudflare, aponte para `http://localhost:3000` e coloque o endereço em `MESA_URL` no arquivo do serviço (passo 4) para o `LINKS.txt` sair certo.

## Atualizar para uma versão nova
```bash
cd /opt/mesa-dnd
git pull
npm ci --omit=dev
sudo systemctl restart mesa-dnd
```
A mesa e os arquivos enviados (pasta `dados`) não são apagados ao atualizar.

## Avisos
- **Arquivos grandes pelo túnel:** a Cloudflare grátis não deixa enviar arquivos maiores que **100 MB** pela internet. Para PDFs ou miniaturas maiores, envie estando na rede de casa (pelo IP do servidor).
- **Música:** o mestre transmite pelo Chrome ou Edge. Jogadores ouvem no Chrome, Edge ou Firefox atualizados.
- **Backup:** tudo da mesa fica em `/opt/mesa-dnd/dados`. Copie essa pasta para guardar a campanha.
- **Começar do zero:** pare o serviço e apague `dados/mesa.json` (os arquivos enviados ficam em `dados/arquivos`).
