#!/usr/bin/env bash
# Roda na VPS, chamado por .github/workflows/deploy-dev.yml.
# Uso: deploy-dev.sh <pasta> [porta]
# Troca a versao em <pasta> pela que esta em <pasta>/.deploy/novo, reinicia o
# PM2 e confere /api/saude. Se a API nao responder, volta a versao anterior.
set -euo pipefail

PASTA="$1"
PORTA="${2:-}"
NOME_PADRAO="sce-api-dev"
ITENS=(dist node_modules package.json package-lock.json)

erro() { echo "ERRO: $*" >&2; exit 1; }

# SSH sem terminal nao carrega o nvm sozinho.
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -s "$NVM_DIR/nvm.sh" ]; then set +eu; . "$NVM_DIR/nvm.sh"; set -eu; fi

cd "$PASTA"
command -v node >/dev/null || erro "node nao encontrado para o usuario $(whoami)"
command -v pm2 >/dev/null || erro "pm2 nao encontrado para o usuario $(whoami)"
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>20||(a===20&&b>=19)?0:1)' \
  || erro "a API precisa do Node 20.19 ou mais novo; aqui e $(node -v)"

if [ -f package.json ]; then
  atual="$(node -p 'require("./package.json").name')"
  [ "$atual" = "sce-esquadrias-backend" ] || erro "$PASTA tem outro projeto: $atual"
fi
[ -f .env ] || echo "AVISO: nao ha .env em $PASTA; sem ele a API usa SQLite e os valores padrao."

# Acha o processo do PM2 pela pasta, qualquer que seja o nome dele.
pm2 jlist >/dev/null 2>&1 || true # a primeira chamada pode so subir o daemon
ID="$(pm2 jlist | PASTA="$(pwd -P)" node -e '
  const fs = require("fs");
  const real = (p) => { try { return fs.realpathSync(p); } catch { return p; } };
  const texto = fs.readFileSync(0, "utf8");
  const lista = JSON.parse(texto.slice(texto.search(/\[(\{|\])/)));
  const achados = lista.filter((p) => real(p.pm2_env.pm_cwd) === process.env.PASTA);
  if (achados.length > 1) {
    console.error("ERRO: mais de um processo do PM2 nesta pasta: " + achados.map((p) => p.name).join(", "));
    process.exit(1);
  }
  if (achados.length) {
    const { pm_exec_path, args } = achados[0].pm2_env;
    const comando = [pm_exec_path].concat(args || []).join(" ");
    if (!/dist\/main(\.js)?(\s|$)|start:prod/.test(comando)) {
      console.error("ERRO: o PM2 roda \"" + comando + "\"; precisa rodar dist/main.js");
      process.exit(1);
    }
    console.log(achados[0].pm_id);
  }
')"

echo "Instalando dependencias..."
(cd .deploy/novo && npm ci --omit=dev --no-audit --no-fund)

trocar() { # guarda a versao atual em $2 e coloca a de $1 no lugar
  rm -rf "$2"; mkdir -p "$2"
  for item in "${ITENS[@]}"; do
    if [ -e "$item" ]; then mv "$item" "$2/"; fi
    if [ -e "$1/$item" ]; then mv "$1/$item" .; fi
  done
}

reiniciar() {
  if [ -n "$ID" ]; then pm2 restart "$ID"; else pm2 start dist/main.js --name "$NOME_PADRAO" --cwd "$PWD"; fi
}

if [ -z "$PORTA" ] && [ -f .env ]; then
  PORTA="$(sed -nE 's/^[[:space:]]*PORT[[:space:]]*=[[:space:]]*"?([0-9]+).*/\1/p' .env | tail -1)"
fi
PORTA="${PORTA:-3000}"

saudavel() {
  for _ in $(seq 1 30); do
    sleep 2
    if curl -fsS -m 5 "http://127.0.0.1:$PORTA/api/saude" 2>/dev/null; then echo; return 0; fi
  done
  return 1
}

trocar .deploy/novo .deploy/anterior
if reiniciar && saudavel; then
  pm2 save
  echo "Deploy concluido."
  exit 0
fi

# Os logs da API nao sao impressos aqui: podem ter dados de usuarios e o log do
# Actions e visivel para quem ve o repositorio.
echo "A API nao respondeu na porta $PORTA. Veja na VPS: pm2 logs ${ID:-$NOME_PADRAO} --lines 100" >&2
if [ -e .deploy/anterior/dist ]; then
  echo "Voltando a versao anterior..." >&2
  trocar .deploy/anterior .deploy/falhou
  reiniciar || true
fi
erro "deploy cancelado"
