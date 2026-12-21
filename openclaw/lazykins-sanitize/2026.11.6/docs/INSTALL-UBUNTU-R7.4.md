# Install LazyKins R7.4 on Ubuntu

Requires OpenClaw **2026.11.6** already set up with a working model and a native managed Gateway, plus Python 3.11 or newer. Keep the Gateway running before setup. Run the block as your normal OpenClaw service user.

If needed, install the download tools first.

```bash
sudo apt install curl unzip python3
```

```bash
(
  set -euo pipefail
  cd "$(mktemp -d "$HOME/LazyKins-r7.4.XXXXXX")"
  release='https://github.com/svetlyoh/web-wallet/releases/download/lazykins-commanddeck-helm-2026.11.6-r7.4'
  zip='LazyKins-CommandDeck-Helm-2026.11.6-r7.4.zip'
  curl -fL --retry 3 "$release/$zip" -o "$zip"
  curl -fL --retry 3 "$release/$zip.sha256" -o "$zip.sha256"
  sha256sum -c "$zip.sha256"
  unzip -q "$zip" -d bundle
  bash bundle/install.sh
)
```

Refresh your OpenClaw dashboard and open **Quiet Desk** or **Command Deck**.

Launching this installer authorizes the standard crew and UI setup. It may briefly stop the Gateway and enable OpenClaw's Templates Labs setting to install Helm, Jace, and Cruz. It restores a previously running Gateway. If the Gateway was already stopped, start it when ready.

For optional Helm delegation, use **Crew setup & permissions** in the dashboard. To review each step interactively, run `bash bundle/install.sh --guided` instead. An unexpected existing-agent or routing change stops unattended setup and leaves private receipts for inspection.
