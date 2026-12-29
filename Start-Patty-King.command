#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url="http://127.0.0.1:3177/"
if curl -fs --max-time 4 "$url" | grep -q "Patty King"; then
  open "$url"
  exit 0
fi

if ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)' 2>/dev/null; then
  if [[ -f "$HOME/.nvm/nvm.sh" ]]; then
    source "$HOME/.nvm/nvm.sh" --no-use
    nvm use --silent node
  fi
fi
if ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)' 2>/dev/null; then
  echo "Install Node.js 22 or later and open this file again."
  exit 1
fi
if [[ ! -x node_modules/.bin/tsx ]]; then npm ci; fi
if [[ ! -f out/index.html || ! -f out/admin.html ]]; then npm run build; fi
echo "Patty King will open at $url"
echo "Staff sign-in is at ${url}admin. Your password file is $PWD/.patty-king/staff-password.txt."
echo "Keep this window open while using the site. Press Control-C to stop the server."
exec npm start -- --port 3177 --open
