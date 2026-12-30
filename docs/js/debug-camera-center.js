/**
 * 单类型聚焦相机调试页（debugcameratypes.html）
 * - 仅针对当前相机类型展示专属参数、调试步骤与工具，去除跨类型冗余内容
 * - 主力机型优化：bfsmV1 (IKap 8)、bfsmV1Sp (分时频闪 888)、bfsmDoubleside / 四路 (81/82)
 * - 仅在支持 getCurrentImage() 的机型显示「获取缓存图」与对比框；仅在支持 yoffset 的机型在「图像预览」内显示行对齐条
 */
(function () {
    'use strict';

    var API_CAM = '/api/v0/devices/camera';
    var API_RT_LIST = '/api/v0/realtime/camera/list';
    var API_EXPOSURE = '/api/v0/realtime/camera/exposure';
    var API_REALTIME = '/api/v0/realtime/lastestimage';
    var API_IMGTEMP = '/api/v0/realtime/camera/imgtemp';
    var API_INIT_CFG = '/api/v0/debug/machine/initconfig';
    var API_XRES_CALIB = '/api/v0/debug/calib/xresolution/docalib';

    var OPTS_BOOL = [{ v: '0', t: '0 — 关闭' }, { v: '1', t: '1 — 开启' }];
    var OPTS_YESNO = [{ v: '0', t: '0 — 否' }, { v: '1', t: '1 — 是' }];
    var OPTS_ENABLE = [{ v: '0', t: '0 — 不启用' }, { v: '1', t: '1 — 启用' }];
    var OPTS_SHOW = [{ v: '1', t: '1 — 显示' }, { v: '0', t: '0 — 隐藏' }];
    var OPTS_MERGE = [{ v: '0', t: '0 — 不调换 (左→右)' }, { v: '1', t: '1 — 左右对调 (右→左)' }];
    var OPTS_Y_MODE = [{ v: '0', t: '0 — 匀速外推' }, { v: '1', t: '1 — 二次拟合 (加减速)' }];
    var OPTS_SPLIT_MODE = [{ v: '0', t: '0 — 对半分割 (halfsplit)' }, { v: '1', t: '1 — 奇偶分割 (evenodd)' }];
    var OPTS_SPLIT_ORDER = [{ v: '0', t: '0 — 偶数在前 (even first)' }, { v: '1', t: '1 — 奇数在前 (odd first)' }];
    var OPTS_SIGNAL = [
        { v: '0', t: '0 — 第一路偶数' },
        { v: '10', t: '10 — 第一路偶数' },
        { v: '1', t: '1 — V1 第二路偶数 / V2 第二路奇数' },
        { v: '11', t: '11 — 第二路奇数' },
        { v: '2', t: '2 — 两路都发' }
    ];

    function fNum(key, label, def, remark, extra) {
        return Object.assign({ key: key, label: label, kind: 'number', def: String(def), remark: remark || label }, extra || {});
    }
    function fSel(key, label, def, options, remark, extra) {
        return Object.assign({ key: key, label: label, kind: 'select', def: String(def), options: options, remark: remark || label }, extra || {});
    }
    function fInfo(label, text, dbKey, desc) {
        return { kind: 'info', key: '', label: label, text: text, dbKey: dbKey || '', desc: desc || text };
    }

    var CALIB_GROUP = {
        id: 'calib',
        navLabel: '分辨率',
        title: '分辨率 (CameraPrecisionX / Y)',
        fields: []
    };

    var PROFILES = [
        {
            id: 'ikap',
            shortLabel: '艾科主力 (IKap 8)',
            title: '艾科主力 (IKap 8)',
            summary: 'bfsmV1 主力单线相机。裁剪、翻转、合并顺序均走数据库键并下一帧生效；vlcf 开关与异步模式改完需重启。',
            deviceTypes: ['8'],
            supportsCachePreview: false,
            supportsJson: false,
            supportsYoffset: false,
            jsonFile: '',
            showSplitJsonFields: false,
            defaultTab: 'preview',
            helpLink: '../v1-help.html#feature-ikapcamera-stitch-params',
            steps: [
                '点击左上「打开全部」启动相机，确认状态变为「有帧」，按需拖动滑条下发曝光。',
                '右侧勾选「1s 自动」查看实时最新图，左侧首组直接调整「左右合并顺序 / 左右裁剪 / 翻转」，保存后下一帧生效。',
                '切换到「X 分辨率标定」填写实际幅宽执行标定，并按需同步到 Y 分辨率。',
                '如需排查触发丢帧或加减速误差，再展开左侧「Y坐标/报警」分组调整估计模式与超时阈值。'
            ],
            groups: [
                {
                    id: 'geometry',
                    navLabel: '裁剪/翻转',
                    title: '裁剪 / 翻转 / 合并顺序',
                    fields: [
                        fSel('CameraMergeDirection', '左右合并顺序', '1', OPTS_MERGE, '相机图片合并顺序：0 不对调左右，1 对调左右。下一帧生效。'),
                        fNum('IKapCameraLeftCrop0', '相机0 左裁剪(px)', '200', 'IKapCamera 相机0左侧裁剪像素，默认 200。', { min: 0 }),
                        fNum('IKapCameraRightCrop0', '相机0 右裁剪(px)', '0', 'IKapCamera 相机0右侧裁剪像素，默认 0。', { min: 0 }),
                        fSel('CameraFlipX0', '相机0 水平翻转', '0', OPTS_BOOL, '相机0 镜像 X，下一帧生效。'),
                        fSel('CameraFlipY0', '相机0 垂直翻转', '0', OPTS_BOOL, '相机0 镜像 Y，下一帧生效。'),
                        fNum('IKapCameraLeftCrop1', '相机1 左裁剪(px)', '0', 'IKapCamera 相机1左侧裁剪像素，默认 0。', { min: 0 }),
                        fNum('IKapCameraRightCrop1', '相机1 右裁剪(px)', '200', 'IKapCamera 相机1右侧裁剪像素，默认 200。', { min: 0 }),
                        fSel('CameraFlipX1', '相机1 水平翻转', '0', OPTS_BOOL, '相机1 镜像 X，下一帧生效。'),
                        fSel('CameraFlipY1', '相机1 垂直翻转', '0', OPTS_BOOL, '相机1 镜像 Y，下一帧生效。')
                    ]
                },
                {
                    id: 'ytrigger',
                    navLabel: 'Y坐标/报警',
                    title: 'Y 坐标触发 / 报警自检',
                    fields: [
                        fSel('Camera.YPosEstimateMode', 'Y 位置估计模式', '1', OPTS_Y_MODE, '每次估算读取：0 匀速外推，1 二次拟合（加减速），默认 1。'),
                        fSel('Camera.YPosinterpolation', 'Y 历史插值', '0', OPTS_BOOL, '打开相机时读入，缺省关闭，下次打开生效。'),
                        fNum('CameraTriggerTimeoutYMm', '触发超时 Y(mm)', '500', '相机无回调报警 Y 距离阈值（毫米），默认 500；每次自检读取，仅在验布中比较。', { min: 1 }),
                        fNum('IKapCameraTriggerSelfcheckIntervalMs', '触发自检间隔(ms)', '200', '触发自检定时器间隔（毫秒），默认 200；每次打开相机时读取。', { min: 20 })
                    ]
                },
                {
                    id: 'driver',
                    navLabel: '驱动/高级',
                    title: '驱动 / 日志高级参数',
                    fields: [
                        fSel('CameraDeviceType', '相机设备类型', '8', [
                            { v: '8', t: '8 — IKapCamera' },
                            { v: '0', t: '0 — 不加载' }
                        ], '相机设备类型（随 MachineProject 解释），改完需重启程序。'),
                        fSel('CameraAsyncMode', '异步采集模式', '0', [
                            { v: '0', t: '0 — 同步 IKapCamera' },
                            { v: '1', t: '1 — 异步 IKapCameraAsync' }
                        ], '启动时决定同步/异步驱动，改完需重启。'),
                        fSel('IKapCameraEnableLoadConfig', '加载 vlcf 配置', '0', [
                            { v: '0', t: '0 — 不加载' },
                            { v: '1', t: '1 — 加载 {序列号}.vlcf' }
                        ], '仅首次初始化读取 configs/{序列号}.vlcf，改完需重启。'),
                        fSel('IsEnableExposureSet', '主界面曝光框', '1', OPTS_SHOW, '界面是否启用曝光设置（打开光源页时读，缺省显示）。'),
                        fNum('ExposureTimeCoefficient', '曝光时间系数', '0.47', '相机曝光时间设置系数（浮点），默认 0.47。', { step: '0.001', min: 0 }),
                        fNum('IKapCameraV1OnlineNoFabricLogIntervalMs', '无布日志间隔(ms)', '10000', '在线加装无布时重复日志最小间隔，最小 1000 ms，默认 10000。', { min: 1000 }),
                        fNum('IKapCameraMemoryPoolStatsIntervalMs', '内存池统计间隔(ms)', '10000', '双相机合并后刷新 MemoryPoolStats 的最小间隔，默认 10000。', { min: 500 })
                    ]
                },
                CALIB_GROUP
            ]
        },
        {
            id: 'ikap2_sp',
            shortLabel: '分时频闪 (888)',
            title: '分时频闪 (888)',
            summary: 'bfsmV1Sp / bfsmV1SpOnline / 双机分时。分割模式、相位亮暗判断与开检重置在左侧调试；各路裁剪、翻转、yoffset 在「分组与拼接配置」维护。',
            deviceTypes: ['888'],
            supportsCachePreview: true,
            supportsJson: true,
            supportsYoffset: true,
            jsonFile: 'configs/ikapcamera2.json',
            showSplitJsonFields: true,
            defaultTab: 'preview',
            helpLink: '../v1-help.html#feature-ikapcamera2sp-params',
            steps: [
                '先在左侧首组「分时频闪」确认采集版本（V1/V2）、分割模式、分割顺序、信号事件路由与顶部亮暗阈值，保存后重新打开相机生效。',
                '在「分组与拼接配置」加载 configs/ikapcamera2.json，核对各路序列号、水平/垂直翻转、左右裁剪与拼接方向，保存 JSON。',
                '切换到「图像预览」，使用上方「Y 偏移行对齐」条调整各路 yoffset 并点「应用 yoffset 并预览」，通过左右对比确认拼缝对齐。',
                '若是双机分时程序，再展开左侧「双机分时」分组调整无池模式与第二路阈值；完成标定后即可上线。'
            ],
            groups: [
                {
                    id: 'strobe',
                    navLabel: '分时频闪',
                    title: '分时频闪参数',
                    fields: [
                        fSel('Camera.CameraVersion', '采集模块版本', '1', [
                            { v: '1', t: '1 — V1 (SpWithCrop)' },
                            { v: '2', t: '2 — V2 Pipeline' }
                        ], '分时机启动时读取，仅 2 装配 V2，其余为 V1；改完需重启。'),
                        fSel('CameraSplitMode', '分时分割模式', '0', OPTS_SPLIT_MODE, '打开相机时读取，0 对半，1 奇偶分割。'),
                        fSel('CameraSplitOrder', '分割顺序', '0', OPTS_SPLIT_ORDER, '打开相机时读取，0 偶数在前，1 奇数在前。'),
                        fSel('CameraSignalEvent', '信号事件路由', '2', OPTS_SIGNAL, '0/10 第一路偶数；V1 的 1 是第二路偶数，V2 的 1 和 11 是第二路奇数；2 两路都发。缺省 2。'),
                        fSel('IKapCamera2SpWithCrop.isTopBrighterEnabled', '顶部亮暗判断', '1', OPTS_ENABLE, '是否启用分时频闪顶部亮暗判断，打开相机时读取。'),
                        fNum('IKapCamera2SpWithCrop.phaseDiffThreshold', '亮度差阈值', '20', '分时频闪正背光左右边缘亮度差阈值，默认 20。', { min: 0 }),
                        fNum('IKapCamera2SpWithCrop.topBrighterRoiWidth', '顶部 ROI 宽度', '150', '分时频闪顶部亮暗判断 ROI 宽度，默认 150。', { min: 1 }),
                        fSel('ResetCameraStream', '开检前重置采集流', '0', OPTS_YESNO, '开检前是否重置分时频闪相机采集流（停流→清缓冲→重新 armed），默认 0。'),
                        fSel('SyncHardwareState', '开检前同步光源', '1', OPTS_YESNO, '开检前是否同步光源控制器硬件状态（相位重置），默认 1。')
                    ]
                },
                {
                    id: 'ytrigger',
                    navLabel: 'Y坐标/报警',
                    title: 'Y 坐标触发 / 报警自检',
                    fields: [
                        fSel('Camera.YPosEstimateMode', 'Y 位置估计模式', '1', OPTS_Y_MODE, '每次估算读取：0 匀速外推，1 二次拟合，默认 1。'),
                        fSel('Camera.YPosinterpolation', 'Y 历史插值', '0', OPTS_BOOL, '打开相机时读入，缺省关闭。'),
                        fNum('CameraTriggerTimeoutYMm', '触发超时 Y(mm)', '500', '相机无回调报警 Y 距离阈值（毫米），默认 500。', { min: 1 }),
                        fNum('IKapCameraTriggerSelfcheckIntervalMs', '触发自检间隔(ms)', '200', '触发自检定时器间隔（毫秒），默认 200；下次打开相机生效。', { min: 20 })
                    ]
                },
                {
                    id: 'driver_perf',
                    navLabel: '驱动/性能',
                    title: '驱动 / 线程池 / 内存池',
                    fields: [
                        fSel('CameraDeviceType', '相机设备类型', '888', [
                            { v: '888', t: '888 — IKapCamera2Sp' },
                            { v: '88', t: '88 — SimCameraSp' },
                            { v: '0', t: '0 — 不加载' }
                        ], '改完需重启程序才换驱动。'),
                        fNum('IKapCamera2SpWithCrop.ThreadPoolSize', '处理线程池大小', '4', 'V1：0 为旧版同步。V2：小于 1 会改成 1。键不存在时用 max(4, CPU/3)，改完需重启。', { min: 0 }),
                        fNum('MemoryBufferPool.GlobalSizeGB', '内存池上限(GB)', '2', '全局内存池上限（GB），默认 2，改完需重启。', { min: 1 }),
                        fNum('MemoryBufferPool.poolBufferSize', '单尺寸缓存深度', '64', '单尺寸最大缓存个数，默认 64，改完需重启。', { min: 1 }),
                        fSel('IsEnableExposureSet', '主界面曝光框', '1', OPTS_SHOW, '界面是否启用曝光设置（打开光源页时读）。'),
                        fNum('ExposureTimeCoefficient', '曝光时间系数', '0.47', '相机曝光时间设置系数（浮点），默认 0.47。', { step: '0.001', min: 0 })
                    ]
                },
                {
                    id: 'dualsp',
                    navLabel: '双机分时',
                    title: '双机分时专用参数',
                    fields: [
                        fSel('IsUseNoPool', '双机装配模式', '1', [
                            { v: '0', t: '0 — 同步对 (IKap2 + Sp)' },
                            { v: '1', t: '1 — 异步对 (无内存池)' }
                        ], '仅双机分时程序启动时读取，改完需重启。'),
                        fSel('IKapCamera2Sp.isTopBrighterEnabled', '同步顶部亮暗', '0', OPTS_BOOL, '仅双机同步 IKapCamera2Sp 打开时读取。'),
                        fNum('IKapCamera2Sp.topBrighterThreshold', '同步亮暗阈值', '180', '0～255，默认 180，仅双机同步打开时读取。', { min: 0, max: 255 }),
                        fNum('IKapCamera2Sp.topBrighterRoiWidth', '同步 ROI 宽度', '1000', '默认 1000，仅双机同步打开时读取。', { min: 1 }),
                        fNum('IKapCamera2Sp.ThreadPoolSize', '同步线程数', '4', '仅双机同步第二路 initCamera 读取，改完需重启。', { min: 0 }),
                        fSel('EnableTopBrighter', '异步亮图在上', '1', OPTS_BOOL, '仅 IKapCamera2SpAsync 每帧读取。'),
                        fNum('CameraSplitDiffThreshold', '异步亮度差阈值', '10', '仅 IKapCamera2SpAsync 每帧读取，默认 10。', { min: 0 }),
                        fNum('CameraWorkerCount', '异步线程数', '5', '双机异步对构造时读取，默认 5，改完需重启。', { min: 0 })
                    ]
                },
                CALIB_GROUP
            ]
        },
        {
            id: 'ikap2_multi',
            shortLabel: '双面/四路 (81/82)',
            title: '双面/四路 (81/82)',
            summary: '适用于 bfsmDoubleside（双面双线，组 "0"=Line0、组 "1"=Line1）与 bfsmV1Cam4（四路拼接）。多组配置与 yoffset 对齐全部在本页完成。',
            deviceTypes: ['81', '82', '811'],
            supportsCachePreview: true,
            supportsJson: true,
            supportsYoffset: true,
            jsonFile: 'configs/ikapcamera2.json',
            showSplitJsonFields: false,
            defaultTab: 'preview',
            helpLink: '../v1-help.html#feature-ikapcamera2-params',
            steps: [
                '在「分组与拼接配置」点「加载 JSON」或「查询默认」（双面机无配置时可点「建双面 0/1 组」生成 Line0/Line1 模板）。',
                '核对各组序列号（user_name）、拼接方向、左右裁剪与翻转；点击左上相机列表可自动切到对应组。点「保存 JSON」会自动通知全部相机重读。',
                '切换到「图像预览」，在「Y 偏移行对齐」条选组调整各路 yoffset 并点「应用 yoffset 并预览」，通过调整前/当前拼接双图确认对齐。',
                '双面机如需校准两路检测 Y 差值，在左侧「Y坐标/报警」修改 DualCameraOffset（mm）；需要调整线程或内存池时在「性能/内存池」配置后重启。'
            ],
            groups: [
                {
                    id: 'driver',
                    navLabel: '驱动/基本',
                    title: '驱动 / 基本参数',
                    fields: [
                        fSel('CameraDeviceType', '相机设备类型', '82', [
                            { v: '82', t: '82 — IKapCamera2Crop' },
                            { v: '81', t: '81 — IKapCamera2' },
                            { v: '811', t: '811 — IKapCamera2Async' },
                            { v: '0', t: '0 — 不加载' }
                        ], '改完需重启程序才换驱动。bfsmDoubleside 生产选 82 或 81。'),
                        fSel('CameraAsyncMode', '异步模式 (仅81)', '0', [
                            { v: '0', t: '0 — 同步 IKapCamera2' },
                            { v: '1', t: '1 — 异步 IKapCamera2Async' }
                        ], '仅 bfsmV1 且类型为 81 时生效，改完需重启。'),
                        fSel('IsEnableExposureSet', '主界面曝光框', '1', OPTS_SHOW, '界面是否启用曝光设置（打开光源页时读）。'),
                        fNum('ExposureTimeCoefficient', '曝光时间系数', '0.47', '相机曝光时间设置系数（浮点），默认 0.47。', { step: '0.001', min: 0 })
                    ]
                },
                {
                    id: 'ytrigger',
                    navLabel: 'Y坐标/报警',
                    title: 'Y 坐标触发 / 报警自检',
                    fields: [
                        fNum('DualCameraOffset', '第二路 Y 偏移(mm)', '300', '双面/第二路检测或贴标相对编码器的 Y 偏移（毫米），默认 300。', { min: 0 }),
                        fNum('CameraTriggerTimeoutYMm', '触发超时 Y(mm)', '500', '相机无回调报警 Y 距离阈值（毫米），默认 500；每次自检读取，仅在验布中比较。', { min: 1 }),
                        fNum('IKapCameraTriggerSelfcheckIntervalMs', '触发自检间隔(ms)', '200', '触发自检定时器间隔（毫秒），默认 200；下次打开相机生效。', { min: 20 })
                    ]
                },
                {
                    id: 'perf',
                    navLabel: '性能/内存池',
                    title: '性能 / 内存池',
                    fields: [
                        fNum('IKapCamera2Crop.ThreadPoolSize', '四路/双面线程数', '8', '82 专用，0 为旧版同步；键不存在时用 max(4, CPU/3)，改完需重启。', { min: 0 }),
                        fNum('CameraWorkerCount', '异步线程数(81/811)', '5', '仅 IKapCamera2Async 构造时读取，默认 5，改完需重启。', { min: 1 }),
                        fNum('MemoryBufferPool.GlobalSizeGB', '内存池上限(GB)', '2', '全局内存池上限（GB），默认 2，改完需重启。', { min: 1 }),
                        fNum('MemoryBufferPool.poolBufferSize', '单尺寸缓存深度', '64', '单尺寸最大缓存深度，默认 64，改完需重启。', { min: 1 }),
                        fNum('ImageObjectPool.MaxPerKey', '图像对象池深度', '64', 'ImageObjectPool 每尺寸最大对象数，四路机缺省 64，改完需重启。', { min: 1 })
                    ]
                },
                CALIB_GROUP
            ]
        },
        {
            id: 'dalsa',
            shortLabel: 'DALSA 经典 (1)',
            title: 'DALSA 经典 (1)',
            summary: '最早期使用的线阵相机驱动，无专用 JSON 配置；自检定时器打开时固定 200 ms。',
            deviceTypes: ['1'],
            supportsCachePreview: true,
            supportsJson: false,
            supportsYoffset: false,
            jsonFile: '',
            showSplitJsonFields: false,
            defaultTab: 'preview',
            helpLink: '../v1-help.html#feature-camera-type-settings',
            steps: [
                '点击左上「打开全部」确认相机采帧正常（若硬件未开启曝光写入，曝光仅更新数据库记录）。',
                '切换到「图像预览」，点击「获取缓存图」或「实时最新图」检查成像。',
                '在左侧「基本/报警」按需设置触发超时 Y 阈值（mm）与双线第二路 Y 偏移（mm），随后在「X 分辨率标定」校准分辨率。'
            ],
            groups: [
                {
                    id: 'basic_alarm',
                    navLabel: '基本/报警',
                    title: '基本 / Y 偏移 / 报警',
                    fields: [
                        fSel('CameraDeviceType', '相机设备类型', '1', [
                            { v: '1', t: '1 — DALSA 线阵' },
                            { v: '0', t: '0 — 不加载' }
                        ], '改完需重启程序才换驱动。'),
                        fNum('CameraTriggerTimeoutYMm', '触发超时 Y(mm)', '500', '相机无回调报警 Y 距离阈值（毫米），默认 500。DALSA 固定 200 ms 自检，仅在验布中比较。', { min: 1 }),
                        fNum('DualCameraOffset', '第二路 Y 偏移(mm)', '300', 'DALSA 第二路发图时，检测队列和信号都减去该值，默认 300。', { min: 0 }),
                        fSel('IsEnableExposureSet', '主界面曝光框', '1', OPTS_SHOW, '界面是否启用曝光设置（打开光源页时读）。'),
                        fNum('ExposureTimeCoefficient', '曝光时间系数', '0.47', '相机曝光时间设置系数（浮点），默认 0.47。', { step: '0.001', min: 0 })
                    ]
                },
                CALIB_GROUP
            ]
        },
        {
            id: 'other',
            shortLabel: '其他 (海康/度申)',
            title: '其他 (海康/度申/虚拟)',
            summary: '按具体相机类型分组设置海康 4/41/42、度申 7 与虚拟 88，便于其他机型通过 ?profile=other&type=<类型码> 直接调用。',
            deviceTypes: ['4', '41', '42', '7', '88'],
            supportsCachePreview: true,
            supportsJson: 'hk2',
            supportsYoffset: 'hk2',
            jsonFile: 'configs/hkcam.json',
            showSplitJsonFields: false,
            defaultTab: 'preview',
            helpLink: '../v1-help.html#feature-camera-type-settings',
            steps: [
                '在左侧按具体相机类型选择分组（4 海康8K / 41 海康面阵 / 42 海康二代 / 7 度申线阵 / 88 虚拟模拟）。',
                '如需切换当前机器驱动，点击该分组首行的「设为 X」按钮，改完需重启程序生效。',
                '其他机型可直接带参数 ?profile=other&type=4|41|42|7|88 打开对应相机设置界面。'
            ],
            groups: [
                {
                    id: 'type4',
                    navLabel: '4 海康8K',
                    title: '4 海康8K (HKCAM)',
                    subType: '4',
                    subTitle: '4 海康8K (HKCAM)',
                    subSummary: '海康 8K 线阵相机（HKCAM）。合并顺序与镜像翻转走数据库键并下一帧生效；海康驱动不支持网页改曝光，且不启动触发超时自检。',
                    supportsJson: false,
                    supportsYoffset: false,
                    helpLink: '../v1-help.html#feature-camera-type-settings',
                    subSteps: [
                        '如需将当前机器设为海康8K，点击左侧首行「设为 4 (HKCAM)」，改完需重启程序生效。',
                        '在左侧调整左右合并顺序、相机0/1 翻转与第二路 Y 偏移(mm)，保存后下一帧生效。',
                        '海康驱动不支持网页修改曝光，曝光栏自动只读；请在右侧「图像预览」检查成像并按需标定分辨率。'
                    ],
                    fields: [
                        { kind: 'devtype', targetType: '4', label: '相机设备类型', btnText: '设为 4 (HKCAM)', remark: '相机设备类型设为 4 (HKCAM 海康8K)，改完需重启程序生效。' },
                        fSel('CameraMergeDirection', '左右合并顺序', '1', OPTS_MERGE, '用于 4 HKCAM，下一帧生效：0 不对调左右，1 对调左右。'),
                        fSel('CameraFlipX0', '相机0 水平翻转', '0', OPTS_BOOL, '相机0 镜像 X，下一帧生效。'),
                        fSel('CameraFlipY0', '相机0 垂直翻转', '0', OPTS_BOOL, '相机0 镜像 Y，下一帧生效。'),
                        fSel('CameraFlipX1', '相机1 水平翻转', '0', OPTS_BOOL, '相机1 镜像 X，下一帧生效。'),
                        fSel('CameraFlipY1', '相机1 垂直翻转', '0', OPTS_BOOL, '相机1 垂直翻转，下一帧生效。'),
                        fNum('DualCameraOffset', '第二路 Y 偏移(mm)', '300', '4 HKCAM 仅在信号上减该值（毫米），默认 300。', { min: 0 }),
                        fSel('IsEnableExposureSet', '主界面曝光框', '1', OPTS_SHOW, '界面是否启用曝光设置（打开光源页时读）。'),
                        fNum('ExposureTimeCoefficient', '曝光时间系数', '0.47', '相机曝光时间设置系数（浮点），默认 0.47。', { step: '0.001', min: 0 })
                    ]
                },
                {
                    id: 'type41',
                    navLabel: '41 海康面阵',
                    title: '41 海康面阵 (HKCamArea)',
                    subType: '41',
                    subTitle: '41 海康面阵 (HKCamArea)',
                    subSummary: '海康面阵相机（HKCamArea）。默认 StartGrabbing，无额外裁剪或 JSON 配置键，海康驱动曝光只读。',
                    supportsJson: false,
                    supportsYoffset: false,
                    helpLink: '../v1-help.html#feature-camera-type-settings',
                    subSteps: [
                        '如需将当前机器设为海康面阵，点击左侧首行「设为 41 (HKCamArea)」，改完需重启程序生效。',
                        '默认采用 StartGrabbing 采图，无额外数据库裁剪或 JSON 参数；主界面曝光框仅控制前端显隐。',
                        '在右侧「图像预览」查看实时最新图或设备缓存图，并按需执行 X/Y 分辨率标定。'
                    ],
                    fields: [
                        { kind: 'devtype', targetType: '41', label: '相机设备类型', btnText: '设为 41 (HKCamArea)', remark: '相机设备类型设为 41 (HKCamArea 海康面阵)，改完需重启程序生效。' },
                        fSel('IsEnableExposureSet', '主界面曝光框', '1', OPTS_SHOW, '界面是否启用曝光设置（打开光源页时读）。'),
                        fNum('ExposureTimeCoefficient', '曝光时间系数', '0.47', '相机曝光时间设置系数（浮点），默认 0.47。', { step: '0.001', min: 0 }),
                        fInfo('采集说明', '默认 StartGrabbing', '', '41 海康面阵无额外裁剪/JSON 键，海康驱动曝光只读且不启动触发超时自检。')
                    ]
                },
                {
                    id: 'type42',
                    navLabel: '42 海康二代',
                    title: '42 海康二代 (HkCamera2)',
                    subType: '42',
                    subTitle: '42 海康二代 (HkCamera2)',
                    subSummary: '海康二代相机（HkCamera2），使用 configs/hkcam.json 管理分组、裁剪、翻转与 Y 偏移行对齐；左侧性能参数改完需重启。',
                    supportsJson: true,
                    supportsYoffset: true,
                    helpLink: '../v1-help.html#feature-hkcamera2-params',
                    subSteps: [
                        '如需将当前机器设为海康二代，点击左侧首行「设为 42 (HkCamera2)」，改完需重启程序生效。',
                        '在右侧「分组与拼接配置」维护 configs/hkcam.json（序列号 user_name、翻转、左右裁剪、拼接方向）。',
                        '切换到「图像预览」，使用上方「Y 偏移行对齐」条调整各路 yoffset 并点「应用 yoffset 并预览」。',
                        '如需优化吞吐或排查耗时，在左侧调整线程池、性能日志与内存池/对象池上限后重启。'
                    ],
                    fields: [
                        { kind: 'devtype', targetType: '42', label: '相机设备类型', btnText: '设为 42 (HkCamera2)', remark: '相机设备类型设为 42 (HkCamera2 海康二代)，改完需重启程序生效。' },
                        fNum('HkCamera2.ThreadPoolSize', 'Hk2 异步线程数', '0', '0 表示同步拼接发布；改完需重启。', { min: 0 }),
                        fSel('HkCamera2.PerfLog', 'Hk2 性能日志', '1', OPTS_BOOL, '1=输出拼缝/回调耗时日志，改完需重启。'),
                        fNum('MemoryBufferPool.MaxGlobalSizeGB', '内存池上限(GB)', '4', '海康二代 init 读取，缺省 4，改完需重启。', { min: 1 }),
                        fNum('MemoryBufferPool.MaxPoolSizePerBuffer', '单尺寸缓存深度', '20', '海康二代缺省 20，改完需重启。', { min: 1 }),
                        fNum('ImageObjectPool.MaxPerKey', '图像对象池深度', '32', '海康二代缺省 32，改完需重启。', { min: 1 }),
                        fSel('IsEnableExposureSet', '主界面曝光框', '1', OPTS_SHOW, '界面是否启用曝光设置（打开光源页时读）。'),
                        fNum('ExposureTimeCoefficient', '曝光时间系数', '0.47', '相机曝光时间设置系数（浮点），默认 0.47。', { step: '0.001', min: 0 })
                    ]
                },
                {
                    id: 'type7',
                    navLabel: '7 度申线阵',
                    title: '7 度申线阵 (DVP)',
                    subType: '7',
                    subTitle: '7 度申线阵 (DVP)',
                    subSummary: '度申线阵相机（DVP）。合并顺序与镜像翻转与艾科一代共用数据库键并下一帧生效，不启动触发超时自检。',
                    supportsJson: false,
                    supportsYoffset: false,
                    helpLink: '../v1-help.html#feature-camera-type-settings',
                    subSteps: [
                        '如需将当前机器设为度申线阵，点击左侧首行「设为 7 (DVP)」，改完需重启程序生效。',
                        '在左侧调整左右合并顺序与相机0/1 水平/垂直翻转，保存后下一帧生效。',
                        '在右侧「图像预览」检查实时帧或缓存图，并在「X 分辨率标定」校准分辨率。'
                    ],
                    fields: [
                        { kind: 'devtype', targetType: '7', label: '相机设备类型', btnText: '设为 7 (DVP)', remark: '相机设备类型设为 7 (DVP 度申线阵)，改完需重启程序生效。' },
                        fSel('CameraMergeDirection', '左右合并顺序', '1', OPTS_MERGE, '用于 7 DVP（与艾科一代共用），下一帧生效。'),
                        fSel('CameraFlipX0', '相机0 水平翻转', '0', OPTS_BOOL, '用于 7 DVP，下一帧生效。'),
                        fSel('CameraFlipY0', '相机0 垂直翻转', '0', OPTS_BOOL, '用于 7 DVP，下一帧生效。'),
                        fSel('CameraFlipX1', '相机1 水平翻转', '0', OPTS_BOOL, '用于 7 DVP，下一帧生效。'),
                        fSel('CameraFlipY1', '相机1 垂直翻转', '0', OPTS_BOOL, '用于 7 DVP，下一帧生效。'),
                        fSel('IsEnableExposureSet', '主界面曝光框', '1', OPTS_SHOW, '界面是否启用曝光设置（打开光源页时读）。'),
                        fNum('ExposureTimeCoefficient', '曝光时间系数', '0.47', '相机曝光时间设置系数（浮点），默认 0.47。', { step: '0.001', min: 0 })
                    ]
                },
                {
                    id: 'type88',
                    navLabel: '88 虚拟模拟',
                    title: '88 虚拟模拟 (SimCamera)',
                    subType: '88',
                    subTitle: '88 虚拟模拟 (SimCamera)',
                    subSummary: '虚拟/离线模拟相机（SimCameraSp / DALSASimSp / SimCameraCrop）。用于无硬件联调与压测，改线程或帧尺寸需重启。',
                    supportsJson: false,
                    supportsYoffset: false,
                    helpLink: '../v1-help.html#feature-camera-type-settings',
                    subSteps: [
                        '如需将当前机器设为虚拟模拟相机，点击左侧首行「设为 88 (SimSp)」，改完需重启程序生效。',
                        '按需调整分时模拟线程、帧宽高、四路模拟间隔与第二路 Y 偏移；改线程与尺寸后需重启。',
                        '在右侧「图像预览」验证模拟出图与帧计数增长。'
                    ],
                    fields: [
                        { kind: 'devtype', targetType: '88', label: '相机设备类型', btnText: '设为 88 (SimSp)', remark: '相机设备类型设为 88 (SimCameraSp 虚拟模拟)，改完需重启程序生效。' },
                        fNum('IKapCamera2Sp.ThreadPoolSize', 'Sim 分时模拟线程', '4', '88 SimCameraSp 模拟线程启动时读取，大于 0 走异步回调。', { min: 0 }),
                        fNum('simOutputWidth', 'Sim 帧宽度(px)', '32768', 'DALSASimSp initCamera 读取，88 不读。', { min: 1 }),
                        fNum('simOutputHeight', 'Sim 帧高度(px)', '1000', 'DALSASimSp initCamera 读取，88 不读。', { min: 1 }),
                        fNum('SimCameraCrop.TriggerIntervalMs', '四路模拟间隔(ms)', '100', '仅四路离线测试 SimCameraCrop 读取，生产 82 不读。', { min: 10 }),
                        fNum('DualCameraOffset', '第二路 Y 偏移(mm)', '300', '虚拟模拟发图也读取，默认 300。', { min: 0 }),
                        fSel('Camera.YPosEstimateMode', 'Y 位置估计(模拟)', '1', OPTS_Y_MODE, '仅模拟等走到位置估计函数的相机读取，默认 1。')
                    ]
                },
                CALIB_GROUP
            ]
        }
    ];

    var MERGE_OPTS = [{ v: 0, t: '0 — 从左到右' }, { v: 1, t: '1 — 从右到左' }];
    var FLIP_OPTS = [{ v: 0, t: '0 关' }, { v: 1, t: '1 开' }];
    var SPLIT_MODE_JSON_OPTS = [{ v: 0, t: '0 — 对半' }, { v: 1, t: '1 — 奇偶' }];
    var SPLIT_ORDER_JSON_OPTS = [{ v: 0, t: '0 — 偶在前' }, { v: 1, t: '1 — 奇在前' }];
    var SIGNAL_JSON_OPTS = [
        { v: 0, t: '0 — even' }, { v: 1, t: '1 — odd/even' }, { v: 2, t: '2 — both' },
        { v: 10, t: '10 — even' }, { v: 11, t: '11 — odd' }
    ];

    var ENUM_DOCS = [
        { key: 'merge_direction', scope: '组', values: '0 从左到右；1 从右到左' },
        { key: 'user_name', scope: '相机', values: '序列号/用户名，须与硬件 SerialNumber 或 MVS 设备一致（改完需重启）' },
        { key: 'flipx / flipy', scope: '相机', values: '0 关闭；1 开启水平/垂直翻转' },
        { key: 'yoffset', scope: '相机', values: '整数，Y 方向行对齐偏移（像素/行）；正数上移，底部用上一帧补行' },
        { key: 'left_crop / right_crop', scope: '相机', values: '非负整数，左右侧裁剪像素；大于 0 或原 JSON 存在时自动写入' },
        { key: 'config_file', scope: '相机', values: '相机配置文件路径（如 .vlcf / .mfs）；非空或原 JSON 存在时自动写入' }
    ];

    var app = document.getElementById('dsApp');
    var shell = null;

    var activeProfileId = 'ikap';
    var activeGroupId = 'geometry';
    var currentDeviceType = '';
    var currentMachineProject = '';
    var cameraList = [];
    var cameraInfoByName = {};
    var rtStatusByName = {};
    var selectedCamera = '';

    var jsonModel = { groups: [], extra: {} };
    var activeJsonGroup = 0;
    var jsonDirty = false;
    var jsonMode = 'table';
    var loadedJsonForCam = '';

    var cachePrevUrl = '';
    var cacheCurrUrl = '';
    var realtimeUrl = '';
    var imgtempUrl = '';
    var autoTimer = null;

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function asInt(v, fallback) {
        var n = parseInt(v, 10);
        return isNaN(n) ? fallback : n;
    }

    function findProfile(id) {
        return PROFILES.find(function (p) { return p.id === id; }) || PROFILES[0];
    }

    function profileForDeviceOrMachine(devType, machineProject) {
        var dt = String(devType || '').trim();
        var mp = String(machineProject || '').trim();
        if (dt === '8') return 'ikap';
        if (dt === '888') return 'ikap2_sp';
        if (dt === '81' || dt === '82' || dt === '811') return 'ikap2_multi';
        if (dt === '1') return 'dalsa';
        if (dt === '4' || dt === '41' || dt === '42' || dt === '7' || dt === '88') return 'other';
        if (mp === '1' || mp === '11') return 'ikap2_sp';
        if (mp === '26' || mp === '12') return 'ikap2_multi';
        return 'ikap';
    }

    function resolveHashToProfile(hash) {
        if (!hash) return null;
        var m = hash.match(/^#type-(.+)$/);
        if (!m) return null;
        var t = m[1];
        if (t === '8') return 'ikap';
        if (t === '888') return 'ikap2_sp';
        if (t === '81' || t === '82' || t === '811') return 'ikap2_multi';
        if (t === '1') return 'dalsa';
        if (t === '4' || t === '41' || t === '42' || t === '7' || t === '88') return 'other';
        return null;
    }

    function isHk2Active() {
        var inf = cameraInfoByName[selectedCamera];
        var rt = rtStatusByName[selectedCamera];
        var typeStr = (rt && rt.type) || (inf && inf.type) || '';
        if (typeStr.indexOf('HkCamera2') === 0) return true;
        if (inf && String(inf.settingsJsonRelativePath || '').indexOf('hkcam.json') >= 0) return true;
        return currentDeviceType === '42';
    }

    function isIkap2Active() {
        var inf = cameraInfoByName[selectedCamera];
        var rt = rtStatusByName[selectedCamera];
        var typeStr = (rt && rt.type) || (inf && inf.type) || '';
        if (typeStr.indexOf('IKapCamera2') === 0) return true;
        if (inf && inf.supportsJsonSettings === true) return true;
        return currentDeviceType === '81' || currentDeviceType === '82' || currentDeviceType === '811' || currentDeviceType === '888';
    }

    function resolveOtherSubGroup(raw) {
        if (raw == null) return null;
        var s = String(raw).trim().replace(/^type/, '');
        if (['4', '41', '42', '7', '88'].indexOf(s) >= 0) return 'type' + s;
        return null;
    }

    function activeSubGroupDef(profile) {
        var p = profile || findProfile(activeProfileId);
        if (!p || p.id !== 'other') return null;
        var g = p.groups.find(function (x) { return x.id === activeGroupId; });
        return (g && g.subType) ? g : null;
    }

    function profileSupportsJson(profile) {
        var p = profile || findProfile(activeProfileId);
        if (p.supportsJson === 'hk2') {
            var sub = activeSubGroupDef(p);
            if (sub) return !!sub.supportsJson;
            return isHk2Active();
        }
        return p.supportsJson === true;
    }

    function profileSupportsYoffset(profile) {
        var p = profile || findProfile(activeProfileId);
        if (p.supportsYoffset === 'hk2') {
            var sub = activeSubGroupDef(p);
            if (sub) return !!sub.supportsYoffset;
            return isHk2Active();
        }
        return p.supportsYoffset === true;
    }

    function profileSupportsCachePreview(profile) {
        var p = profile || findProfile(activeProfileId);
        return p.supportsCachePreview !== false;
    }

    function cameraSupportsJsonNow() {
        if (selectedCamera) {
            var inf = cameraInfoByName[selectedCamera];
            if (inf && inf.type) {
                return inf.type.indexOf('IKapCamera2') === 0 || inf.type.indexOf('HkCamera2') === 0;
            }
        }
        return isIkap2Active() || isHk2Active();
    }

    function inferGroupIdFromCameraName(name) {
        if (!name) return '';
        var m = String(name).match(/(\d+)\s*$/);
        return m ? m[1] : '';
    }

    function groupDisplayLabel(group, idx) {
        var gid = String(group.id != null ? group.id : idx);
        var matchCam = cameraList.find(function (n) { return n === 'Line' + gid || inferGroupIdFromCameraName(n) === gid; });
        if (currentMachineProject === '26' || (matchCam && /^Line\d+$/i.test(matchCam))) {
            return '组 ' + gid + ' (Line' + gid + ')';
        }
        if (matchCam && cameraList.length > 1) {
            return '组 ' + gid + ' (' + matchCam + ')';
        }
        return '组 ' + gid;
    }

    function fieldInputId(groupId, key) {
        return 'f-' + groupId + '-' + key.replace(/\./g, '_');
    }

    function optHtml(options, value) {
        return (options || []).map(function (o) {
            var sel = String(o.v) === String(value) ? ' selected' : '';
            return '<option value="' + esc(o.v) + '"' + sel + '>' + esc(o.t) + '</option>';
        }).join('');
    }

    /* ── 独立直开兜底选择器（嵌入调试面板或指定 ?profile= 时隐藏） ── */
    function initStandaloneSelector(show) {
        var sel = document.getElementById('standaloneProfileSelect');
        if (!sel) return;
        sel.innerHTML = PROFILES.map(function (p) {
            return '<option value="' + esc(p.id) + '">' + esc(p.shortLabel) + '</option>';
        }).join('');
        sel.hidden = !show;
        sel.value = activeProfileId;
    }

    /* ── 左下分组参数渲染 ── */
    function renderGroupsAndKv() {
        var p = findProfile(activeProfileId);
        var nav = document.getElementById('typeGroups');
        var tbody = document.getElementById('kvBody');
        var groupIds = p.groups.map(function (g) { return g.id; });
        if (groupIds.indexOf(activeGroupId) < 0) {
            activeGroupId = p.groups[0].id;
        }

        nav.innerHTML = p.groups.map(function (g) {
            return '<button type="button" data-ds-group="' + esc(g.id) + '"' +
                (g.id === activeGroupId ? ' class="on"' : '') + '>' + esc(g.navLabel) + '</button>';
        }).join('');

        var rows = [];
        p.groups.forEach(function (g) {
            if (g.id === 'calib') {
                rows.push(
                    '<tr data-ds-kv="calib" data-dbkey="CameraPrecisionX" data-desc="X 方向分辨率（mm/px），标定或手动保存写入；小于 0.001 时接口旧值按 0.142。">' +
                    '<td class="k">X 分辨率(mm/px)</td><td><input id="kvPrecisionX" type="number" min="0.0001" step="0.000001"></td></tr>',
                    '<tr data-ds-kv="calib" data-dbkey="CameraPrecisionY" data-desc="Y 方向分辨率（mm/px），可从 X 分辨率同步写入。">' +
                    '<td class="k">Y 分辨率(mm/px)</td><td><input id="kvPrecisionY" type="number" min="0.0001" step="0.000001"></td></tr>'
                );
                return;
            }
            g.fields.forEach(function (f) {
                if (f.kind === 'info') {
                    rows.push(
                        '<tr data-ds-kv="' + esc(g.id) + '" data-dbkey="' + esc(f.dbKey) + '" data-desc="' + esc(f.desc) + '">' +
                        '<td class="k">' + esc(f.label) + '</td><td><span class="ro">' + esc(f.text) + '</span></td></tr>'
                    );
                    return;
                }
                if (f.kind === 'devtype') {
                    rows.push(
                        '<tr data-ds-kv="' + esc(g.id) + '" data-dbkey="CameraDeviceType" data-desc="' + esc(f.remark) + '">' +
                        '<td class="k">' + esc(f.label) + '</td>' +
                        '<td><div class="cam-devtype-ctl">' +
                        '<span class="cam-cur-devtype">当前 ' + esc(currentDeviceType || '—') + '</span>' +
                        '<button type="button" class="ds-btn compact" data-set-devtype="' + esc(f.targetType) + '" data-devtype-remark="' + esc(f.remark) + '">' + esc(f.btnText) + '</button>' +
                        '</div></td></tr>'
                    );
                    return;
                }
                var id = fieldInputId(g.id, f.key);
                var ctrl = '';
                if (f.kind === 'select') {
                    ctrl = '<select id="' + esc(id) + '" data-adv-key="' + esc(f.key) + '">' + optHtml(f.options, f.def) + '</select>';
                } else {
                    var min = f.min != null ? ' min="' + f.min + '"' : '';
                    var max = f.max != null ? ' max="' + f.max + '"' : '';
                    var step = f.step != null ? ' step="' + f.step + '"' : ' step="1"';
                    ctrl = '<input id="' + esc(id) + '" data-adv-key="' + esc(f.key) + '" type="number"' + min + max + step + ' value="' + esc(f.def) + '">';
                }
                rows.push(
                    '<tr data-ds-kv="' + esc(g.id) + '" data-dbkey="' + esc(f.key) + '" data-desc="' + esc(f.remark) + '">' +
                    '<td class="k">' + esc(f.label) + '</td><td>' + ctrl + '</td></tr>'
                );
            });
        });
        tbody.innerHTML = rows.join('');
        refreshDevtypeBadges();
    }

    function refreshDevtypeBadges() {
        var txt = '当前 ' + (currentDeviceType || '—');
        document.querySelectorAll('.cam-cur-devtype').forEach(function (el) {
            el.textContent = txt;
        });
        document.querySelectorAll('[data-set-devtype]').forEach(function (btn) {
            btn.classList.toggle('on', String(btn.getAttribute('data-set-devtype')) === String(currentDeviceType));
        });
    }

    function applyTabVisibility() {
        var p = findProfile(activeProfileId);
        var sub = activeSubGroupDef(p);
        var hasJson = profileSupportsJson(p);
        var hasYoff = profileSupportsYoffset(p);
        var hasCache = profileSupportsCachePreview(p);

        var titleEl = document.getElementById('profileTitle');
        if (titleEl) titleEl.textContent = (sub && sub.subTitle) || p.title;

        var tabGroupsBtn = document.getElementById('tabGroupsBtn');
        if (tabGroupsBtn) tabGroupsBtn.hidden = !hasJson;
        if (!hasJson && shell && tabGroupsBtn && tabGroupsBtn.classList.contains('on')) {
            shell.showTab('preview');
        }

        var btnCache = document.getElementById('btnPreviewCache');
        if (btnCache) btnCache.hidden = !hasCache;

        var btnRt = document.getElementById('btnPreviewRealtime');
        if (btnRt) {
            btnRt.classList.toggle('primary', !hasCache);
            btnRt.classList.toggle('ok', hasCache);
        }

        var yoffBar = document.getElementById('yoffsetBar');
        if (yoffBar) yoffBar.hidden = !hasYoff;

        var jsonFile = document.getElementById('jsonTargetFile');
        if (jsonFile) jsonFile.textContent = p.jsonFile || (isHk2Active() ? 'configs/hkcam.json' : 'configs/ikapcamera2.json');

        var cacheBox = document.getElementById('previewCacheBox');
        if (cacheBox) cacheBox.hidden = !hasCache;

        var beforeBox = document.getElementById('previewBeforeBox');
        if (beforeBox) beforeBox.hidden = !(hasCache && hasYoff);

        var cacheTitle = document.getElementById('previewCacheTitle');
        if (cacheTitle) cacheTitle.textContent = hasYoff ? '当前拼接（拼缝缓存图）' : '设备缓存图';

        var grid = document.getElementById('previewGrid');
        if (grid) {
            grid.classList.toggle('cols-1', !hasCache);
            grid.classList.toggle('cols-3', hasCache && hasYoff);
        }

        var enumSec = document.getElementById('enumSection');
        if (enumSec) enumSec.hidden = !hasJson;

        var dsBtn = document.getElementById('btnAddDoublesideGroups');
        if (dsBtn) dsBtn.hidden = !(p.id === 'ikap2_multi' && !jsonModel.groups.length);

        var hintEl = document.getElementById('groupHintText');
        if (hintEl) {
            hintEl.innerHTML = p.id === 'ikap2_multi'
                ? '双面机（<code class="ds-code">bfsmDoubleside</code>）组 <code class="ds-code">"0"</code> 对应 Line0、组 <code class="ds-code">"1"</code> 对应 Line1；点击左上相机列表可自动切换对应组。改动 <code class="ds-code">user_name</code> 需重启，其余保存后自动通知全部相机重读。'
                : '改动 <code class="ds-code">user_name</code> 需重启；翻转/裁剪/yoffset 保存后自动通知全部相机重读。';
        }
    }

    function renderNotes() {
        var p = findProfile(activeProfileId);
        var sub = activeSubGroupDef(p);
        var title = (sub && sub.subTitle) || p.title;
        var summary = (sub && sub.subSummary) || p.summary;
        var helpLink = (sub && sub.helpLink) || p.helpLink;
        var steps = (sub && sub.subSteps) || p.steps || [];

        document.getElementById('activeProfileTitle').textContent = title;
        document.getElementById('activeProfileSummary').textContent = summary;

        var linkBtns = [];
        if (helpLink) linkBtns.push('<a class="ds-btn compact" href="' + esc(helpLink) + '" target="_blank" rel="noopener">newhelp 文档</a>');
        if (profileSupportsJson(p)) {
            linkBtns.push('<button type="button" class="ds-btn primary compact" data-goto-tab="groups">分组与拼接配置</button>');
        }
        linkBtns.push('<button type="button" class="ds-btn compact" data-goto-tab="preview">图像预览</button>');
        document.getElementById('activeProfileLinks').innerHTML = linkBtns.join('');

        var stepsEl = document.getElementById('activeProfileSteps');
        if (stepsEl) {
            stepsEl.innerHTML = steps.map(function (s) {
                return '<li>' + esc(s) + '</li>';
            }).join('');
        }

        var enumBody = document.getElementById('enumBody');
        if (enumBody) {
            enumBody.innerHTML = ENUM_DOCS.map(function (r) {
                return '<tr><td><code class="ds-code">' + esc(r.key) + '</code></td><td>' + esc(r.scope) + '</td><td>' + esc(r.values) + '</td></tr>';
            }).join('');
        }
    }

    function selectProfile(profileId, opts) {
        opts = opts || {};
        var p = findProfile(profileId);
        activeProfileId = p.id;
        activeGroupId = opts.groupId || p.groups[0].id;

        var standaloneSel = document.getElementById('standaloneProfileSelect');
        if (standaloneSel && !standaloneSel.hidden) standaloneSel.value = p.id;

        renderGroupsAndKv();
        applyTabVisibility();
        renderNotes();
        if (profileSupportsJson(p)) {
            renderJsonGroupsEditor();
            renderYoffsetBar();
        }

        if (shell) {
            shell.showGroup(activeGroupId);
            var targetTab = opts.tab || p.defaultTab || 'preview';
            if (targetTab === 'groups' && !profileSupportsJson(p)) targetTab = 'preview';
            shell.showTab(targetTab);
        }

        if (!opts.skipUrl) {
            try {
                var u = new URL(window.location.href);
                u.searchParams.set('profile', p.id);
                history.replaceState(null, '', u.pathname + u.search);
            } catch (e) { /* ignore */ }
        }
    }

    /* ── 参数读写 ── */
    async function loadGroupFields(groupId) {
        if (groupId === 'calib') {
            return loadXResolutionCalibParams();
        }
        var p = findProfile(activeProfileId);
        var g = p.groups.find(function (x) { return x.id === groupId; });
        if (!g) return;
        var fields = g.fields.filter(function (f) { return f.kind !== 'info' && f.kind !== 'devtype' && f.key; });
        await Promise.all(fields.map(function (f) {
            var el = document.getElementById(fieldInputId(groupId, f.key));
            if (!el) return Promise.resolve();
            return DebugShell.getAdv(f.key).then(function (cfg) {
                var v = cfg && cfg.KeyValue != null && String(cfg.KeyValue) !== '' ? String(cfg.KeyValue) : String(f.def);
                el.value = v;
            }).catch(function () {});
        }));
    }

    async function saveGroupFields(groupId) {
        if (groupId === 'calib') {
            return saveXResolutionCalibParams(true);
        }
        var p = findProfile(activeProfileId);
        var g = p.groups.find(function (x) { return x.id === groupId; });
        if (!g) return;
        var fields = g.fields.filter(function (f) { return f.kind !== 'info' && f.kind !== 'devtype' && f.key; });
        if (!fields.length) {
            shell.log('当前分组无数据库参数可保存', 'info');
            return;
        }
        var savedType = null;
        for (var i = 0; i < fields.length; i++) {
            var f = fields[i];
            var el = document.getElementById(fieldInputId(groupId, f.key));
            if (!el) continue;
            var res = await DebugShell.setAdv(f.key, el.value, f.remark || f.label);
            if (!res || res.success === false) {
                throw new Error('保存失败：' + f.key);
            }
            if (f.key === 'CameraDeviceType') savedType = String(el.value).trim();
        }
        await DebugShell.reloadSettings();
        if (savedType !== null) {
            currentDeviceType = savedType;
            refreshDevtypeBadges();
            applyTabVisibility();
            renderNotes();
            updateConnSummary();
        }
        await loadGroupFields(groupId);
        shell.log('已保存「' + g.title + '」（' + fields.length + ' 项）', 'ok');
        DebugShell.toast('参数已保存');
    }

    async function loadStitchTransform() {
        var cfg = await DebugShell.getAdv('CameraStitchUseTransform').catch(function () { return null; });
        var raw = cfg && cfg.KeyValue != null ? String(cfg.KeyValue).trim() : '';
        if (raw === '0' || raw === '1') {
            var ySel = document.getElementById('yoffStitchSelect');
            if (ySel) ySel.value = raw;
        }
    }

    async function saveStitchTransform(val) {
        var res = await DebugShell.setAdv('CameraStitchUseTransform', val, '是否使用 yoffset 变换绘制图像');
        if (!res || res.success === false) throw new Error('保存 CameraStitchUseTransform 失败');
        await DebugShell.reloadSettings();
        shell.log('CameraStitchUseTransform=' + val + ' 已保存，下一帧拼接生效', 'ok');
        DebugShell.toast('已保存拼接绘制方式');
    }

    /* ── 相机树 / 状态 / 曝光 ── */
    function renderCamTree() {
        var tree = document.getElementById('camTree');
        if (!cameraList.length) {
            tree.innerHTML = '<div class="ds-tree-empty">当前无运行中相机（仍可编辑 DB / 导入 JSON）</div>';
            return;
        }
        tree.innerHTML =
            '<div class="ds-tree-group">' +
            '<div class="ds-tree-branch">运行中相机 (' + cameraList.length + ')</div>' +
            cameraList.map(function (name) {
                var inf = cameraInfoByName[name];
                var rt = rtStatusByName[name];
                var typ = (rt && rt.type) || (inf && inf.type) || '—';
                var hasFrame = !!(rt && (rt.isGrab || rt.connected));
                var dotCls = rt ? (hasFrame ? ' ok' : ' bad') : '';
                var on = name === selectedCamera;
                return '<button type="button" class="ds-tree-node' + (on ? ' on' : '') + '" data-cam-name="' + esc(name) + '" role="treeitem" aria-selected="' + (on ? 'true' : 'false') + '">' +
                    '<span class="ds-dot' + dotCls + '"></span>' +
                    '<span class="ds-tree-label">' + esc(name) + '</span>' +
                    '<span class="ds-tree-port">' + esc(typ) + '</span>' +
                    '</button>';
            }).join('') +
            '</div>';
    }

    function updateConnSummary() {
        var rt = rtStatusByName[selectedCamera];
        var inf = cameraInfoByName[selectedCamera];
        var parts = [];
        if (currentMachineProject) parts.push('MP=' + currentMachineProject);
        if (currentDeviceType) parts.push('Type=' + currentDeviceType);
        parts.push(cameraList.length ? (cameraList.length + ' 路在线') : '0 路在线');
        if (selectedCamera) {
            parts.push(selectedCamera + (rt && rt.type ? ' [' + rt.type + ']' : (inf && inf.type ? ' [' + inf.type + ']' : '')));
            if (rt) parts.push('帧 ' + (rt.frameCount || 0) + '/' + (rt.frameCount2 || 0));
        }
        var hasFrame = !!(rt && (rt.isGrab || rt.connected));
        var mode = !cameraList.length ? '' : (rt ? (hasFrame ? 'ok' : '') : 'ok');
        var stateText = !cameraList.length ? '无相机' : (rt ? (hasFrame ? '有帧' : '尚无帧') : (cameraList.length + ' 路在线'));
        shell.setConn(mode, stateText, parts.join(' · '));

        var expInput = document.getElementById('exposureInput');
        var expRange = document.getElementById('exposureRange');
        var btnExp = document.getElementById('btnSetExposure');
        var expHint = document.getElementById('exposureReadonlyTag');
        var canExp = !!(selectedCamera && (!rt || rt.canSetExposure !== false));
        if (btnExp) btnExp.disabled = !canExp;
        if (expRange) expRange.disabled = !canExp;
        if (expInput) expInput.disabled = !canExp;
        if (expHint) expHint.hidden = !selectedCamera || canExp;
        if (rt && rt.exposure != null && document.activeElement !== expInput && document.activeElement !== expRange) {
            expInput.value = rt.exposure;
            var ev = parseInt(rt.exposure, 10);
            if (!isNaN(ev)) expRange.value = String(Math.max(10, Math.min(20000, ev)));
        }
    }

    async function refreshCameraState() {
        var results = await Promise.all([
            fetch(API_CAM + '/list', { credentials: 'same-origin' }).catch(function () { return null; }),
            fetch(API_CAM + '/info', { credentials: 'same-origin' }).catch(function () { return null; }),
            fetch(API_RT_LIST, { credentials: 'same-origin' }).catch(function () { return null; })
        ]);
        cameraList = [];
        cameraInfoByName = {};
        rtStatusByName = {};
        if (results[0] && results[0].ok) {
            var arr = await results[0].json().catch(function () { return []; });
            if (Array.isArray(arr)) cameraList = arr;
        }
        if (results[1] && results[1].ok) {
            var infos = await results[1].json().catch(function () { return []; });
            if (Array.isArray(infos)) {
                infos.forEach(function (inf) {
                    if (inf && inf.name) cameraInfoByName[inf.name] = inf;
                });
            }
        }
        if (results[2] && results[2].ok) {
            var rtList = await results[2].json().catch(function () { return []; });
            if (Array.isArray(rtList)) {
                rtList.forEach(function (item) {
                    if (item && item.name) rtStatusByName[item.name] = item;
                });
            }
        }
        if (!selectedCamera || cameraList.indexOf(selectedCamera) < 0) {
            selectedCamera = cameraList[0] || '';
        }
        renderCamTree();
        applyTabVisibility();
        updateConnSummary();
        shell.setUpdated();
    }

    async function fetchInitConfig() {
        var res = await fetch(API_INIT_CFG, { credentials: 'same-origin' }).catch(function () { return null; });
        if (res && res.ok) {
            var j = await res.json().catch(function () { return null; });
            if (j) {
                if (j.CameraDeviceType != null) currentDeviceType = String(j.CameraDeviceType).trim();
                if (j.MachineProject != null) currentMachineProject = String(j.MachineProject).trim();
                return;
            }
        }
        var cfg = await DebugShell.getAdv('CameraDeviceType').catch(function () { return null; });
        if (cfg && cfg.KeyValue != null) currentDeviceType = String(cfg.KeyValue).trim();
    }

    async function setExposure() {
        if (!selectedCamera) throw new Error('请先选择相机');
        var us = parseInt(document.getElementById('exposureInput').value, 10);
        if (!us || us <= 0) throw new Error('曝光需大于 0');
        var q = new URLSearchParams({ camera_name: selectedCamera, exposure: String(us) });
        var res = await fetch(API_EXPOSURE + '?' + q.toString(), { credentials: 'same-origin' });
        if (!res.ok) throw new Error(await res.text());
        var body = await res.json();
        if (body && body.success === false) {
            shell.log('驱动未改曝光，ExposureTime 与 ExposureTime_' + selectedCamera + ' 仍写入 ' + us + '，读回 ' + (body.exposure != null ? body.exposure : '—'), 'err');
            DebugShell.toast('驱动未接受曝光');
            return;
        }
        shell.log('已下发曝光 ' + us + ' us（' + selectedCamera + '）', 'ok');
        DebugShell.toast('曝光已下发 ' + us + ' us');
        await refreshCameraState();
    }

    /* ── JSON 模型（兼容 ikapcamera2.json & hkcam.json，智能无损写回） ── */
    function isCameraObj(obj) {
        return obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, 'user_name');
    }

    function emptyCamera() {
        return {
            user_name: '', flipx: 0, flipy: 0, yoffset: 0,
            left_crop: 0, right_crop: 0, config_file: '',
            hadCrop: false, hadConfig: false, extra: {}
        };
    }

    function emptyGroup(id) {
        return {
            id: String(id), merge_direction: 0, cameras: [emptyCamera()],
            splitMode: { write: false, value: 0 },
            splitOrder: { write: false, value: 0 },
            signalEvent: { write: false, value: 2 },
            unknown: []
        };
    }

    function parseJsonDocument(doc) {
        var groups = [];
        var extra = {};
        if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
            throw new Error('JSON 根节点必须是对象');
        }
        Object.keys(doc).forEach(function (key) {
            var val = doc[key];
            if (!Array.isArray(val)) {
                extra[key] = val;
                return;
            }
            var group = emptyGroup(key);
            group.cameras = [];
            val.forEach(function (item) {
                if (!item || typeof item !== 'object' || Array.isArray(item)) {
                    group.unknown.push(item);
                    return;
                }
                if (Object.prototype.hasOwnProperty.call(item, 'merge_direction') && !isCameraObj(item)) {
                    group.merge_direction = asInt(item.merge_direction, 0);
                    return;
                }
                if (Object.prototype.hasOwnProperty.call(item, 'splitMode') && !isCameraObj(item)) {
                    group.splitMode = { write: true, value: asInt(item.splitMode, 0) };
                    return;
                }
                if (Object.prototype.hasOwnProperty.call(item, 'splitOrder') && !isCameraObj(item)) {
                    group.splitOrder = { write: true, value: asInt(item.splitOrder, 0) };
                    return;
                }
                if (Object.prototype.hasOwnProperty.call(item, 'signalEvent') && !isCameraObj(item)) {
                    group.signalEvent = { write: true, value: asInt(item.signalEvent, 2) };
                    return;
                }
                if (isCameraObj(item)) {
                    var extraKeys = {};
                    Object.keys(item).forEach(function (k) {
                        if (['user_name', 'flipx', 'flipy', 'yoffset', 'left_crop', 'right_crop', 'config_file'].indexOf(k) < 0) {
                            extraKeys[k] = item[k];
                        }
                    });
                    var flipNum = function (raw) {
                        if (typeof raw === 'boolean') return raw ? 1 : 0;
                        return asInt(raw, 0) ? 1 : 0;
                    };
                    group.cameras.push({
                        user_name: item.user_name == null ? '' : String(item.user_name),
                        flipx: flipNum(item.flipx),
                        flipy: flipNum(item.flipy),
                        yoffset: asInt(item.yoffset, 0),
                        left_crop: asInt(item.left_crop, 0),
                        right_crop: asInt(item.right_crop, 0),
                        config_file: item.config_file == null ? '' : String(item.config_file),
                        hadCrop: Object.prototype.hasOwnProperty.call(item, 'left_crop') || Object.prototype.hasOwnProperty.call(item, 'right_crop'),
                        hadConfig: Object.prototype.hasOwnProperty.call(item, 'config_file'),
                        extra: extraKeys
                    });
                    return;
                }
                group.unknown.push(item);
            });
            groups.push(group);
        });
        return { groups: groups, extra: extra };
    }

    function groupToArray(group) {
        var arr = [{ merge_direction: asInt(group.merge_direction, 0) }];
        group.cameras.forEach(function (cam) {
            var obj = Object.assign({}, cam.extra || {});
            obj.user_name = cam.user_name || '';
            obj.flipx = cam.flipx ? 1 : 0;
            obj.flipy = cam.flipy ? 1 : 0;
            obj.yoffset = asInt(cam.yoffset, 0);
            var cfg = String(cam.config_file || '').trim();
            if (cam.hadConfig || cfg !== '') {
                obj.config_file = cfg;
            }
            var lc = Math.max(0, asInt(cam.left_crop, 0));
            var rc = Math.max(0, asInt(cam.right_crop, 0));
            if (cam.hadCrop || lc > 0 || rc > 0) {
                obj.left_crop = lc;
                obj.right_crop = rc;
            }
            arr.push(obj);
        });
        if (group.splitMode.write) arr.push({ splitMode: asInt(group.splitMode.value, 0) });
        if (group.splitOrder.write) arr.push({ splitOrder: asInt(group.splitOrder.value, 0) });
        if (group.signalEvent.write) arr.push({ signalEvent: asInt(group.signalEvent.value, 2) });
        (group.unknown || []).forEach(function (item) { arr.push(item); });
        return arr;
    }

    function modelToDocument() {
        var doc = Object.assign({}, jsonModel.extra || {});
        jsonModel.groups.forEach(function (group) {
            doc[String(group.id)] = groupToArray(group);
        });
        return doc;
    }

    function syncJsonTextFromModel() {
        var ta = document.getElementById('jsonText');
        if (ta) ta.value = JSON.stringify(modelToDocument(), null, 4);
        jsonDirty = false;
    }

    function readGroupForm() {
        var root = document.getElementById('groupEditor');
        var group = jsonModel.groups[activeJsonGroup];
        if (!group || !root || !root.querySelector('[data-merge]')) return;
        group.id = root.querySelector('[data-group-id]').value.trim() || group.id;
        group.merge_direction = asInt(root.querySelector('[data-merge]').value, 0);
        var sm = root.querySelector('[data-split-mode]');
        if (sm) {
            group.splitMode.write = root.querySelector('[data-write-split-mode]').checked;
            group.splitMode.value = asInt(sm.value, 0);
            group.splitOrder.write = root.querySelector('[data-write-split-order]').checked;
            group.splitOrder.value = asInt(root.querySelector('[data-split-order]').value, 0);
            group.signalEvent.write = root.querySelector('[data-write-signal]').checked;
            group.signalEvent.value = asInt(root.querySelector('[data-signal]').value, 2);
        }
        root.querySelectorAll('tr[data-cam]').forEach(function (row) {
            var i = Number(row.getAttribute('data-cam'));
            var cam = group.cameras[i];
            if (!cam) return;
            cam.user_name = row.querySelector('[data-user]').value.trim();
            cam.flipx = asInt(row.querySelector('[data-flipx]').value, 0);
            cam.flipy = asInt(row.querySelector('[data-flipy]').value, 0);
            cam.yoffset = asInt(row.querySelector('[data-yoffset]').value, 0);
            cam.left_crop = Math.max(0, asInt(row.querySelector('[data-left]').value, 0));
            cam.right_crop = Math.max(0, asInt(row.querySelector('[data-right]').value, 0));
            cam.config_file = row.querySelector('[data-config]').value.trim();
        });
    }

    function renderJsonGroupsEditor() {
        var tabs = document.getElementById('groupTabs');
        var editor = document.getElementById('groupEditor');
        if (!tabs || !editor) return;

        var p = findProfile(activeProfileId);
        var showSplit = !!p.showSplitJsonFields;

        var dsBtn = document.getElementById('btnAddDoublesideGroups');
        if (dsBtn) dsBtn.hidden = !(p.id === 'ikap2_multi' && !jsonModel.groups.length);

        if (!jsonModel.groups.length) {
            tabs.innerHTML = '';
            editor.innerHTML = '<div class="cam-empty-box">尚未加载相机分组。点击上方「加载 JSON」或「查询默认」' +
                (p.id === 'ikap2_multi' ? '，双面机也可直接点「建双面 0/1 组」生成 Line0 / Line1 模板。' : '，也可点「+ 添加组」手动建立。') +
                '</div>';
            syncJsonTextFromModel();
            renderYoffsetBar();
            return;
        }
        if (activeJsonGroup >= jsonModel.groups.length) activeJsonGroup = 0;

        tabs.innerHTML = jsonModel.groups.map(function (g, i) {
            return '<button type="button" class="ds-btn compact' + (i === activeJsonGroup ? ' on' : '') +
                '" data-jgroup-tab="' + i + '">' + esc(groupDisplayLabel(g, i)) +
                ' <span class="cam-tab-cnt">· ' + g.cameras.length + '路</span></button>';
        }).join('');

        var g = jsonModel.groups[activeJsonGroup];
        var rowsHtml = g.cameras.map(function (cam, i) {
            return '<tr data-cam="' + i + '">' +
                '<td class="ds-mono">' + (i + 1) + '</td>' +
                '<td><input data-user type="text" value="' + esc(cam.user_name) + '" placeholder="SerialNumber"></td>' +
                '<td><select data-flipx>' + optHtml(FLIP_OPTS, cam.flipx) + '</select></td>' +
                '<td><select data-flipy>' + optHtml(FLIP_OPTS, cam.flipy) + '</select></td>' +
                '<td><input data-yoffset type="number" step="1" value="' + cam.yoffset + '"></td>' +
                '<td><input data-left type="number" min="0" step="1" value="' + cam.left_crop + '"></td>' +
                '<td><input data-right type="number" min="0" step="1" value="' + cam.right_crop + '"></td>' +
                '<td><input data-config type="text" value="' + esc(cam.config_file) + '" placeholder="可选路径"></td>' +
                '<td><div class="ds-actions" style="flex-wrap:nowrap;gap:3px;">' +
                '<button type="button" class="ds-btn compact cam-row-btn" data-up="' + i + '" title="上移">↑</button>' +
                '<button type="button" class="ds-btn compact cam-row-btn" data-down="' + i + '" title="下移">↓</button>' +
                '<button type="button" class="ds-btn danger compact cam-row-btn" data-del="' + i + '" title="删除">删</button>' +
                '</div></td></tr>';
        }).join('');

        var splitHtml = showSplit
            ? '<details class="cam-split-fold"' + ((g.splitMode.write || g.splitOrder.write || g.signalEvent.write) ? ' open' : '') + '>' +
              '<summary>组级分时 JSON 降级项（正常采图读数据库键，通常无需勾选写入）</summary>' +
              '<div class="cam-group-head" style="margin-top:6px;">' +
              '<div class="cam-group-field"><label>splitMode</label><select data-split-mode>' + optHtml(SPLIT_MODE_JSON_OPTS, g.splitMode.value) + '</select>' +
              '<label class="cam-check"><input data-write-split-mode type="checkbox"' + (g.splitMode.write ? ' checked' : '') + '>写入 JSON</label></div>' +
              '<div class="cam-group-field"><label>splitOrder</label><select data-split-order>' + optHtml(SPLIT_ORDER_JSON_OPTS, g.splitOrder.value) + '</select>' +
              '<label class="cam-check"><input data-write-split-order type="checkbox"' + (g.splitOrder.write ? ' checked' : '') + '>写入 JSON</label></div>' +
              '<div class="cam-group-field"><label>signalEvent</label><select data-signal>' + optHtml(SIGNAL_JSON_OPTS, g.signalEvent.value) + '</select>' +
              '<label class="cam-check"><input data-write-signal type="checkbox"' + (g.signalEvent.write ? ' checked' : '') + '>写入 JSON</label></div>' +
              '</div></details>'
            : '';

        editor.innerHTML =
            '<div class="cam-group-head">' +
            '<div class="cam-group-field"><label>组 ID</label><input data-group-id type="text" value="' + esc(g.id) + '"></div>' +
            '<div class="cam-group-field"><label>组内拼接顺序 (merge_direction)</label><select data-merge>' + optHtml(MERGE_OPTS, g.merge_direction) + '</select></div>' +
            '<div class="cam-group-field" style="justify-content:flex-end;">' +
            '<div class="ds-actions"><button type="button" class="ds-btn compact" id="btnAddCam">+ 添加相机</button></div>' +
            '</div>' +
            '</div>' +
            splitHtml +
            '<div class="ds-table-wrap"><table class="ds-table cam-table"><thead><tr>' +
            '<th>#</th><th>序列号 (user_name)</th><th>水平翻转</th><th>垂直翻转</th><th>Y 偏移(行)</th>' +
            '<th>左裁剪</th><th>右裁剪</th><th>配置文件</th><th>操作</th>' +
            '</tr></thead><tbody>' + rowsHtml + '</tbody></table></div>';

        syncJsonTextFromModel();
        renderYoffsetBar();
    }

    function renderYoffsetBar() {
        var wrap = document.getElementById('yoffInputs');
        var groupSel = document.getElementById('yoffGroupSelect');
        if (!wrap || !groupSel) return;

        if (!jsonModel.groups.length) {
            groupSel.innerHTML = '<option value="">无组</option>';
            wrap.innerHTML = '<span class="ds-hint" style="margin:0;">请先在「分组与拼接配置」加载 JSON</span>';
            return;
        }
        if (activeJsonGroup >= jsonModel.groups.length) activeJsonGroup = 0;
        groupSel.innerHTML = jsonModel.groups.map(function (g, i) {
            return '<option value="' + i + '"' + (i === activeJsonGroup ? ' selected' : '') + '>' + esc(groupDisplayLabel(g, i)) + '</option>';
        }).join('');

        var g = jsonModel.groups[activeJsonGroup];
        if (!g.cameras.length) {
            wrap.innerHTML = '<span class="ds-hint" style="margin:0;">当前组无相机条目</span>';
            return;
        }
        wrap.innerHTML = g.cameras.map(function (cam, i) {
            var label = cam.user_name || ('#' + (i + 1));
            return '<label class="cam-yoff-item" title="' + esc(label) + '">' +
                '<span>' + esc(label) + '</span>' +
                '<input type="number" step="1" data-yoff-cam="' + i + '" value="' + asInt(cam.yoffset, 0) + '">' +
                '</label>';
        }).join('');
    }

    function setJsonMode(mode) {
        jsonMode = mode === 'raw' ? 'raw' : 'table';
        document.getElementById('jsonTableWrap').hidden = jsonMode !== 'table';
        document.getElementById('jsonRawWrap').hidden = jsonMode !== 'raw';
        document.getElementById('btnJsonModeTable').classList.toggle('on', jsonMode === 'table');
        document.getElementById('btnJsonModeRaw').classList.toggle('on', jsonMode === 'raw');
        if (jsonMode === 'raw' && !jsonDirty) {
            readGroupForm();
            syncJsonTextFromModel();
        }
    }

    function matchJsonGroupForSelectedCamera() {
        if (!selectedCamera || !jsonModel.groups.length) return;
        var gid = inferGroupIdFromCameraName(selectedCamera);
        if (!gid) return;
        var idx = jsonModel.groups.findIndex(function (g) { return String(g.id) === gid; });
        if (idx >= 0 && idx !== activeJsonGroup) {
            readGroupForm();
            activeJsonGroup = idx;
            renderJsonGroupsEditor();
        }
    }

    async function loadSettings(silent) {
        if (!selectedCamera) {
            if (!silent) shell.log('请先在左上角选择相机，或直接导入本地 JSON', 'info');
            return;
        }
        if (!cameraSupportsJsonNow()) {
            if (!silent) shell.log('当前运行相机类型不使用 JSON 配置', 'info');
            return;
        }
        var res = await fetch(API_CAM + '/settings?camera_name=' + encodeURIComponent(selectedCamera), { credentials: 'same-origin' });
        if (!res.ok) throw new Error(await res.text());
        var doc = await res.json();
        jsonModel = parseJsonDocument(doc);
        loadedJsonForCam = selectedCamera;
        var gid = inferGroupIdFromCameraName(selectedCamera);
        var matchIdx = gid ? jsonModel.groups.findIndex(function (g) { return String(g.id) === gid; }) : -1;
        activeJsonGroup = matchIdx >= 0 ? matchIdx : 0;
        renderJsonGroupsEditor();
        shell.setUpdated();
        shell.log('已加载 ' + selectedCamera + ' 的 JSON 配置（' + jsonModel.groups.length + ' 组）', 'ok');
    }

    async function loadDefaultSettings() {
        if (!selectedCamera) throw new Error('请先选择相机');
        var res = await fetch(API_CAM + '/settings/default?camera_name=' + encodeURIComponent(selectedCamera), { credentials: 'same-origin' });
        if (!res.ok) throw new Error(await res.text());
        var defaults = await res.json();
        if (!defaults || typeof defaults !== 'object' || Array.isArray(defaults) || !Object.keys(defaults).length) {
            throw new Error('未生成到默认参数（可能尚未探测到相机）');
        }
        readGroupForm();
        var merged = modelToDocument();
        Object.keys(defaults).forEach(function (k) { merged[k] = defaults[k]; });
        jsonModel = parseJsonDocument(merged);
        var defaultKeys = Object.keys(defaults).filter(function (k) { return Array.isArray(defaults[k]); });
        activeJsonGroup = 0;
        for (var i = 0; i < jsonModel.groups.length; i++) {
            if (defaultKeys.indexOf(String(jsonModel.groups[i].id)) >= 0) {
                activeJsonGroup = i;
                break;
            }
        }
        renderJsonGroupsEditor();
        shell.showTab('groups');
        shell.log('已按探测相机生成默认参数（组 ' + defaultKeys.join(',') + '，未写盘，确认后点「保存 JSON」）', 'ok');
        DebugShell.toast('已填入默认参数');
    }

    async function saveSettings() {
        if (!selectedCamera) throw new Error('请先选择相机');
        if (!cameraSupportsJsonNow()) throw new Error('当前运行相机不支持写入 JSON 配置');
        if (jsonDirty) {
            throw new Error('JSON 源码已修改但未应用到表单，请先点「JSON 应用到表单」');
        }
        readGroupForm();
        var ids = jsonModel.groups.map(function (g) { return g.id; });
        if (new Set(ids).size !== ids.length) throw new Error('组 ID 不能重复');
        for (var gi = 0; gi < jsonModel.groups.length; gi++) {
            var cams = jsonModel.groups[gi].cameras;
            for (var ci = 0; ci < cams.length; ci++) {
                if (!cams[ci].user_name) throw new Error('组 ' + jsonModel.groups[gi].id + ' 第 ' + (ci + 1) + ' 路缺少序列号 (user_name)');
            }
        }
        syncJsonTextFromModel();
        var doc = modelToDocument();
        if (!Object.keys(doc).length) throw new Error('配置为空，已取消保存');
        var res = await fetch(API_CAM + '/settings/set?camera_name=' + encodeURIComponent(selectedCamera), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ settings: doc })
        });
        if (!res.ok) throw new Error(await res.text());
        if (cameraList.length > 1) {
            await fetch(API_CAM + '/refreshsettings', { method: 'POST', credentials: 'same-origin' }).catch(function () {});
        }
        shell.log('已保存 JSON 配置' + (cameraList.length > 1 ? '并通知全部 ' + cameraList.length + ' 路相机重读' : '') + '（改序列号需重启）', 'ok');
        DebugShell.toast('JSON 已保存');
    }

    async function refreshSettings() {
        var res = await fetch(API_CAM + '/refreshsettings', { method: 'POST', credentials: 'same-origin' });
        if (!res.ok) throw new Error(await res.text());
        if (selectedCamera && cameraSupportsJsonNow()) {
            await loadSettings(true);
        }
        shell.log('已通知全部已装配相机刷新设置', 'ok');
        DebugShell.toast('已刷新设置');
    }

    function downloadJson() {
        readGroupForm();
        syncJsonTextFromModel();
        var filename = isHk2Active() ? 'hkcam.json' : 'ikapcamera2.json';
        var blob = new Blob([document.getElementById('jsonText').value], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
        shell.log('已导出 ' + filename, 'ok');
    }

    /* ── 图像预览 ── */
    function showFullscreen(url) {
        document.getElementById('fullscreenImage').src = url;
        document.getElementById('fullscreenOverlay').classList.add('active');
    }

    function setPreviewFrame(el, url, emptyText) {
        if (!el) return;
        if (!url) {
            el.innerHTML = '<div class="cam-placeholder">' + esc(emptyText || '无图') + '</div>';
            return;
        }
        el.innerHTML = '';
        var img = document.createElement('img');
        img.src = url;
        img.alt = 'preview';
        img.addEventListener('click', function () { showFullscreen(url); });
        el.appendChild(img);
    }

    async function fetchCacheImage(switchTab) {
        if (!selectedCamera) throw new Error('请先在左上角选择相机');
        var res = await fetch(API_CAM + '/getcurrentimage?camera_name=' + encodeURIComponent(selectedCamera), { credentials: 'same-origin' });
        if (!res.ok) throw new Error((await res.text()) || '获取缓存图失败');
        var ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.indexOf('image/') < 0) throw new Error((await res.text()) || '返回不是图片');
        var blob = await res.blob();
        var nextUrl = URL.createObjectURL(blob);

        var beforeUrl = cacheCurrUrl || nextUrl;
        setPreviewFrame(document.getElementById('previewBefore'), beforeUrl, '尚无上次预览');
        setPreviewFrame(document.getElementById('previewCache'), nextUrl, '');
        if (cachePrevUrl && cachePrevUrl !== cacheCurrUrl) {
            URL.revokeObjectURL(cachePrevUrl);
        }
        cachePrevUrl = cacheCurrUrl || nextUrl;
        cacheCurrUrl = nextUrl;

        if (switchTab !== false) shell.showTab('preview');
        shell.setUpdated();
        shell.log('已获取 ' + selectedCamera + ' 的缓存拼接图', 'ok');
    }

    async function fetchRealtimeImage(switchTab) {
        var res = await fetch(API_REALTIME + '?_=' + Date.now(), { credentials: 'same-origin' });
        if (!res.ok) throw new Error('获取实时图失败');
        var ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.indexOf('image/') < 0) throw new Error('实时接口未返回图片');
        var blob = await res.blob();
        if (realtimeUrl) URL.revokeObjectURL(realtimeUrl);
        realtimeUrl = URL.createObjectURL(blob);
        setPreviewFrame(document.getElementById('previewRealtime'), realtimeUrl, '');
        if (switchTab !== false) shell.showTab('preview');
        shell.setUpdated();
        shell.log('已刷新实时最新原始帧', 'ok');
    }

    async function fetchImgtempImage() {
        if (!selectedCamera) throw new Error('请先选择相机');
        var res = await fetch(API_IMGTEMP + '?camera_name=' + encodeURIComponent(selectedCamera) + '&t=' + Date.now(), { credentials: 'same-origin' });
        if (!res.ok) throw new Error('没有落盘图或文件不存在');
        var blob = await res.blob();
        if (imgtempUrl) URL.revokeObjectURL(imgtempUrl);
        imgtempUrl = URL.createObjectURL(blob);
        setPreviewFrame(document.getElementById('previewRealtime'), imgtempUrl, '');
        shell.showTab('preview');
        shell.setUpdated();
        shell.log('已加载 ' + selectedCamera + ' 最近落盘图', 'ok');
    }

    async function applyYoffsetAndPreview() {
        if (!selectedCamera) throw new Error('请先选择相机');
        if (!jsonModel.groups.length) await loadSettings(true);
        var g = jsonModel.groups[activeJsonGroup];
        if (!g) throw new Error('没有可写入的相机组');
        document.querySelectorAll('#yoffInputs input[data-yoff-cam]').forEach(function (inp) {
            var idx = Number(inp.getAttribute('data-yoff-cam'));
            if (!g.cameras[idx]) return;
            var val = asInt(inp.value, 0);
            g.cameras[idx].yoffset = val;
            inp.value = String(val);
            var rowInp = document.querySelector('#groupEditor tr[data-cam="' + idx + '"] [data-yoffset]');
            if (rowInp) rowInp.value = String(val);
        });
        syncJsonTextFromModel();
        await saveSettings();
        await new Promise(function (resolve) { setTimeout(resolve, 250); });
        await fetchCacheImage(true);
    }

    /* ── X / Y 分辨率标定 ── */
    function setCalibMsg(id, text, ok) {
        var el = document.getElementById(id);
        if (!el) return;
        el.textContent = text || '';
        el.className = 'ds-msg' + (text ? (ok ? ' ok' : ' err') : '');
    }

    async function loadXResolutionCalibParams() {
        var pair = await Promise.all([
            DebugShell.getAdv('CameraPrecisionX').catch(function () { return null; }),
            DebugShell.getAdv('CameraPrecisionY').catch(function () { return null; })
        ]);
        var xv = pair[0] && pair[0].KeyValue != null ? String(pair[0].KeyValue) : '0.142';
        var yv = pair[1] && pair[1].KeyValue != null ? String(pair[1].KeyValue) : '0.142';
        document.getElementById('xr-CameraPrecisionX').value = xv;
        document.getElementById('xr-CameraPrecisionY').value = yv;
        var kx = document.getElementById('kvPrecisionX');
        var ky = document.getElementById('kvPrecisionY');
        if (kx) kx.value = xv;
        if (ky) ky.value = yv;
        setCalibMsg('xr-calib-params-msg', '', true);
    }

    function previewXResolutionCalib() {
        var clothEl = document.getElementById('xr-clothwidth');
        var pixelEl = document.getElementById('xr-pixelwidth');
        var cloth = parseFloat(clothEl.value);
        var pixel = parseInt(pixelEl.value, 10);
        if (!clothEl.value.trim() || !pixelEl.value.trim()) {
            setCalibMsg('xr-calib-action-msg', '本地预览需同时填写「实际幅宽」与「布边像素宽」；留空项请直接点「执行 X 分辨率标定」', false);
            return;
        }
        if (!isFinite(cloth) || cloth <= 0) { setCalibMsg('xr-calib-action-msg', '实际幅宽无效', false); return; }
        if (!isFinite(pixel) || pixel <= 0) { setCalibMsg('xr-calib-action-msg', '布边像素宽无效', false); return; }
        var val = Math.round((cloth / pixel) * 1000000) / 1000000;
        document.getElementById('xr-calc-preview').value = String(val);
        setCalibMsg('xr-calib-action-msg', '预览（未写入）：' + cloth + ' ÷ ' + pixel + ' = ' + val + ' mm/px', true);
    }

    function runXResolutionCalib() {
        var cloth = document.getElementById('xr-clothwidth').value.trim();
        var pixel = document.getElementById('xr-pixelwidth').value.trim();
        var params = new URLSearchParams();
        if (cloth) params.set('clothwidth', cloth);
        if (pixel) params.set('pixelwidth', pixel);
        var url = API_XRES_CALIB + (params.toString() ? '?' + params.toString() : '');
        setCalibMsg('xr-calib-action-msg', '正在执行标定并写入…', true);
        fetch(url, { credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (data && data.success) {
                    var text = '标定成功：' + (data.oldxresolution || '?') + ' → ' + (data.xresolution || '?') + ' mm/px';
                    setCalibMsg('xr-calib-action-msg', text, true);
                    shell.log(text, 'ok');
                    document.getElementById('xr-calc-preview').value = data.xresolution || '';
                    if (data.pixelwidth != null) document.getElementById('xr-pixelwidth').value = String(Math.round(data.pixelwidth));
                    if (data.clothwidth != null) document.getElementById('xr-clothwidth').value = String(data.clothwidth);
                    return loadXResolutionCalibParams();
                }
                var err = '标定失败：' + (data && data.error ? data.error : '未知错误');
                setCalibMsg('xr-calib-action-msg', err, false);
                shell.log(err, 'err');
            })
            .catch(function () {
                setCalibMsg('xr-calib-action-msg', '标定请求失败', false);
                shell.log('X 分辨率标定请求失败', 'err');
            });
    }

    async function saveXResolutionCalibParams(fromKv) {
        var xEl = document.getElementById(fromKv ? 'kvPrecisionX' : 'xr-CameraPrecisionX');
        var yEl = document.getElementById(fromKv ? 'kvPrecisionY' : 'xr-CameraPrecisionY');
        if (!xEl || !yEl) return;
        var xVal = parseFloat(xEl.value);
        var yVal = parseFloat(yEl.value);
        if (!xEl.value.trim() || !isFinite(xVal) || xVal <= 0) {
            if (!fromKv) setCalibMsg('xr-calib-params-msg', 'X 分辨率无效', false);
            throw new Error('X 分辨率无效');
        }
        if (!yEl.value.trim() || !isFinite(yVal) || yVal <= 0) {
            if (!fromKv) setCalibMsg('xr-calib-params-msg', 'Y 分辨率无效', false);
            throw new Error('Y 分辨率无效');
        }
        if (!fromKv) setCalibMsg('xr-calib-params-msg', '正在保存…', true);
        var rx = await DebugShell.setAdv('CameraPrecisionX', xEl.value, 'X分辨率 mm/px');
        if (!rx || rx.success === false) throw new Error('保存 CameraPrecisionX 失败');
        var ry = await DebugShell.setAdv('CameraPrecisionY', yEl.value, 'Y分辨率 mm/px');
        if (!ry || ry.success === false) throw new Error('保存 CameraPrecisionY 失败');
        await DebugShell.reloadSettings();
        await loadXResolutionCalibParams();
        if (!fromKv) setCalibMsg('xr-calib-params-msg', '保存成功', true);
        shell.log('已保存分辨率 X=' + xEl.value + ' Y=' + yEl.value, 'ok');
        DebugShell.toast('分辨率已保存');
    }

    /* ── 事件绑定与启动 ── */
    function bindEvents() {
        var standaloneSel = document.getElementById('standaloneProfileSelect');
        if (standaloneSel) {
            standaloneSel.addEventListener('change', function () {
                selectProfile(this.value);
                if (profileSupportsJson() && selectedCamera && cameraSupportsJsonNow() && loadedJsonForCam !== selectedCamera) {
                    loadSettings(true).catch(function () {});
                }
            });
        }

        document.getElementById('typeGroups').addEventListener('click', function (e) {
            var btn = e.target.closest('[data-ds-group]');
            if (!btn) return;
            shell.showGroup(btn.getAttribute('data-ds-group'));
        });

        document.getElementById('kvBody').addEventListener('click', function (e) {
            var btn = e.target.closest('[data-set-devtype]');
            if (!btn) return;
            var targetType = btn.getAttribute('data-set-devtype');
            var remark = btn.getAttribute('data-devtype-remark') || ('相机设备类型设为 ' + targetType);
            if (!targetType) return;
            btn.disabled = true;
            DebugShell.setAdv('CameraDeviceType', targetType, remark)
                .then(function (res) {
                    if (!res || res.success === false) throw new Error('写入 CameraDeviceType 失败');
                    return DebugShell.reloadSettings();
                })
                .then(function () {
                    currentDeviceType = String(targetType);
                    refreshDevtypeBadges();
                    applyTabVisibility();
                    renderNotes();
                    updateConnSummary();
                    shell.log('已将 CameraDeviceType 设为 ' + targetType + '（重启程序后生效）', 'ok');
                    DebugShell.toast('已设为 ' + targetType + '，重启程序生效');
                })
                .catch(function (err) {
                    shell.log('切换 CameraDeviceType 失败：' + (err.message || err), 'err');
                    DebugShell.toast(err.message || String(err));
                })
                .finally(function () {
                    btn.disabled = false;
                });
        });

        app.addEventListener('click', function (e) {
            var gotoTab = e.target.closest('[data-goto-tab]');
            if (gotoTab) shell.showTab(gotoTab.getAttribute('data-goto-tab'));
        });

        document.getElementById('camTree').addEventListener('click', function (e) {
            var node = e.target.closest('[data-cam-name]');
            if (!node) return;
            selectedCamera = node.getAttribute('data-cam-name') || '';
            renderCamTree();
            applyTabVisibility();
            updateConnSummary();
            shell.log('已选中相机：' + selectedCamera, 'info');
            if (profileSupportsJson() && cameraSupportsJsonNow()) {
                if (loadedJsonForCam !== selectedCamera) {
                    loadSettings(true).catch(function (err) { shell.log('加载 JSON 失败：' + (err.message || err), 'err'); });
                } else {
                    matchJsonGroupForSelectedCamera();
                }
            }
        });

        document.getElementById('btnOpenCameras').addEventListener('click', function () {
            fetch(API_CAM + '/open', { method: 'POST', credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (body) {
                    if (!body || body.success !== true) throw new Error((body && (body.message || body.error)) || '没有可打开的相机');
                    shell.log('已对全部装配相机调用打开', 'ok');
                    DebugShell.toast('已调用打开');
                    return refreshCameraState();
                })
                .catch(function (err) {
                    shell.log('打开失败：' + (err.message || err), 'err');
                    DebugShell.toast(err.message || String(err));
                });
        });

        document.getElementById('btnCloseCameras').addEventListener('click', function () {
            if (!window.confirm('关闭全部已装配相机？采图会停止。')) return;
            fetch(API_CAM + '/close', { method: 'POST', credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (body) {
                    if (!body || body.success !== true) throw new Error((body && (body.message || body.error)) || '没有可关闭的相机');
                    shell.log('已对全部装配相机调用关闭', 'ok');
                    DebugShell.toast('已调用关闭');
                    return refreshCameraState();
                })
                .catch(function (err) {
                    shell.log('关闭失败：' + (err.message || err), 'err');
                    DebugShell.toast(err.message || String(err));
                });
        });

        document.getElementById('btnRefreshCameras').addEventListener('click', function () {
            refreshCameraState().then(function () {
                shell.log('相机列表已刷新（' + cameraList.length + ' 路）', 'ok');
            }).catch(function (err) {
                shell.log('刷新失败：' + (err.message || err), 'err');
            });
        });

        var expRange = document.getElementById('exposureRange');
        var expInput = document.getElementById('exposureInput');
        expRange.addEventListener('input', function () { expInput.value = expRange.value; });
        expRange.addEventListener('change', function () {
            expInput.value = expRange.value;
            setExposure().catch(function (err) { shell.log('曝光下发失败：' + (err.message || err), 'err'); });
        });
        expInput.addEventListener('input', function () {
            var v = parseInt(expInput.value, 10);
            if (!isNaN(v)) expRange.value = String(Math.max(10, Math.min(20000, v)));
        });
        document.getElementById('btnSetExposure').addEventListener('click', function () {
            setExposure().catch(function (err) {
                shell.log('曝光下发失败：' + (err.message || err), 'err');
                DebugShell.toast(err.message || String(err));
            });
        });

        document.getElementById('btnReloadGroup').addEventListener('click', function () {
            loadGroupFields(activeGroupId).then(function () {
                shell.log('已重读当前分组参数', 'ok');
            }).catch(function (err) { shell.log('重读失败：' + (err.message || err), 'err'); });
        });

        document.getElementById('btnPreviewCache').addEventListener('click', function () {
            fetchCacheImage(true).catch(function (err) {
                shell.log('获取缓存图失败：' + (err.message || err), 'err');
                DebugShell.toast(err.message || String(err));
            });
        });
        document.getElementById('btnPreviewRealtime').addEventListener('click', function () {
            fetchRealtimeImage(true).catch(function (err) {
                shell.log('获取实时图失败：' + (err.message || err), 'err');
                DebugShell.toast(err.message || String(err));
            });
        });
        document.getElementById('btnPreviewImgtemp').addEventListener('click', function () {
            fetchImgtempImage().catch(function (err) {
                shell.log('获取落盘图失败：' + (err.message || err), 'err');
                DebugShell.toast(err.message || String(err));
            });
        });
        document.getElementById('autoRealtime').addEventListener('change', function () {
            if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
            if (this.checked) {
                fetchRealtimeImage(true).catch(function () {});
                autoTimer = setInterval(function () { fetchRealtimeImage(false).catch(function () {}); }, 1000);
            }
        });

        /* Y 偏移快捷条 */
        document.getElementById('yoffStitchSelect').addEventListener('change', function () {
            saveStitchTransform(this.value).catch(function (err) {
                shell.log('保存拼接绘制方式失败：' + (err.message || err), 'err');
            });
        });
        document.getElementById('yoffGroupSelect').addEventListener('change', function () {
            var idx = asInt(this.value, 0);
            readGroupForm();
            activeJsonGroup = idx;
            renderJsonGroupsEditor();
        });
        document.getElementById('yoffInputs').addEventListener('input', function (e) {
            var inp = e.target.closest('input[data-yoff-cam]');
            if (!inp) return;
            var idx = Number(inp.getAttribute('data-yoff-cam'));
            var g = jsonModel.groups[activeJsonGroup];
            if (!g || !g.cameras[idx]) return;
            var v = asInt(inp.value, 0);
            g.cameras[idx].yoffset = v;
            var rowInp = document.querySelector('#groupEditor tr[data-cam="' + idx + '"] [data-yoffset]');
            if (rowInp) rowInp.value = String(v);
            syncJsonTextFromModel();
        });
        document.getElementById('btnApplyYoffset').addEventListener('click', function () {
            applyYoffsetAndPreview().catch(function (err) {
                shell.log('应用 yoffset 失败：' + (err.message || err), 'err');
                DebugShell.toast(err.message || String(err));
            });
        });

        /* JSON 分组与源码 */
        document.getElementById('btnJsonLoad').addEventListener('click', function () {
            loadSettings(false).catch(function (err) {
                shell.log('加载 JSON 失败：' + (err.message || err), 'err');
                DebugShell.toast(err.message || String(err));
            });
        });
        document.getElementById('btnJsonDefault').addEventListener('click', function () {
            loadDefaultSettings().catch(function (err) {
                shell.log('查询默认参数失败：' + (err.message || err), 'err');
                DebugShell.toast(err.message || String(err));
            });
        });
        document.getElementById('btnJsonSave').addEventListener('click', function () {
            saveSettings().catch(function (err) {
                shell.log('保存 JSON 失败：' + (err.message || err), 'err');
                DebugShell.toast(err.message || String(err));
            });
        });
        document.getElementById('btnJsonRefresh').addEventListener('click', function () {
            refreshSettings().catch(function (err) {
                shell.log('刷新设置失败：' + (err.message || err), 'err');
                DebugShell.toast(err.message || String(err));
            });
        });
        document.getElementById('btnJsonModeTable').addEventListener('click', function () { setJsonMode('table'); });
        document.getElementById('btnJsonModeRaw').addEventListener('click', function () { setJsonMode('raw'); });
        document.getElementById('btnAddDoublesideGroups').addEventListener('click', function () {
            jsonModel.groups = [emptyGroup('0'), emptyGroup('1')];
            activeJsonGroup = 0;
            renderJsonGroupsEditor();
            shell.log('已建立双面机模板组 0 (Line0) 与组 1 (Line1)，请填入序列号后保存', 'ok');
        });
        document.getElementById('btnAddGroup').addEventListener('click', function () {
            readGroupForm();
            var used = {};
            jsonModel.groups.forEach(function (g) { used[g.id] = true; });
            var n = jsonModel.groups.length;
            while (used[String(n)]) n++;
            jsonModel.groups.push(emptyGroup(n));
            activeJsonGroup = jsonModel.groups.length - 1;
            renderJsonGroupsEditor();
        });
        document.getElementById('btnDelGroup').addEventListener('click', function () {
            if (!jsonModel.groups.length) return;
            if (!window.confirm('删除当前组「' + jsonModel.groups[activeJsonGroup].id + '」？')) return;
            readGroupForm();
            jsonModel.groups.splice(activeJsonGroup, 1);
            if (activeJsonGroup >= jsonModel.groups.length) activeJsonGroup = Math.max(0, jsonModel.groups.length - 1);
            renderJsonGroupsEditor();
        });
        document.getElementById('groupTabs').addEventListener('click', function (e) {
            var btn = e.target.closest('[data-jgroup-tab]');
            if (!btn) return;
            readGroupForm();
            activeJsonGroup = Number(btn.getAttribute('data-jgroup-tab'));
            renderJsonGroupsEditor();
        });
        document.getElementById('groupEditor').addEventListener('click', function (e) {
            if (e.target.id === 'btnAddCam') {
                readGroupForm();
                jsonModel.groups[activeJsonGroup].cameras.push(emptyCamera());
                renderJsonGroupsEditor();
                return;
            }
            var up = e.target.closest('[data-up]');
            var down = e.target.closest('[data-down]');
            var del = e.target.closest('[data-del]');
            if (!up && !down && !del) return;
            readGroupForm();
            var cams = jsonModel.groups[activeJsonGroup].cameras;
            if (up) {
                var iu = Number(up.getAttribute('data-up'));
                if (iu > 0) { var tu = cams[iu - 1]; cams[iu - 1] = cams[iu]; cams[iu] = tu; }
            }
            if (down) {
                var idn = Number(down.getAttribute('data-down'));
                if (idn < cams.length - 1) { var td = cams[idn + 1]; cams[idn + 1] = cams[idn]; cams[idn] = td; }
            }
            if (del) {
                cams.splice(Number(del.getAttribute('data-del')), 1);
            }
            renderJsonGroupsEditor();
        });
        document.getElementById('groupEditor').addEventListener('change', function () {
            readGroupForm();
            syncJsonTextFromModel();
            renderYoffsetBar();
        });
        document.getElementById('groupEditor').addEventListener('input', function (e) {
            var yInp = e.target.closest('[data-yoffset]');
            if (!yInp) return;
            var row = yInp.closest('tr[data-cam]');
            if (!row) return;
            var idx = Number(row.getAttribute('data-cam'));
            var g = jsonModel.groups[activeJsonGroup];
            if (!g || !g.cameras[idx]) return;
            var v = asInt(yInp.value, 0);
            g.cameras[idx].yoffset = v;
            var qInp = document.querySelector('#yoffInputs input[data-yoff-cam="' + idx + '"]');
            if (qInp) qInp.value = String(v);
            syncJsonTextFromModel();
        });
        document.getElementById('btnFormToJson').addEventListener('click', function () {
            readGroupForm();
            syncJsonTextFromModel();
            shell.log('已按表单重新生成 JSON', 'ok');
        });
        document.getElementById('btnJsonToForm').addEventListener('click', function () {
            try {
                var doc = JSON.parse(document.getElementById('jsonText').value);
                jsonModel = parseJsonDocument(doc);
                activeJsonGroup = 0;
                renderJsonGroupsEditor();
                shell.log('已将 JSON 源码应用到表单', 'ok');
            } catch (err) {
                shell.log('JSON 解析失败：' + err.message, 'err');
                DebugShell.toast('JSON 解析失败');
            }
        });
        document.getElementById('jsonText').addEventListener('input', function () { jsonDirty = true; });
        document.getElementById('btnDownloadJson').addEventListener('click', downloadJson);
        document.getElementById('fileImportJson').addEventListener('change', function (e) {
            var file = e.target.files && e.target.files[0];
            if (!file) return;
            var reader = new FileReader();
            reader.onload = function () {
                try {
                    var doc = JSON.parse(String(reader.result || ''));
                    jsonModel = parseJsonDocument(doc);
                    activeJsonGroup = 0;
                    renderJsonGroupsEditor();
                    setJsonMode('table');
                    shell.showTab('groups');
                    shell.log('已导入本地 JSON（落盘请点「保存 JSON」）', 'ok');
                } catch (err) {
                    shell.log('导入失败：' + err.message, 'err');
                }
            };
            reader.readAsText(file, 'utf-8');
            e.target.value = '';
        });

        /* 标定 */
        document.getElementById('btnXrPreview').addEventListener('click', previewXResolutionCalib);
        document.getElementById('btnXrRun').addEventListener('click', runXResolutionCalib);
        document.getElementById('btnXrSyncY').addEventListener('click', function () {
            var xEl = document.getElementById('xr-CameraPrecisionX');
            var yEl = document.getElementById('xr-CameraPrecisionY');
            var xv = parseFloat(xEl.value);
            if (!xEl.value.trim() || !isFinite(xv) || xv <= 0) {
                setCalibMsg('xr-calib-params-msg', 'X 分辨率无效，无法同步到 Y', false);
                return;
            }
            yEl.value = xEl.value;
            var ky = document.getElementById('kvPrecisionY');
            if (ky) ky.value = xEl.value;
            setCalibMsg('xr-calib-params-msg', '已同步 X → Y，请点「保存分辨率参数」写入', true);
        });
        document.getElementById('btnXrSave').addEventListener('click', function () {
            saveXResolutionCalibParams(false).catch(function (err) {
                setCalibMsg('xr-calib-params-msg', err.message || String(err), false);
                shell.log('保存分辨率失败：' + (err.message || err), 'err');
            });
        });
        document.getElementById('btnXrReload').addEventListener('click', function () {
            loadXResolutionCalibParams().then(function () {
                shell.log('已重新加载分辨率参数', 'ok');
            });
        });
        document.getElementById('btnXrUseCacheHint').addEventListener('click', function () {
            var p = profileSupportsCachePreview() ? fetchCacheImage(false) : fetchRealtimeImage(false);
            p.then(function () {
                shell.showTab('calib');
                setCalibMsg('xr-calib-action-msg', '已取图，可填布边像素宽预览或直接执行标定', true);
            }).catch(function (err) { setCalibMsg('xr-calib-action-msg', err.message || String(err), false); });
        });

        /* 全屏 */
        document.getElementById('fullscreenOverlay').addEventListener('click', function () { this.classList.remove('active'); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') document.getElementById('fullscreenOverlay').classList.remove('active');
        });
    }

    async function boot() {
        var urlParams = new URLSearchParams(window.location.search);
        var isEmbed = urlParams.get('debugEmbed') === '1';
        var qProfile = urlParams.get('profile');
        var qSubType = urlParams.get('type') || urlParams.get('sub') || '';
        var validProfile = qProfile && PROFILES.some(function (p) { return p.id === qProfile; }) ? qProfile : null;
        var hash = window.location.hash || '';
        var isXresHash = hash === '#xres-calib' || hash === '#xres';
        var hashProfile = !isXresHash ? resolveHashToProfile(hash) : null;
        var subTypeProfile = qSubType ? resolveHashToProfile('#type-' + String(qSubType).trim().replace(/^type/, '')) : null;
        var explicitOtherGroup = resolveOtherSubGroup(qSubType) ||
            (hashProfile === 'other' ? resolveOtherSubGroup(hash.replace(/^#type-/, '')) : null);

        if (window.initDebugNavbar) initDebugNavbar('debugcameratypes');
        initStandaloneSelector(!isEmbed && !validProfile && !hashProfile && !subTypeProfile);
        renderGroupsAndKv();
        renderNotes();
        renderJsonGroupsEditor();

        shell = DebugShell.init(app, {
            onGroupChange: function (gid) {
                activeGroupId = gid;
                if (activeProfileId === 'other') {
                    applyTabVisibility();
                    renderNotes();
                    if (profileSupportsJson()) {
                        renderJsonGroupsEditor();
                        renderYoffsetBar();
                        if (selectedCamera && cameraSupportsJsonNow() && loadedJsonForCam !== selectedCamera) {
                            loadSettings(true).catch(function () {});
                        }
                    }
                }
                loadGroupFields(gid).catch(function (err) {
                    shell.log('读取分组失败：' + (err.message || err), 'err');
                });
            },
            onSaveParams: function () {
                return saveGroupFields(activeGroupId);
            }
        });

        bindEvents();

        await Promise.all([
            fetchInitConfig().catch(function () {}),
            refreshCameraState().catch(function () {}),
            loadStitchTransform().catch(function () {}),
            loadXResolutionCalibParams().catch(function () {})
        ]);
        refreshDevtypeBadges();

        var targetProfile = validProfile || subTypeProfile || hashProfile || profileForDeviceOrMachine(currentDeviceType, currentMachineProject);
        var targetOpts = { skipUrl: !validProfile };
        if (isXresHash) {
            targetOpts.groupId = 'calib';
            targetOpts.tab = 'calib';
        } else if (targetProfile === 'other') {
            targetOpts.groupId = explicitOtherGroup || resolveOtherSubGroup(currentDeviceType) || 'type4';
        }
        selectProfile(targetProfile, targetOpts);
        updateConnSummary();

        if (profileSupportsJson() && selectedCamera && cameraSupportsJsonNow()) {
            loadSettings(true).catch(function (err) {
                shell.log('自动加载 JSON 失败（可点「加载 JSON」重试）：' + (err.message || err), 'info');
            });
        }
        var activeSub = activeSubGroupDef();
        shell.log('已加载：' + ((activeSub && activeSub.subTitle) || findProfile(targetProfile).title), 'ok');
    }

    document.addEventListener('DOMContentLoaded', function () {
        boot().catch(function (err) {
            if (shell) shell.log('初始化异常：' + (err.message || err), 'err');
        });
    });
})();
