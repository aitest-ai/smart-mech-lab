# 智慧機甲研究所（smart-mech-lab）

國小五年級用的 AI 素養與程式平台。學生從圖卡裡挑範例「教」居家機甲認東西，用 Scratch 積木決定機甲怎麼幫忙，再讓機甲出任務，比誰的機甲最可靠。

**完整規劃、已定案的決策和進度都在 [`docs/PLAN.md`](docs/PLAN.md)，接手的人請先讀它。** 那份文件是 Claude 上的「智慧機甲研究所 規劃書」的匯出；規劃有更新時兩邊都要改。

## 現在做到哪裡

- 題目 1「吃藥時間」可以完整玩：教機甲（挑範例）、編程式（內嵌 Scratch）、出任務（練習場、檢定）。
- 檢定在伺服器評分，檢定牌不會送到學生的瀏覽器。
- 帳號：系統管理員建立老師帳號，老師開學生的帳號密碼。
- 教師後台：學生總覽、個別歷程（每一次出任務的積木和範例）、學生帳號、老師帳號。
- 出任務的畫面是 3D 的阿嬤的家（玄關、客廳、廚房、臥室），居家機甲會開到狀況發生的房間，阿嬤會坐在沙發、餐椅或躺在床上。
- 還沒做：題目 2、3，正式圖卡，競賽（排行榜、對決、淘汰賽）。圖卡是程式畫的暫用圖。

## 架構

- `public/`：網頁（Vercel 靜態託管，建置時會把 Scratch 編輯器建到 `public/editor`）
  - `js/engine.js`：積木編譯、直譯器、辨識、任務、評分；瀏覽器、Node、伺服器共用。題目設定在 `TASKS`，分數在 `RULES`
  - `js/scratch.js`：內嵌 Scratch 編輯器和「智慧機甲」積木
  - `js/main.js`：學生端；`js/teacher.js`：教師後台
  - `data/t1.json`：題目 1 的練習牌和練習場的牌（由 `tools/build-data.mjs` 產生）
  - `projects/starter.json`：學生的起始程式（`npm run starter` 產生）
- `worker/`：API（Cloudflare Worker + D1），`/api/*` 由 Vercel 轉過去
  - `worker.js` 會引用 `public/js/engine.js`，部署前用 `npm run worker` 打包成 `worker/dist/worker.js`
  - `data-t1.js`：檢定牌的向量（由 `tools/build-data.mjs` 產生）
- `content/t1/`：題目 1 的圖卡原圖和算好的特徵向量
- `tools/cards/`：產生暫用圖卡、計算特徵向量（MobileNetV2 ONNX → 32 維）
- `tools/validate.mjs`：出題把關工具，每一題上線前都要通過
- `prototype/p0/`：第一個玩法原型，留作紀錄

## 換圖卡或新增題目

```bash
python3 tools/cards/gen_cards_t1.py   # 產生圖卡（正式圖卡改成直接放進 content/<題目>/cards/）
python3 tools/cards/embed.py t1       # 算特徵向量（要先放模型檔，見 embed.py 開頭）
npm run validate                      # 把關：四種模擬學生的分數要落在目標範圍
npm run data                          # 產生學生端和伺服器端的資料檔
```

## 本機開發

```bash
npm install
bash scripts/build-editor.sh          # 建置 Scratch 編輯器（約 10 分鐘，只要做一次）
echo "ADMIN_PASSWORD=自己取一個" > worker/.dev.vars
cd worker && npx wrangler d1 execute smart-mech-lab --local --file=schema.sql && npx wrangler dev --port 8787
npm run dev                           # 另一個終端機：網頁＋轉 API，開 http://localhost:8620
```

系統管理員的帳號是 `admin`，密碼是 Worker 的 `ADMIN_PASSWORD`，第一次登入時建立。

## 授權與來源

- 內嵌的 Scratch 編輯器來自 [scratchfoundation/scratch-editor](https://github.com/scratchfoundation/scratch-editor)（AGPL-3.0），不修改上游原始碼，固定版本見 `scripts/build-editor.sh`。本專案也以 AGPL-3.0 公開。
- Scratch 名稱與標誌是 Scratch Foundation 的商標，本專案不使用、也不以此背書。
- 框架沿用自同作者的 Scratch 機甲研究所（scratch-mech-lab）。
- 辨識用的特徵來自 MobileNetV2（[onnx/models](https://github.com/onnx/models)，Apache-2.0），只在製作圖卡資料時使用，不隨網頁發佈。

## 3D 場景

出任務時的畫面是 three.js 的 3D 場景（`public/js/stage3d.js`），three.js 0.160.0 放在 `public/vendor/three`（MIT）。模型在 `public/models/`，製作程式與授權在 `tools/3d/`。每一題的狀況發生在哪個房間、阿嬤在做什麼，寫在 `public/js/scenes.js`。
