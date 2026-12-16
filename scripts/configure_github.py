#!/usr/bin/env python3
"""
POE2 Nexus Trade - One-Step GitHub Auto-Update & Windows Policy Configurator
Updates manifest.json, updates.xml, and generates ready-to-use
Windows Registry (.reg) files for Chrome & Edge automatic CRX updates from GitHub!

Usage:
  python3 scripts/configure_github.py --repo yourname/poe2-nexus-trade --appid <32-char-id>
"""
import argparse
import json
import os
import re


def write_reg_utf16(path: str, content: str):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(b'\xff\xfe' + content.replace('\n', '\r\n').encode('utf-16-le'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True, help='GitHub repository in owner/repo format')
    ap.add_argument('--appid', required=True, help='32-character Chrome Extension ID from pack_crx3.py')
    ap.add_argument('--branch', default='main', help='Default branch (default: main)')
    args = ap.parse_args()

    repo = args.repo.strip().strip('/')
    appid = args.appid.strip().lower()
    if not re.fullmatch(r'[a-p]{32}', appid):
        raise SystemExit(f'Invalid Chrome Extension ID "{appid}" (must be 32 lowercase chars a-p).')

    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    update_xml_url = f'https://raw.githubusercontent.com/{repo}/{args.branch}/updates.xml'

    # 1. Update manifest.json
    m_path = os.path.join(root, 'manifest.json')
    with open(m_path, 'r', encoding='utf-8') as f:
        manifest = json.load(f)
    manifest['update_url'] = update_xml_url
    ver = manifest.get('version', '1.1.0')
    with open(m_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f'[OK] Updated manifest.json -> update_url = {update_xml_url}')

    # 2. Update updates.xml
    xml_path = os.path.join(root, 'updates.xml')
    crx_url = f'https://github.com/{repo}/releases/download/v{ver}/poe2-nexus-trade.crx'
    xml_body = (
        "<?xml version='1.0' encoding='UTF-8'?>\n"
        "<gupdate xmlns='http://www.google.com/update2/response' protocol='2.0'>\n"
        f"  <app appid='{appid}'>\n"
        f"    <updatecheck codebase='{crx_url}' version='{ver}' />\n"
        "  </app>\n"
        "</gupdate>\n"
    )
    with open(xml_path, 'w', encoding='utf-8') as f:
        f.write(xml_body)
    print(f'[OK] Updated updates.xml -> appid={appid}, version={ver}')

    # 3. Generate Windows Chrome & Edge Policy .reg files
    policy_dir = os.path.join(root, 'policy')
    force_val = f'{appid};{update_xml_url}'

    chrome_reg = (
        'Windows Registry Editor Version 5.00\n\n'
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallForcelist]\n'
        f'"9902"="{force_val}"\n\n'
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallSources]\n'
        f'"9901"="https://github.com/{repo}/*"\n'
        f'"9902"="https://raw.githubusercontent.com/{repo}/*"\n'
    )
    edge_reg = (
        'Windows Registry Editor Version 5.00\n\n'
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Edge\\ExtensionInstallForcelist]\n'
        f'"9902"="{force_val}"\n\n'
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Edge\\ExtensionInstallSources]\n'
        f'"9901"="https://github.com/{repo}/*"\n'
        f'"9902"="https://raw.githubusercontent.com/{repo}/*"\n'
    )
    uninstall_reg = (
        'Windows Registry Editor Version 5.00\n\n'
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallForcelist]\n'
        '"9902"=-\n\n'
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Edge\\ExtensionInstallForcelist]\n'
        '"9902"=-\n'
    )

    write_reg_utf16(os.path.join(policy_dir, 'install-chrome-autoupdate.reg'), chrome_reg)
    write_reg_utf16(os.path.join(policy_dir, 'install-edge-autoupdate.reg'), edge_reg)
    write_reg_utf16(os.path.join(policy_dir, 'uninstall-autoupdate.reg'), uninstall_reg)
    print(f'[OK] Generated Windows .reg policy installers in {policy_dir}/')


if __name__ == '__main__':
    main()
