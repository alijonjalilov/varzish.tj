Модели для удаления фона с фото (админка → товар → «Редактировать фото»). Работают на самом сайте, без платных ключей.
- `silueta.onnx`, `u2netp.onnx` — варианты U²-Net (лицензия Apache-2.0, https://github.com/xuebinqin/U-2-Net), файлы из релизов проекта rembg.

Узнавание товара по фото (админка → новый товар → подсказка названия). Тоже на самом сайте, без ключей.
- `clip-b32-vision-int8.onnx` — зрительная часть OpenCLIP ViT-B/32 (LAION-400M, лицензия MIT, https://github.com/mlfoundations/open_clip), сжата до int8.
- `product-names.txt` — список товаров, которые сайт умеет узнавать (рус/тадж/англ, категории). После правки: `python3 scripts/build-names.py <weights.pt>`, он обновит `product-names.bin` и `src/data/product-names.ts`.
