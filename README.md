# 1Password JSON

Desktop app to browse and edit 1Password items as flat JSON.

Uses local `op` CLI + 1Password desktop approval flow. No backend service.

## Features

- Discover available 1Password accounts
- Connect/disconnect accounts
- Browse vaults and items
- View item fields (including concealed/OTP fields)
- Copy item data as JSON or `.env` format
- Edit existing fields and delete fields
- Review a before/after diff before saving

## Requirements

- Node.js 20+
- Rust (stable toolchain) + Cargo
- 1Password desktop app installed, signed in, unlocked
- 1Password CLI installed (`op`)
- 1Password setting enabled: `Developer -> Integrate with 1Password CLI`

## Run Locally

```bash
npm install
npm run tauri dev
```

Tauri dev server runs on `http://localhost:1420`.

## Build

```bash
npm run tauri build
```

## Security / Privacy

- All operations run locally on your machine
- App shells out to `op` commands for reads/edits
- Authentication/approval is handled by the 1Password desktop app
- No analytics, telemetry, or remote API used by this project

## Known Limits

- You can edit/delete existing item fields only
- Adding new item fields is intentionally blocked

## Troubleshooting

- `op not found`: install 1Password CLI and confirm it is in `PATH`
- `No accounts discovered`: open/unlock 1Password and enable CLI integration
- Auth timeout: retry connect and approve prompt in 1Password desktop app
