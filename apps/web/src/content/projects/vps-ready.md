---
title: "vps-ready"
seoTitle: "vps-ready: a Rust CLI for VPS hardening"
seoDescription: "A Rust CLI for VPS hardening on Debian and Ubuntu. Audit a fresh server, review the plan, apply it, and roll back automatically if you can't log in again."
tagline: "Harden a fresh Debian or Ubuntu server, with a way back if a change locks you out."
description: "A Rust CLI that makes a fresh VPS ready and secure: audit, plan, apply and roll back, without locking yourself out."
# From the README and the v0.8.0 release (2026-11-21). Update on each release.
facts:
  - { label: "Version", value: "v0.8.0" }
  - { label: "Runs on", value: "Debian 12, 13 · Ubuntu 22.04, 24.04, 26.04" }
  - { label: "License", value: "MIT or Apache-2.0" }
# First commit and first alpha release, 2026-10-11
publishedAt: "2026-10-11"
updatedAt: "2026-12-29"
tags: [Rust, CLI, SSH, Security]
category: "Developer Tools"
order: 2
githubLink: "https://github.com/bhimrazy/vps-ready"
liveLink: "https://vps-ready.bhimraj.com.np"
liveLabel: "Visit the site"
# README banner, assets/banner{,-light}.svg at 891a14d
banner:
  src: "/projects/vps-ready/banner-dark.svg"
  lightSrc: "/projects/vps-ready/banner-light.svg"
  width: 1200
  height: 300
  alt: "vps-ready: secure a fresh server without locking yourself out."
---

## Overview

A new VPS comes with a root login and little else. Before you put anything on it, you want a sudo user with a key, stricter SSH settings, a firewall and automatic security updates. Getting one of those wrong can lock you out of your own server.

vps-ready does that setup as a single command-line tool. It checks the server, shows every change before it makes it, and puts things back if you can't log in afterwards. It is meant for one server at a time, not a fleet.

## Quick start

Run this on the server. It downloads the install script so you can read it before you run it.

```bash
curl -fsSLO https://github.com/bhimrazy/vps-ready/releases/download/v0.8.0/install.sh
less install.sh
sudo sh install.sh
```

The script checks the download's SHA-256. It also checks the release signature if `cosign` or a logged-in `gh` is installed.

Then start the guided setup. It asks a few questions, shows the plan and applies it after you agree:

```bash
sudo vps-ready
```

## Step by step

The same flow without the questions. The first two commands change nothing.

```bash
sudo vps-ready audit                     # what fails, and why it matters
sudo vps-ready plan --profile minimal    # every change, as a diff
sudo vps-ready apply --profile minimal   # makes the changes, then waits for you
```

When the changes are live, `apply` prints a command to run from a new terminal on your computer:

```text
Changes are live. To keep them, open a NEW terminal on your computer and run
this to show you can still log in:

    ssh -t -o ControlPath=none -p 22 admin@203.0.113.10 sudo vps-ready confirm

If no new session confirms by 14:07:30 UTC (5:00 left), every change is rolled back.
More time: sudo vps-ready confirm --extend
```

If that login works, the changes stay. If it doesn't, wait five minutes and the old setup comes back. You can also undo a confirmed change later with `sudo vps-ready rollback --last`. Packages it installed stay installed.

Without a profile, `apply` only changes kernel settings and automatic updates. Those can't lock you out, so it does not wait for a confirm.

## How the way back works

- **The timer starts first.** It is armed before the first change and handed to systemd, so it still runs if the terminal or the connection drops, or if the server reboots.
- **Only a new SSH login counts.** Sessions that are already open survive an SSH reload, so they prove nothing. `tmux`, `screen` and shared `ControlMaster` connections are refused too.
- **It checks real state.** The audit reads `sshd -T`, `nft`, `ss` and `/proc/sys` instead of guessing from config files.
- **It adds files, it doesn't edit yours.** SSH settings go in one drop-in file. Your `sshd_config` stays as it was.

## What it covers

The audit has 34 checks across SSH, the firewall, kernel and network settings, updates and AppArmor. Three built-in profiles pick which fixes to apply:

| Profile   | What it sets up                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------- |
| `minimal` | Admin user, SSH hardening, a firewall that allows only SSH, kernel settings, automatic updates           |
| `web`     | All of `minimal`, plus ports 80 and 443, fail2ban and Docker                                             |
| `private` | The `web` hardening without Docker and with no public port. You add Tailscale or WireGuard to reach SSH |

Extra modules set up Caddy as a reverse proxy, a Cloudflare Tunnel and a deploy user for CI. The [docs](https://vps-ready.bhimraj.com.np/docs/) explain each one.

## Limits

- It is before 1.0, so expect breaking changes.
- Only Debian and Ubuntu with systemd are supported.
- The tests run in x86_64 virtual machines. The arm64 build is released but not covered by those tests.
- WireGuard is tested in CI. As of v0.8.0, a real Tailscale login and a real Cloudflare Tunnel were not tested end to end.
- It leaves the firewall alone if `ufw` or `firewalld` is already active.
- On a server that already runs services, read the plan first. The firewall blocks any port the profile does not allow. There is a [guide for running servers](https://vps-ready.bhimraj.com.np/docs/guides/existing-server/).
