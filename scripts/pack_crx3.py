#!/usr/bin/env python3
"""
POE2 Nexus Trade - Zero-Dependency Chrome CRX3 Signer & Packer
Uses Python stdlib + OpenSSL CLI to:
  1. Generate a persistent 2048-bit RSA private key (.pem) & print its deterministic
     32-character Chrome Extension ID.
  2. Pack and sign an extension directory into a valid Chrome CRX3 (.crx) binary
     for GitHub Releases + updates.xml self-hosted auto-updates.

Usage:
  # 1) Generate key & get Extension ID (run once, save key.pem to GitHub Secret CRX_PRIVATE_KEY)
  python3 scripts/pack_crx3.py --gen-key key.pem

  # 2) Pack extension directory into signed CRX3
  python3 scripts/pack_crx3.py --pack . --key key.pem --out poe2-nexus-trade.crx
"""
import argparse
import base64
import hashlib
import os
import struct
import subprocess
import tempfile
import zipfile

EXCLUDE_DIRS = {'.git', '.github', 'scripts', 'policy', '__pycache__', 'node_modules'}
EXCLUDE_FILES = {'key.pem', 'updates.xml', 'update-manifest.example.json', 'README.md'}


def encode_varint(value: int) -> bytes:
    out = bytearray()
    while True:
        b = value & 0x7F
        value >>= 7
        if value:
            out.append(b | 0x80)
        else:
            out.append(b)
            break
    return bytes(out)


def pb_bytes(field_number: int, data: bytes) -> bytes:
    tag = (field_number << 3) | 2  # wire type 2 = length-delimited
    return encode_varint(tag) + encode_varint(len(data)) + data


def get_pub_der(key_pem_path: str) -> bytes:
    res = subprocess.run(
        ['openssl', 'rsa', '-in', key_pem_path, '-pubout', '-outform', 'DER'],
        check=True, capture_output=True
    )
    return res.stdout


def pub_der_to_crx_id(pub_der: bytes) -> bytes:
    return hashlib.sha256(pub_der).digest()[:16]


def crx_id_to_ext_id(crx_id_bytes: bytes) -> str:
    hex_str = crx_id_bytes.hex()
    return ''.join(chr(ord('a') + int(ch, 16)) for ch in hex_str)


def sign_rsa_sha256(key_pem_path: str, data: bytes) -> bytes:
    with tempfile.NamedTemporaryFile(delete=False) as tf:
        tf.write(data)
        tmp_path = tf.name
    try:
        res = subprocess.run(
            ['openssl', 'dgst', '-sha256', '-sign', key_pem_path, tmp_path],
            check=True, capture_output=True
        )
        return res.stdout
    finally:
        os.unlink(tmp_path)


def build_zip_bytes(ext_dir: str) -> bytes:
    with tempfile.NamedTemporaryFile(suffix='.zip', delete=False) as tf:
        zip_path = tf.name
    try:
        with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
            for root, dirs, files in os.walk(ext_dir):
                dirs[:] = [d for d in sorted(dirs) if d not in EXCLUDE_DIRS]
                for fn in sorted(files):
                    if fn in EXCLUDE_FILES or fn.endswith('.crx') or fn.endswith('.zip') or fn.endswith('.pem') or fn.endswith('.reg'):
                        continue
                    full = os.path.join(root, fn)
                    rel = os.path.relpath(full, ext_dir)
                    zf.write(full, rel)
        with open(zip_path, 'rb') as f:
            return f.read()
    finally:
        os.unlink(zip_path)


def pack_crx3(ext_dir: str, key_pem_path: str, out_crx_path: str) -> str:
    pub_der = get_pub_der(key_pem_path)
    crx_id = pub_der_to_crx_id(pub_der)
    ext_id = crx_id_to_ext_id(crx_id)
    zip_bytes = build_zip_bytes(ext_dir)

    # SignedData { crx_id = 1 }
    signed_header_data = pb_bytes(1, crx_id)

    # CRX3 signature input:
    # "CRX3 SignedData\x00" + uint32_le(len(signed_header_data)) + signed_header_data + zip_bytes
    sig_input = b'CRX3 SignedData\x00' + struct.pack('<I', len(signed_header_data)) + signed_header_data + zip_bytes
    signature = sign_rsa_sha256(key_pem_path, sig_input)

    # AsymmetricKeyProof { public_key = 1, signature = 2 }
    proof = pb_bytes(1, pub_der) + pb_bytes(2, signature)

    # CrxFileHeader { sha256_with_rsa = 2, signed_header_data = 10000 }
    header = pb_bytes(2, proof) + pb_bytes(10000, signed_header_data)

    # CRX3 binary: magic "Cr24" + version 3 (uint32_le) + len(header) (uint32_le) + header + zip
    crx_bytes = b'Cr24' + struct.pack('<II', 3, len(header)) + header + zip_bytes
    with open(out_crx_path, 'wb') as f:
        f.write(crx_bytes)

    return ext_id


def generate_key(out_pem: str):
    subprocess.run(['openssl', 'genrsa', '-out', out_pem, '2048'], check=True, capture_output=True)
    pub_der = get_pub_der(out_pem)
    ext_id = crx_id_to_ext_id(pub_der_to_crx_id(pub_der))
    with open(out_pem, 'rb') as f:
        b64 = base64.b64encode(f.read()).decode('ascii')
    print(f'Generated RSA-2048 key: {out_pem}')
    print(f'Extension ID (appid):   {ext_id}')
    print('\n--- Base64 for GitHub Secret CRX_PRIVATE_KEY ---')
    print(b64)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--gen-key', help='Generate a new 2048-bit RSA PEM key and print Extension ID')
    ap.add_argument('--pack', help='Extension directory to pack into CRX3')
    ap.add_argument('--key', help='Path to RSA private key (.pem)')
    ap.add_argument('--out', default='poe2-nexus-trade.crx', help='Output .crx path')
    ap.add_argument('--print-id', help='Print Extension ID from an existing PEM key')
    args = ap.parse_args()

    if args.gen_key:
        generate_key(args.gen_key)
    elif args.print_id:
        pub_der = get_pub_der(args.print_id)
        print(crx_id_to_ext_id(pub_der_to_crx_id(pub_der)))
    elif args.pack:
        if not args.key:
            ap.error('--pack requires --key <path/to/key.pem>')
        ext_id = pack_crx3(args.pack, args.key, args.out)
        print(f'Packed CRX3: {args.out} ({os.path.getsize(args.out)/1024:.1f} KB)')
        print(f'Extension ID: {ext_id}')
    else:
        ap.print_help()


if __name__ == '__main__':
    main()
