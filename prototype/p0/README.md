# 智慧機甲研究所 P0 原型（題目 1：吃藥時間）

完整規劃見「智慧機甲研究所 規劃書」。這裡是 P0 玩法驗證的原始碼。

- `tools/gen_cards.py`：產生暫用圖卡（練習牌 40、練習場 12、檢定 30）→ `cards/`
- `tools/embed.py`：MobileNetV2（ONNX，倒數第二層 1280 維）→ PCA 32 維 → `src/cards.data.json`
  - 模型檔：onnx/models 的 `mobilenetv2-12.onnx`，放在 `models/`（沒有收進壓縮檔）
- `src/core.js`：辨識（找最像的 3 張範例投票）、規則執行、評分、任務；瀏覽器和 Node 共用
- `tools/validate.mjs`：出題把關工具，`node tools/validate.mjs -v`
- `dist/`：發佈的網頁（`index.html`、`js/app.js`、`js/core.js`、`data/cards.json`）

重做一次：`python3 tools/gen_cards.py && python3 tools/embed.py && node tools/validate.mjs -v`，
再把 `src/core.js` 複製到 `dist/js/`、`src/cards.data.json` 轉到 `dist/data/cards.json`。
