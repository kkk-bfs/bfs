# preview 日志回放

`spacex-main.html` 的「启动」按钮支持回放静态日志。日志文件放在本目录：

- `.js` 文件通过 `<script>` 加载，**`file://` 直接打开也可用**；
- `.json` 文件通过 `fetch` 加载，需要 `http(s)` 环境（或浏览器允许本地文件访问）。

## 目录约定

```text
preview/logs/
├─ index.js      # 日志清单：{ id, name, file }
├─ sample.js     # 示例日志（60s）
└─ <你的日志>.js
```

`index.js`：

```js
window.SPX_LOG_INDEX = [
  { id: "run01", name: "11-25 早班", file: "2026-11-25_run01.js" },   // file:// 可用
  { id: "run02", name: "11-25 中班", file: "2026-11-25_run02.json" },  // 需 http(s)
];
```

日志脚本：

```js
window.SPX_LOGS = window.SPX_LOGS || {};
window.SPX_LOGS["run01"] = {
  meta: {
    name: "11-25 早班",
    durationMs: 120000,
    sheet: { checkId: "CK-20261125", lotNo: "L-88421", rollNo: "R-17", color: "Navy", fabric: "Twill 280GSM", targetM: 100 },
    defects: [],          // 回放开始时的疵点（可省略）
    initialState: {       // 未出现在首个 state 事件里的字段
      targetM: 100, speed: 42, widthCm: 150, colorDiff: 0.4, tension: 32, cpu: 40, gpu: 50, unwind: 60,
    },
  },
  events: [
    { t: 0, type: "state", data: { running: true, lengthM: 0, speed: 42 } },
    { t: 2000, type: "state", data: { lengthM: 1.4, speed: 43.2, widthCm: 150.3 } },
    { t: 6000, type: "addDefect", data: { id: 101, title: "Knot", grade: "I", y: 4.2, x: 0.3, width: 8, length: 12 } },
    { t: 10000, type: "alarm", data: { count: 1, messages: [{ code: "V16_0", msg: "主驱动报警" }] } },
    { t: 16000, type: "alarm", data: { count: 0, messages: [] } },
    { t: 20000, type: "toast", data: { text: "演示提示" } },
    { t: 30000, type: "popup", data: { key: "speed" } },      // 打开任意弹窗
    { t: 34000, type: "closePopup" },
    { t: 40000, type: "minimalMode", data: { on: true } },    // 全屏极简
    { t: 50000, type: "view", data: { showGrid: true } },     // 视图开关
    { t: 60000, type: "sheet", data: { rollNo: "R-18" } },
  ],
};
```

## 事件类型

| type | data | 说明 |
| --- | --- | --- |
| `state` | 任意状态字段 | 数值字段按相邻两条事件线性插值（长度、速度、幅宽、ΔE、张力、CPU/GPU、放卷、PLC 等） |
| `defects` | 数组或 `{defects:[...]}` | 整体替换疵点列表 |
| `addDefect` | 疵点对象或 `{defect:{...}}` | 新增疵点 |
| `removeDefect` | `{id}` 或 id | 删除疵点 |
| `alarm` | `{count, messages:[{code,msg}]}` | 顶栏计数与底栏滚动文案 |
| `toast` | `{text}` | 右下角提示 |
| `popup` / `closePopup` | `{key}` | 打开/关闭预览弹窗（key 同 `data-popup`） |
| `sheet` | 检验单字段 | 更新左侧检验单 chip |
| `view` | 视图开关对象 | 同 `state.viewFlags`（`showMap/showList/showGrid/...`） |
| `minimalMode` | `{on}` 或 bool | 全屏极简 |
| `running` | `{on}` 或 bool | 运行/暂停 |

## 使用

1. 把日志文件放入本目录，并在 `index.js` 注册；
2. 打开 `preview/spacex-main.html`，右上角「日志回放」选择日志；
3. 点击底栏「启动」开始播放；再次点击暂停/继续；「退出」结束回放；
4. 选择「演示仿真」则回到原来的随机演示。

## 格式说明

- `t` 单位 ms，从 0 开始；`durationMs` 结束时间。
- 数值字段才会插值；布尔/字符串在事件到达时切换。
- 未列出的字段会被忽略，避免日志污染界面状态。
- 日志脚本只注册数据，不会执行任意 UI 代码；`popup` 只会打开已知弹窗 key。
