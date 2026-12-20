# 3D 素材的製作程式

三個模型都用 Blender 的 Python（`pip install bpy`，Blender 5.3）在背景模式產生，不需要開 Blender 視窗。輸出放到 `public/models/`。

| 檔案 | 產生的模型 | 說明 |
| --- | --- | --- |
| `grandma.py` | `grandma.glb`、`grandma.json` | 阿嬤。以 3dcodeverse-lab 的 `taiwan-oldman-review` 0.3.0 為基底，用 MakeHuman 的 CC0 體型目標改成女性長者，換碎花上衣、深色長褲、加老花眼鏡。動作：Idle、Walk、Sit、Lie、Fallen（側躺在地上）、FallenSit（跌坐在地上）。`grandma.json` 記錄坐姿的臀部高度。 |
| `robot.py` | `home_robot.glb` | 居家機甲（原創）。各部位是獨立節點，動作在網頁的 `public/js/stage3d.js` 用程式控制，表情畫在 `FaceScreen` 上。 |
| `house.py` | `grandma_house.glb`、`grandma_house.json` | 阿嬤的家（原創）：玄關、客廳、廚房、臥室排成一列。`json` 裡有機甲停的位置、座位、床、門口等定位點，以及機甲穿過門洞的走道高度。椅子高度會讀 `grandma.json` 對齊阿嬤的坐姿，所以要先跑 `grandma.py`。 |
| `preview.py` | 預覽圖 | `python3 preview.py 模型.glb 輸出.png [動作] [影格] [full/side/face]`，用 Cycles 算一張有地板的預覽圖，檢查腳有沒有貼地。 |

## 重建步驟

```bash
pip install bpy cairocffi scipy numpy
# 1. 阿嬤的基底（3dcodeverse-lab 分支 feat/character-studio-v21-ensemble-20261212，commit 85f6322b941a1e0ebd4219f2085685389d845d3b）
git -C 3dcodeverse-lab show 85f6322b:projects/character-acceptance-studio/assets/taiwan-oldman-review/0.3.0/taiwan-oldman-review.blend > src/taiwan-oldman-review.blend
# 2. MakeHuman 體型目標（makehumancommunity/mpfb2，commit 232321450cb8f1090efb30dd70465c6749dc94d6，CC0）
#    取 src/mpfb/data/targets/macrodetails/ 的 universal-{female,male}-old-averagemuscle-averageweight 與 asian-{female,male}-old，
#    算出 (女-男)+(亞洲女-亞洲男) 的差，存成 delta_female.npy（13380×3，MakeHuman 座標）。算法見 grandma.py 開頭的說明。
python3 make_delta.py mpfb2/src/mpfb/data/targets/macrodetails
python3 grandma.py && python3 robot.py && python3 house.py
cp out/*.glb out/grandma.json out/grandma_house.json ../../public/models/
```

## 授權

- 阿嬤的基底：MakeHuman Community／Data Collection AB／Joel Palmius／Jonas Hauquier 的 CC0 人體與配件，MRT 的 CC0 T 恤與長褲（經 3dcodeverse-lab 的 V29 版本整理）。動作 Idle、Walk 沿用該版本已適配的 Quaternius Universal Animation Library（CC0）。
- 體型目標：makehumancommunity/mpfb2 的 `LICENSE.ASSETS.md`，CC0。
- 碎花上衣貼圖、老花眼鏡、坐／躺／跌倒的姿勢、居家機甲、房子與家具：本專案原創。

## 穿模檢查（每次改阿嬤姿勢或家具後都要跑）

`python3 collide.py`：把阿嬤放進每個場景（沙發、餐椅、床、各房間跌倒的位置、門口），逐點檢查身體、衣服、鞋子有沒有陷進家具或地板，列出陷進去的深度（公分）和部位。全部顯示 OK 才算過。

- 需要 `out/grandma.blend` 和 `out/grandma_house_parts.blend`（house.py 會在合併家具前存這份，家具一件一件分開）。
- `python3 collide.py search=Fallen@Floor_kitchen`：自動試小幅位移，找出不會碰到家具的位置；坐姿可加座面名稱，例如 `search=Sit@Seat_Sofa:Sofa`（允許陷 1.5 cm 並要求真的坐到）。
- 坐姿的椅面高度來自 grandma.json 的 sitSeatHeight：坐著時臀部到大腿下緣（含褲子）的最低點。

## 道具（題目 1）

`python3 props.py` → `out/props.glb`、`out/props.json`：阿嬤的血壓藥（白罐藍蓋）、綜合維他命（白罐橘蓋，故意做得很像）、水果糖鐵罐、蘇打餅乾盒、電視遙控器、馬克杯。每個道具一個根節點 `Prop_<id>`，原點在底面中心、真實尺寸。包裝貼圖放在 `out/tex/`（Gemini 畫的無字印刷稿，中文字再另外排上），沒有貼圖時用純色。

包裝圖：`tex_src/` 是 Gemini 畫的 11 張無字印刷稿（2026-12-20）。複製到 `out/tex/src/` 後跑 `python3 label_text.py` 排上中文字（阿嬤的名字「林秀英」、降血壓藥、綜合維他命、水果糖、蘇打餅乾），再跑 `props.py`。tablecloth、studio_floor 兩張縮成 1024 放在 `public/img/studio/`。
