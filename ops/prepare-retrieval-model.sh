#!/bin/bash
# 固定同一份分词器和量化权重；成功校验后才替换缓存文件。
set -euo pipefail
dest=${1:-.local/retrieval-model}
revision=2c4055b12046f11709e9df2c122e59ffbdc2f900
base="https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/$revision"
mkdir -p "$dest"
tmp=$(mktemp -d "$dest/.prepare.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
for file in tokenizer.json onnx/model_quantized.onnx; do
    name=${file##*/}
    case "$name" in
        tokenizer.json) hash=b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441 ;;
        *) hash=66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc ;;
    esac
    verify() { python3 -c 'import hashlib,sys; sys.exit(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest()!=sys.argv[2])' "$1" "$hash"; }
    if [[ -f "$dest/$name" ]] && verify "$dest/$name"; then continue; fi
    curl -fsSL --retry 3 "$base/$file" -o "$tmp/$name"
    verify "$tmp/$name"
    chmod 644 "$tmp/$name"
    mv "$tmp/$name" "$dest/$name"
done
