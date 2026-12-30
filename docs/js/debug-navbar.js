(function (global) {
    'use strict';

    var STORAGE_KEY = 'debug_lang';
    var THEME_STORAGE_KEY = 'debug_theme';
    var VALID_THEMES = ['dark', 'light', 'gray'];
    var THEME_SWATCH = {
        dark: '#6B9AFF',
        light: '#2558D4',
        gray: '#4B5563'
    };
    var HTML_LANG_MAP = { zh: 'zh-CN', en: 'en', vi: 'vi', pt: 'pt', de: 'de' };
    var LANG_LABELS = { zh: '中文', en: 'English', vi: 'Tiếng Việt', pt: 'Português', de: 'Deutsch' };

    var LANG = {
        en: {
            navDebugPanel: 'Debug Panel', navHome: 'Home', navDebug: 'Debug',
            groupOverview: 'Overview & Guide', groupMain: 'PLC & Sync', groupCameraImage: 'Camera & Image', groupDetectionLight: 'Detection & Lighting',
            groupLabelPrint: 'Label, Band & Print', groupColorSensor: 'Sensors & Input',
            groupTasks: 'Tasks & Flow', groupConfig: 'Business Config', groupMonitorTools: 'Diagnostics',
            subPlcLive: 'Status & Debug', subPlcRegisters: 'Registers',
            subCameraOverview: 'Camera Debug', subImageDebug: 'Image & Playback', subCameraBrands: 'Camera Models',
            subDetection: 'Detection',
            subLightSource: 'Light Source', subLightBand: 'Light Band',
            subPrinter: 'Printer', subLabel: 'Labeling', subInputAux: 'Input Peripherals',
            subColor: 'Color & Reader', subSensorWidth: 'Width & Fabric Sensors',
            subTasksCenter: 'Task Center',
            navDebugTasksSample: 'Sampling Stops', navDebugTasksMotion: 'Motion & Positioning',
            navDebugTasksLabel: 'Label & Light Band', navDebugTasksLight: 'Lighting & Dimming',
            navDebugTasksAlgo: 'Strobe & Detection', navDebugTasksStorage: 'Image Save & MySQL',
            navDebugTasksOnline: 'Online & Background', navDebugTasksLive: 'Live Task Status',
            subDefectMachine: 'Defects & System', subReportErp: 'Reports & ERP',
            subRuntimeMonitor: 'Runtime Monitor', subToolsIssue: 'Debug & Issues',
            navDebugMain: 'Variables & Logs', navPLCRegisters: 'PLC Registers', navDebugImg: 'History Full-Image Playback',
            navDebugAddDefect: 'Added Defect Stats',
            navDebugImage: 'Realtime 1/8 Raw Cache', navDebugImgTemps: 'Full-Image Path Cache', navLightBand: 'Light Band 1', navLightBand2: 'Light Band 2 (STM32)', navCustomDefects: 'Custom Defects',
            navDefectOrder: 'Defect Type Groups',
            navDebugBFS: 'BFS Debug', navDebugCamera: 'Camera', navDebugCameraTypes: 'Camera Debug Center', navDebugIkapCamera: 'IKap Camera Config', navDebugHkCamera: 'HkCamera2 Config', navDebugColorDiff: 'Color Diff', navDebugColorDiffManual: 'Manual Color Diff',
            navDebugColorReader: 'DataColor Reader', navDebugColorReaderLs: 'LS Reader (HID)', navDebugColorReaderBle: 'LS Reader (BLE)', navDebugTouchpad: 'Touchpad',
            navDebugLight: 'Serial Light', navDebugDevLight: 'Wordop Light', navDebugLight3: 'Strobe Light',
            navDebugDetector: 'Detection Settings', navDebugEdgeDetect: 'Edge Detect',
            navDebugModel: 'Model Settings', navDebugYolo: 'YOLO Settings & Test', navDebugDetectRange: 'Detect Range & Save',
            navDebugDefectMerge: 'Defect Merge & Post', navDebugEncoder503: 'Encoder 503', navDebugTasks: 'Debug Tasks', navDebugPerf: 'Performance',
            navDebugPLC: 'PLC Debug', navDebugPrinter: 'ESC Printer', navDebugMouse: 'Mouse',
            navDebugDevices: 'Device Health', navDebugMachine: 'Machine Info', navDebugNonStop: 'Nonstop Labeler', navDebugNonStopKeyence: 'Nonstop Reader (SR-X)', navDebugDefectMap: 'Defect Label File', navDebugMachineConfig: 'Machine Config',
            navDebugGlobalVars: 'Global Variables', navDebugAlarms: 'PLC Alarms',
            navDebugPlcRegisters: 'PLC Register Config',
            navDebugPlcLive: 'PLC Register Read/Write',
            navPLCStatus: 'PLC Status',
            navDebugOperations: 'UI Operations',
            navDebugSystem: 'Windows System Events',
            navDebugIssue: 'Bug Issues',
            navIssueView: 'Issue View (MySQL)',
            navErpInterfaceFiles: 'ERP Interface Files',
            navDebugErp: 'ERP Script Debug',
            navDebugQueueMonitor: 'Queue Monitor',
            navDebugImagePool: 'Image Pool',
            navDebugSheet: 'Sheet Config', navDebugReport: 'Report Debug',
            navDebugDefectDefault: 'Defect Defaults',
            navDebugTicket: 'Label Debug',
            navDebugFieldTutorial: 'Field Guide (V1)',
            navDebugFieldTutorialV1Sp: 'Field Guide (V1Sp)',
            navDebugZplPrinter: 'ZPL Printer', navDebugAutoBrightness: 'Auto Brightness',
            navDebugStopTimeoutLight: 'Stop Timeout Light Off',
            navDebugClothWidth: 'Width & Tension',
            navDebugWidthSensor: 'Width Sensor',
            navFabricSensor: 'Fabric Sensor',
            navDbSysSetValue: 'System Params (sys_SetValue)',
            navDebugOpenAgent: 'AI Assistant', navDebugMachineInit: 'Machine Init',
            navDebugUiSettings: 'UI & Manual Board', navDebugStopSettings: 'Stop & Output',
            navTheme: 'Theme', themeDark: 'Dark', themeLight: 'Light', themeGray: 'Gray'
        },
        zh: {
            navDebugPanel: '调试面板', navHome: '首页', navDebug: '调试',
            groupOverview: '总览与向导', groupMain: 'PLC 与同步', groupCameraImage: '相机与图像', groupDetectionLight: '检测与照明',
            groupLabelPrint: '贴标、灯带与打印', groupColorSensor: '传感与交互外设',
            groupTasks: '任务与流程', groupConfig: '业务配置', groupMonitorTools: '运行诊断',
            subPlcLive: '状态与调试', subPlcRegisters: '寄存器',
            subCameraOverview: '相机调试', subImageDebug: '图像与回放', subCameraBrands: '品牌相机',
            subDetection: '检测',
            subLightSource: '光源', subLightBand: '灯带',
            subPrinter: '打印机', subLabel: '贴标', subInputAux: '输入外设',
            subColor: '色差与读色仪', subSensorWidth: '幅宽与布传感',
            subTasksCenter: '任务中心',
            navDebugTasksSample: '采样停机', navDebugTasksMotion: '运动与定位',
            navDebugTasksLabel: '贴标与灯带', navDebugTasksLight: '照明与调光',
            navDebugTasksAlgo: '分时与检测', navDebugTasksStorage: '存图与数据库',
            navDebugTasksOnline: '在线与后台', navDebugTasksLive: '实时任务状态',
            subDefectMachine: '疵点与系统', subReportErp: '报表与 ERP',
            subRuntimeMonitor: '运行监控', subToolsIssue: '调试与问题',
            navDebugMain: '变量与日志', navPLCRegisters: 'PLC 寄存器', navDebugImg: '历史全图回放',
            navDebugAddDefect: '新增疵点统计',
            navDebugImage: '实时缩略图', navDebugImgTemps: '抓拍图路径', navLightBand: '灯带 1', navLightBand2: '灯带 2', navCustomDefects: '自定义疵点',
            navDefectOrder: '疵点类型分组',
            navDebugBFS: 'BFS 调试', navDebugCamera: '相机', navDebugCameraTypes: '相机调试', navDebugIkapCamera: '艾科相机配置', navDebugHkCamera: '海康二代配置', navDebugColorDiff: '色差', navDebugColorDiffManual: '手动测色差',
            navDebugColorReader: 'DataColor 测色仪', navDebugColorReaderLs: '林上色差仪 (USB)', navDebugColorReaderBle: '林上色差仪 (蓝牙)', navDebugTouchpad: '触摸板',
            navDebugLight: '串口光源', navDebugDevLight: '沃德普光源', navDebugLight3: '频闪光源',
            navDebugDetector: '检测设置', navDebugEdgeDetect: '布边检测',
            navDebugModel: '模型设置', navDebugYolo: 'YOLO 设置与测试', navDebugDetectRange: '检测范围与存图',
            navDebugDefectMerge: '大疵点合并与后处理', navDebugEncoder503: '503 高速编码器', navDebugTasks: '任务参数中心', navDebugPerf: '性能监控',
            navDebugPLC: 'PLC 调试', navDebugPrinter: 'ESC 打印机', navDebugMouse: '鼠标',
            navDebugDevices: '设备总览', navDebugMachine: '机器信息', navDebugNonStop: '不停机贴标', navDebugNonStopKeyence: '贴标读码器 (SR-X)', navDebugDefectMap: '疵点贴标文件', navDebugMachineConfig: '机型配置',
            navDebugGlobalVars: '全局变量', navDebugAlarms: 'PLC 报警',
            navDebugPlcRegisters: '寄存器表配置',
            navDebugPlcLive: 'PLC 寄存器读写',
            navPLCStatus: 'PLC 状态',
            navDebugOperations: '操作记录',
            navDebugSystem: 'Windows 系统日志',
            navDebugIssue: '提交问题',
            navIssueView: '问题查看',
            navErpInterfaceFiles: 'ERP 接口文件',
            navDebugErp: 'ERP 脚本调试',
            navDebugQueueMonitor: '队列监控',
            navDebugImagePool: '内存池',
            navDebugSheet: '检验单字段', navDebugReport: '报告调试',
            navDebugDefectDefault: '默认疵点配置',
            navDebugTicket: '贴标调试',
            navDebugFieldTutorial: '现场向导 (V1)',
            navDebugFieldTutorialV1Sp: '现场向导 (V1Sp 分时)',
            navDebugZplPrinter: 'ZPL 打印机', navDebugAutoBrightness: '自动调光',
            navDebugStopTimeoutLight: '停机超时关灯',
            navDebugClothWidth: '幅宽与张力',
            navDebugWidthSensor: '幅宽传感器',
            navFabricSensor: '有无布传感器',
            navDbSysSetValue: '系统高级参数',
            navDebugOpenAgent: '智能助手', navDebugMachineInit: '机型初始化',
            navDebugUiSettings: '界面与看板', navDebugStopSettings: '停机与输出',
            navTheme: '主题', themeDark: '深色', themeLight: '浅色', themeGray: '灰色'
        },
        vi: {
            navDebugPanel: 'Bảng gỡ lỗi', navHome: 'Trang chủ', navDebug: 'Gỡ lỗi',
            groupOverview: 'Tổng quan & Hướng dẫn', groupMain: 'PLC & Đồng bộ', groupCameraImage: 'Camera & Ảnh', groupDetectionLight: 'Phát hiện & Chiếu sáng',
            groupLabelPrint: 'Nhãn, Dải đèn & In', groupColorSensor: 'Cảm biến & Nhập',
            groupTasks: 'Tác vụ & Luồng', groupConfig: 'Cấu hình nghiệp vụ', groupMonitorTools: 'Chẩn đoán vận hành',
            subPlcLive: 'Trạng thái & Gỡ lỗi', subPlcRegisters: 'Thanh ghi',
            subCameraOverview: 'Gỡ lỗi Camera', subImageDebug: 'Ảnh & Xem lại', subCameraBrands: 'Dòng camera',
            subDetection: 'Phát hiện',
            subLightSource: 'Nguồn sáng', subLightBand: 'Dải đèn',
            subPrinter: 'Máy in', subLabel: 'Dán nhãn', subInputAux: 'Thiết bị nhập',
            subColor: 'Màu sắc & Đầu đọc', subSensorWidth: 'Khổ vải & Cảm biến vải',
            subTasksCenter: 'Trung tâm tác vụ',
            navDebugTasksSample: 'Dừng lấy mẫu', navDebugTasksMotion: 'Chuyển động & Định vị',
            navDebugTasksLabel: 'Nhãn & Dải đèn', navDebugTasksLight: 'Chiếu sáng & Điều chỉnh sáng',
            navDebugTasksAlgo: 'Strobe & Phát hiện', navDebugTasksStorage: 'Lưu ảnh & MySQL',
            navDebugTasksOnline: 'Trực tuyến & Nền', navDebugTasksLive: 'Trạng thái tác vụ',
            subDefectMachine: 'Lỗi & Hệ thống', subReportErp: 'Báo cáo & ERP',
            subRuntimeMonitor: 'Giám sát vận hành', subToolsIssue: 'Gỡ lỗi & Sự cố',
            navDebugMain: 'Biến & Nhật ký', navPLCRegisters: 'Thanh ghi PLC', navDebugImg: 'Xem lại ảnh lịch sử',
            navDebugAddDefect: 'Thống kê điểm lỗi thêm',
            navDebugImage: 'Bộ nhớ đệm ảnh thô 1/8', navDebugImgTemps: 'Bộ nhớ đệm đường dẫn ảnh', navLightBand: 'Dải đèn 1', navLightBand2: 'Dải đèn 2 (STM32)', navCustomDefects: 'Điểm lỗi tùy chỉnh',
            navDefectOrder: 'Nhóm loại lỗi',
            navDebugBFS: 'Gỡ lỗi BFS', navDebugCamera: 'Camera', navDebugCameraTypes: 'Loại camera', navDebugIkapCamera: 'Cấu hình camera IKap', navDebugHkCamera: 'Cấu hình HkCamera2', navDebugColorDiff: 'Lệch màu', navDebugColorDiffManual: 'Đo lệch màu thủ công',
            navDebugColorReader: 'Đầu đọc DataColor', navDebugColorReaderLs: 'Đầu đọc LS (HID)', navDebugColorReaderBle: 'Đầu đọc LS (BLE)', navDebugTouchpad: 'Bàn cảm ứng',
            navDebugLight: 'Đèn', navDebugDevLight: 'Đèn Wordop', navDebugLight3: 'Đèn 3',
            navDebugDetector: 'Cài đặt phát hiện', navDebugEdgeDetect: 'Phát hiện mép vải',
            navDebugModel: 'Cài đặt mô hình', navDebugYolo: 'Cài đặt & Test YOLO', navDebugDetectRange: 'Phạm vi & Lưu ảnh',
            navDebugDefectMerge: 'Gộp lỗi & Hậu xử lý', navDebugEncoder503: 'Encoder 503', navDebugTasks: 'Trung tâm tác vụ', navDebugPerf: 'Hiệu năng',
            navDebugPLC: 'Gỡ lỗi PLC', navDebugPrinter: 'Máy in ESC', navDebugMouse: 'Chuột',
            navDebugDevices: 'Thiết bị', navDebugMachine: 'Thông tin máy', navDebugNonStop: 'Máy dán nhãn không dừng', navDebugNonStopKeyence: 'Đầu đọc không dừng (SR-X)', navDebugDefectMap: 'Tệp lỗi dán nhãn', navDebugMachineConfig: 'Cấu hình máy',
            navDebugGlobalVars: 'Biến toàn cục', navDebugAlarms: 'Báo động PLC',
            navDebugPlcRegisters: 'Cấu hình thanh ghi PLC',
            navDebugPlcLive: 'Đọc/ghi thanh ghi PLC',
            navPLCStatus: 'Trạng thái PLC',
            navDebugOperations: 'Thao tác giao diện',
            navDebugSystem: 'Sự kiện hệ thống Windows',
            navDebugIssue: 'Báo lỗi',
            navIssueView: 'Xem Issue (MySQL)',
            navErpInterfaceFiles: 'File giao diện ERP',
            navDebugErp: 'Gỡ lỗi script ERP',
            navDebugQueueMonitor: 'Giám sát hàng đợi',
            navDebugImagePool: 'Bể ảnh',
            navDebugSheet: 'Cấu hình phiếu', navDebugReport: 'Gỡ lỗi báo cáo',
            navDebugDefectDefault: 'Điểm lỗi mặc định',
            navDebugTicket: 'Gỡ lỗi tem',
            navDebugFieldTutorial: 'Hướng dẫn hiện trường (V1)',
            navDebugFieldTutorialV1Sp: 'Hướng dẫn hiện trường (V1Sp)',
            navDebugZplPrinter: 'Máy in ZPL', navDebugAutoBrightness: 'Tự chỉnh sáng',
            navDebugStopTimeoutLight: 'Tắt đèn quá giờ dừng',
            navDebugClothWidth: 'Khổ vải & lực căng',
            navDebugWidthSensor: 'Cảm biến khổ vải',
            navFabricSensor: 'Cảm biến có vải',
            navDbSysSetValue: 'Tham số hệ thống (sys_SetValue)',
            navDebugOpenAgent: 'Trợ lý AI', navDebugMachineInit: 'Khởi tạo máy',
            navDebugUiSettings: 'Giao diện & bảng thủ công', navDebugStopSettings: 'Dừng & đầu ra',
            navTheme: 'Giao diện', themeDark: 'Tối', themeLight: 'Sáng', themeGray: 'Xám'
        },
        pt: {
            navDebugPanel: 'Painel de depuração', navHome: 'Início', navDebug: 'Depuração',
            groupOverview: 'Visão geral e guia', groupMain: 'PLC e Sinc.', groupCameraImage: 'Câmara e imagem', groupDetectionLight: 'Deteção e iluminação',
            groupLabelPrint: 'Etiqueta, Faixa e Impr.', groupColorSensor: 'Sensores e Entrada',
            groupTasks: 'Tarefas e Fluxo', groupConfig: 'Configuração', groupMonitorTools: 'Diagnóstico',
            subPlcLive: 'Estado e depuração', subPlcRegisters: 'Registos',
            subCameraOverview: 'Depuração de Câmara', subImageDebug: 'Imagem e reprodução', subCameraBrands: 'Modelos de câmara',
            subDetection: 'Deteção',
            subLightSource: 'Fonte de luz', subLightBand: 'Faixa de luz',
            subPrinter: 'Impressora', subLabel: 'Etiquetagem', subInputAux: 'Periféricos de entrada',
            subColor: 'Cor e leitor', subSensorWidth: 'Largura e sensores de tecido',
            subTasksCenter: 'Centro de Tarefas',
            navDebugTasksSample: 'Paragens de amostragem', navDebugTasksMotion: 'Movimento e Posição',
            navDebugTasksLabel: 'Etiqueta e Faixa', navDebugTasksLight: 'Iluminação e Brilho',
            navDebugTasksAlgo: 'Strobe e Deteção', navDebugTasksStorage: 'Imagens e MySQL',
            navDebugTasksOnline: 'Online e Fundo', navDebugTasksLive: 'Estado em tempo real',
            subDefectMachine: 'Defeitos e sistema', subReportErp: 'Relatórios e ERP',
            subRuntimeMonitor: 'Monitorização em execução', subToolsIssue: 'Depuração e problemas',
            navDebugMain: 'Variáveis e Registos', navPLCRegisters: 'Registos PLC', navDebugImg: 'Reprodução de Imagem Histórica',
            navDebugAddDefect: 'Estatísticas de defeitos adicionados',
            navDebugImage: 'Cache Bruto 1/8 em Tempo Real', navDebugImgTemps: 'Cache de Caminhos de Imagem', navLightBand: 'Faixa de luz 1', navLightBand2: 'Faixa de luz 2 (STM32)', navCustomDefects: 'Defeitos personalizados',
            navDefectOrder: 'Grupos de tipos de defeito',
            navDebugBFS: 'Depuração BFS', navDebugCamera: 'Câmara', navDebugCameraTypes: 'Tipos de câmara', navDebugIkapCamera: 'Configuração câmara IKap', navDebugHkCamera: 'Configuração HkCamera2', navDebugColorDiff: 'Diferença de cor', navDebugColorDiffManual: 'Medição manual de cor',
            navDebugColorReader: 'Leitor DataColor', navDebugColorReaderLs: 'Leitor LS (HID)', navDebugColorReaderBle: 'Leitor LS (BLE)', navDebugTouchpad: 'Touchpad',
            navDebugLight: 'Luz', navDebugDevLight: 'Luz Wordop', navDebugLight3: 'Luz 3',
            navDebugDetector: 'Definições de deteção', navDebugEdgeDetect: 'Deteção de borda',
            navDebugModel: 'Definições de modelo', navDebugYolo: 'Definições e Teste YOLO', navDebugDetectRange: 'Intervalo e Guardamento',
            navDebugDefectMerge: 'União de Defeitos', navDebugEncoder503: 'Encoder 503', navDebugTasks: 'Centro de Tarefas', navDebugPerf: 'Desempenho',
            navDebugPLC: 'Depurar PLC', navDebugPrinter: 'Impressora ESC', navDebugMouse: 'Rato',
            navDebugDevices: 'Dispositivos', navDebugMachine: 'Informação da máquina', navDebugNonStop: 'Etiquetadora contínua', navDebugNonStopKeyence: 'Leitor contínuo (SR-X)', navDebugDefectMap: 'Ficheiro de defeitos', navDebugMachineConfig: 'Configuração da máquina',
            navDebugGlobalVars: 'Variáveis globais', navDebugAlarms: 'Alarmes PLC',
            navDebugPlcRegisters: 'Configuração de registos PLC',
            navDebugPlcLive: 'Leitura/escrita de registos PLC',
            navPLCStatus: 'Estado do PLC',
            navDebugOperations: 'Operações da UI',
            navDebugSystem: 'Eventos do sistema Windows',
            navDebugIssue: 'Problemas / Bugs',
            navIssueView: 'Vista de issues (MySQL)',
            navErpInterfaceFiles: 'Ficheiros ERP',
            navDebugErp: 'Depuração de scripts ERP',
            navDebugQueueMonitor: 'Monitor de filas',
            navDebugImagePool: 'Pool de imagens',
            navDebugSheet: 'Configuração da ficha', navDebugReport: 'Depuração de relatórios',
            navDebugDefectDefault: 'Predefinições de defeitos',
            navDebugTicket: 'Depuração de etiquetas',
            navDebugFieldTutorial: 'Assistente de campo (V1)',
            navDebugFieldTutorialV1Sp: 'Assistente de campo (V1Sp)',
            navDebugZplPrinter: 'Impressora ZPL', navDebugAutoBrightness: 'Brilho automático',
            navDebugStopTimeoutLight: 'Desligar luz por timeout',
            navDebugClothWidth: 'Largura e tensão',
            navDebugWidthSensor: 'Sensor de largura',
            navFabricSensor: 'Sensor de tecido',
            navDbSysSetValue: 'Parâmetros (sys_SetValue)',
            navDebugOpenAgent: 'Assistente IA', navDebugMachineInit: 'Inicialização da máquina',
            navDebugUiSettings: 'Interface e painel', navDebugStopSettings: 'Paragem e saída',
            navTheme: 'Tema', themeDark: 'Escuro', themeLight: 'Claro', themeGray: 'Cinza'
        },
        de: {
            navDebugPanel: 'Debug-Panel', navHome: 'Start', navDebug: 'Debug',
            groupOverview: 'Übersicht & Assistent', groupMain: 'PLC & Sync', groupCameraImage: 'Kamera & Bild', groupDetectionLight: 'Erkennung & Licht',
            groupLabelPrint: 'Etikett, Band & Druck', groupColorSensor: 'Sensorik & Eingabe',
            groupTasks: 'Aufgaben & Ablauf', groupConfig: 'Konfiguration', groupMonitorTools: 'Diagnose',
            subPlcLive: 'Status & Debug', subPlcRegisters: 'Register',
            subCameraOverview: 'Kamera-Debug', subImageDebug: 'Bild & Wiedergabe', subCameraBrands: 'Kameramodelle',
            subDetection: 'Erkennung',
            subLightSource: 'Lichtquelle', subLightBand: 'Lichtband',
            subPrinter: 'Drucker', subLabel: 'Etikettierung', subInputAux: 'Eingabegeräte',
            subColor: 'Farbe & Farbleser', subSensorWidth: 'Breite & Stoffsensor',
            subTasksCenter: 'Aufgabenzentrum',
            navDebugTasksSample: 'Probenstopps', navDebugTasksMotion: 'Bewegung & Position',
            navDebugTasksLabel: 'Etikett & Lichtband', navDebugTasksLight: 'Beleuchtung & Dimmen',
            navDebugTasksAlgo: 'Strobe & Erkennung', navDebugTasksStorage: 'Bildspeicher & MySQL',
            navDebugTasksOnline: 'Online & Hintergrund', navDebugTasksLive: 'Echtzeit-Status',
            subDefectMachine: 'Fehler & System', subReportErp: 'Berichte & ERP',
            subRuntimeMonitor: 'Laufzeitüberwachung', subToolsIssue: 'Debug & Probleme',
            navDebugMain: 'Variablen & Protokolle', navPLCRegisters: 'PLC-Register', navDebugImg: 'Historische Vollbild-Wiedergabe',
            navDebugAddDefect: 'Hinzugefügte Fehlerstatistik',
            navDebugImage: 'Echtzeit-Rohbildcache (1/8)', navDebugImgTemps: 'Vollbild-Pfadcache', navLightBand: 'Lichtband 1', navLightBand2: 'Lichtband 2 (STM32)', navCustomDefects: 'Benutzerdefinierte Fehler',
            navDefectOrder: 'Fehlertyp-Gruppen',
            navDebugBFS: 'BFS-Debug', navDebugCamera: 'Kamera', navDebugCameraTypes: 'Kameratypen', navDebugIkapCamera: 'IKap-Kamerakonfiguration', navDebugHkCamera: 'HkCamera2-Konfiguration', navDebugColorDiff: 'Farbdifferenz', navDebugColorDiffManual: 'Manuelle Farbmessung',
            navDebugColorReader: 'DataColor-Leser', navDebugColorReaderLs: 'LS-Leser (HID)', navDebugColorReaderBle: 'LS-Leser (BLE)', navDebugTouchpad: 'Touchpad',
            navDebugLight: 'Licht', navDebugDevLight: 'Wordop-Licht', navDebugLight3: 'Licht 3',
            navDebugDetector: 'Erkennungseinstellungen', navDebugEdgeDetect: 'Kantenerkennung',
            navDebugModel: 'Modelleinstellungen', navDebugYolo: 'YOLO Einstellungen & Test', navDebugDetectRange: 'Erkennungsbereich & Speichern',
            navDebugDefectMerge: 'Fehlerzusammenführung', navDebugEncoder503: 'Encoder 503', navDebugTasks: 'Aufgabenzentrum', navDebugPerf: 'Leistung',
            navDebugPLC: 'PLC debuggen', navDebugPrinter: 'ESC-Drucker', navDebugMouse: 'Maus',
            navDebugDevices: 'Geräte', navDebugMachine: 'Maschineninfo', navDebugNonStop: 'Etikettiermodul ohne Stopp', navDebugNonStopKeyence: 'Codeleser ohne Stopp (SR-X)', navDebugDefectMap: 'Fehlerdatei Etikett', navDebugMachineConfig: 'Maschinenkonfiguration',
            navDebugGlobalVars: 'Globale Variablen', navDebugAlarms: 'PLC-Alarme',
            navDebugPlcRegisters: 'PLC-Registerkonfiguration',
            navDebugPlcLive: 'PLC-Register lesen/schreiben',
            navPLCStatus: 'PLC-Status',
            navDebugOperations: 'UI-Operationen',
            navDebugSystem: 'Windows-Systemereignisse',
            navDebugIssue: 'Fehlerberichte',
            navIssueView: 'Issue-Ansicht (MySQL)',
            navErpInterfaceFiles: 'ERP-Schnittstellendateien',
            navDebugErp: 'ERP-Skript-Debug',
            navDebugQueueMonitor: 'Warteschlangenmonitor',
            navDebugImagePool: 'Bildpool',
            navDebugSheet: 'Prüfblatt-Konfiguration', navDebugReport: 'Berichtsdebug',
            navDebugDefectDefault: 'Fehler-Standards',
            navDebugTicket: 'Etiketten-Debug',
            navDebugFieldTutorial: 'Feldassistent (V1)',
            navDebugFieldTutorialV1Sp: 'Feldassistent (V1Sp)',
            navDebugZplPrinter: 'ZPL-Drucker', navDebugAutoBrightness: 'Automatische Helligkeit',
            navDebugStopTimeoutLight: 'Stopp-Timeout Licht aus',
            navDebugClothWidth: 'Breite und Spannung',
            navDebugWidthSensor: 'Breitensensor',
            navFabricSensor: 'Stoffsensor',
            navDbSysSetValue: 'Systemparameter (sys_SetValue)',
            navDebugOpenAgent: 'KI-Assistent', navDebugMachineInit: 'Maschineninitialisierung',
            navDebugUiSettings: 'UI & manuelles Board', navDebugStopSettings: 'Stopp & Ausgabe',
            navTheme: 'Design', themeDark: 'Dunkel', themeLight: 'Hell', themeGray: 'Grau'
        }
    };

    var PAGE_TO_GROUP = {
        debug: 'monitor',
        'debug-main': 'monitor',
        custom_defects: 'config',
        defect_order: 'config',
        plcregisters: 'main',
        plctool: 'main',
        debugprinter: 'labelprint',
        debugimg: 'cameraimage',
        debug_image: 'cameraimage',
        debug_imgtemps: 'cameraimage',
        debugadddefect: 'cameraimage',
        debugdetector: 'detectionlight',
        debugautobrightness: 'detectionlight',
        debugmodel: 'detectionlight',
        debugyolo: 'detectionlight',
        debugdetectrange: 'detectionlight',
        debugdefectmerge: 'detectionlight',
        debugedgedetect: 'detectionlight',
        debuglight: 'detectionlight',
        debug_devlight: 'detectionlight',
        debuglight3: 'detectionlight',
        debuglightband: 'labelprint',
        debuglightband2: 'labelprint',
        debug_stop_timeout_light: 'detectionlight',
        debugcamera: 'cameraimage',
        debugcameraarea: 'cameraimage',
        debugcameratypes: 'cameraimage',
        debugikapcamera: 'cameraimage',
        debughkcamera: 'cameraimage',
        'camera-dalsa': 'cameraimage',
        'camera-hkcam': 'cameraimage',
        'camera-hkarea': 'cameraimage',
        'camera-hk2': 'cameraimage',
        'camera-dvp': 'cameraimage',
        'camera-ikap': 'cameraimage',
        'camera-ikap2': 'cameraimage',
        'camera-ikap2crop': 'cameraimage',
        'camera-ikap2async': 'cameraimage',
        'camera-ikap2sp': 'cameraimage',
        'camera-dualsp': 'cameraimage',
        'camera-doubleside': 'cameraimage',
        'camera-other': 'cameraimage',
        'camera-sim': 'cameraimage',
        debugcolordiff: 'colorsensor',
        v1_customdefects: 'config',
        v1_plcstatus: 'main',
        colordiff: 'colorsensor',
        debugcolordiffmanual: 'colorsensor',
        colordiffmanual: 'colorsensor',
        debugcolorreader: 'colorsensor',
        debugcolorreaderls: 'colorsensor',
        debugcolorreaderble: 'colorsensor',
        debugtouchpad: 'colorsensor',
        debugbfs: 'monitor',
        debugdevices: 'overview',
        debugmachine: 'overview',
        debugnonstop: 'labelprint',
        debugnonstop_keyence: 'labelprint',
        debugdefectmap: 'labelprint',
        debugmachineconfig: 'overview',
        debug_mouse: 'colorsensor',
        debugglobalvars: 'monitor',
        debugoperations: 'monitor',
        debugsystem: 'monitor',
        debugissue: 'monitor',
        issueview: 'monitor',
        bfsdetectionsetting: 'config',
        debugalarms: 'main',
        debugplcregisters: 'main',
        debugplc: 'main',
        plc: 'main',
        plcstatus: 'main',
        debugqueuemonitor: 'monitor',
        debugimagepool: 'monitor',
        debugtasks: 'tasks',
        'debugtasks-sample': 'tasks',
        'debugtasks-motion': 'tasks',
        'debugtasks-label': 'tasks',
        'debugtasks-light': 'tasks',
        'debugtasks-algo': 'tasks',
        'debugtasks-storage': 'tasks',
        'debugtasks-online': 'tasks',
        'debugtasks-live': 'tasks',
        debug_performance: 'monitor',
        debugsheet: 'config',
        debugdefectdefault: 'config',
        erpinterface_files: 'config',
        debugerp: 'config',
        db_syssetvalue: 'config',
        debugticket: 'labelprint',
        debugfieldtutorial: 'overview',
        debugfieldtutorial_v1sp: 'overview',
        debugopenagent: 'overview',
        debugmachineinit: 'overview',
        debuguisettings: 'config',
        debugstopsettings: 'config',
        debugreport: 'config',
        debugclothwidths: 'colorsensor',
        debugencoder503: 'main',
        debugwidthsensor: 'colorsensor',
        fabricsensor: 'colorsensor',
        debugZplPrinter: 'labelprint'
    };

    var PAGE_TO_TITLE_KEY = {
        debug: 'navDebugMain',
        'debug-main': 'navDebugMain',
        custom_defects: 'navCustomDefects',
        defect_order: 'navDefectOrder',
        plcregisters: 'navPLCRegisters',
        plctool: 'navDebugPLC',
        debugprinter: 'navDebugPrinter',
        debugimg: 'navDebugImg',
        debug_image: 'navDebugImage',
        debug_imgtemps: 'navDebugImgTemps',
        debugadddefect: 'navDebugAddDefect',
        debugdetector: 'navDebugDetector',
        debugautobrightness: 'navDebugAutoBrightness',
        debugmodel: 'navDebugModel',
        debugyolo: 'navDebugYolo',
        debugdetectrange: 'navDebugDetectRange',
        debugdefectmerge: 'navDebugDefectMerge',
        debugedgedetect: 'navDebugEdgeDetect',
        debuglight: 'navDebugLight',
        debug_devlight: 'navDebugDevLight',
        debuglight3: 'navDebugLight3',
        debuglightband: 'navLightBand',
        debuglightband2: 'navLightBand2',
        debug_stop_timeout_light: 'navDebugStopTimeoutLight',
        debugcamera: 'navDebugCamera',
        debugcameraarea: 'navDebugCameraArea',
        debugcameratypes: 'navDebugCameraTypes',
        debugikapcamera: 'navDebugIkapCamera',
        debughkcamera: 'navDebugHkCamera',
        debugcolordiff: 'navDebugColorDiff',
        v1_customdefects: 'navCustomDefects',
        v1_plcstatus: 'navPLCStatus',
        colordiff: 'navDebugColorDiff',
        debugcolordiffmanual: 'navDebugColorDiffManual',
        colordiffmanual: 'navDebugColorDiffManual',
        debugcolorreader: 'navDebugColorReader',
        debugcolorreaderls: 'navDebugColorReaderLs',
        debugcolorreaderble: 'navDebugColorReaderBle',
        debugtouchpad: 'navDebugTouchpad',
        debugbfs: 'navDebugBFS',
        debugdevices: 'navDebugDevices',
        debugmachine: 'navDebugMachine',
        debugnonstop: 'navDebugNonStop',
        debugnonstop_keyence: 'navDebugNonStopKeyence',
        debugdefectmap: 'navDebugDefectMap',
        debugmachineconfig: 'navDebugMachineConfig',
        debug_mouse: 'navDebugMouse',
        debugglobalvars: 'navDebugGlobalVars',
        debugoperations: 'navDebugOperations',
        debugsystem: 'navDebugSystem',
        debugissue: 'navDebugIssue',
        issueview: 'navIssueView',
        debugalarms: 'navDebugAlarms',
        debugplcregisters: 'navDebugPlcRegisters',
        debugplc: 'navDebugPlcLive',
        plc: 'navDebugPlcLive',
        plcstatus: 'navPLCStatus',
        debugqueuemonitor: 'navDebugQueueMonitor',
        debugimagepool: 'navDebugImagePool',
        debugtasks: 'navDebugTasks',
        'debugtasks-sample': 'navDebugTasksSample',
        'debugtasks-motion': 'navDebugTasksMotion',
        'debugtasks-label': 'navDebugTasksLabel',
        'debugtasks-light': 'navDebugTasksLight',
        'debugtasks-algo': 'navDebugTasksAlgo',
        'debugtasks-storage': 'navDebugTasksStorage',
        'debugtasks-online': 'navDebugTasksOnline',
        'debugtasks-live': 'navDebugTasksLive',
        debug_performance: 'navDebugPerf',
        debugsheet: 'navDebugSheet',
        debugdefectdefault: 'navDebugDefectDefault',
        erpinterface_files: 'navErpInterfaceFiles',
        debugerp: 'navDebugErp',
        debugticket: 'navDebugTicket',
        debugfieldtutorial: 'navDebugFieldTutorial',
        debugfieldtutorial_v1sp: 'navDebugFieldTutorialV1Sp',
        debugopenagent: 'navDebugOpenAgent',
        debugmachineinit: 'navDebugMachineInit',
        debuguisettings: 'navDebugUiSettings',
        debugstopsettings: 'navDebugStopSettings',
        debugreport: 'navDebugReport',
        debugclothwidths: 'navDebugClothWidth',
        debugencoder503: 'navDebugEncoder503',
        debugwidthsensor: 'navDebugWidthSensor',
        fabricsensor: 'navFabricSensor',
        db_syssetvalue: 'navDbSysSetValue',
        debugZplPrinter: 'navDebugZplPrinter',
    };

    var currentLang = 'en';
    var currentTheme = 'dark';
    var activePageId = null;
    var skipDocumentTitle = false;
    var pendingApiLang = false;

    function normalizeDebugTheme(raw) {
        var s = String(raw || '').trim().toLowerCase();
        if (!s) return '';
        if (s === 'dark' || s === 'black' || s === 'ops' || s === 'high_contrast' || s === 'high-contrast' || s === 'hc' || s === 'contrast' || s === 'launch') return 'dark';
        if (s === 'light' || s === 'white' || s === 'day' || s === 'blue') return 'light';
        if (s === 'gray' || s === 'grey' || s === 'green') return 'gray';
        return VALID_THEMES.indexOf(s) >= 0 ? s : '';
    }

    function themeFromQuery() {
        try {
            var sp = new URLSearchParams(window.location.search);
            var q = sp.get('theme') || sp.get('spxPreset');
            return q ? normalizeDebugTheme(q) : '';
        } catch (e) {
            return '';
        }
    }

    function resolveThemeSync() {
        var urlTheme = themeFromQuery();
        if (urlTheme) return urlTheme;
        try {
            if (window.self !== window.top && window.parent && window.parent.__DEBUG_HUB_SHELL__) {
                var parentTheme = normalizeDebugTheme(window.parent.document.documentElement.getAttribute('data-debug-theme'));
                if (parentTheme) return parentTheme;
            }
        } catch (e) { /* ignore */ }
        var attrTheme = normalizeDebugTheme(document.documentElement.getAttribute('data-debug-theme'));
        if (attrTheme) return attrTheme;
        try {
            var stored = localStorage.getItem(THEME_STORAGE_KEY);
            var norm = normalizeDebugTheme(stored);
            if (norm) return norm;
        } catch (e) { /* ignore */ }
        return 'dark';
    }

    function themeLabelKey(theme) {
        if (theme === 'light') return 'themeLight';
        if (theme === 'gray') return 'themeGray';
        return 'themeDark';
    }

    function spxThemeId(theme) {
        return theme === 'dark' ? 'dark' : 'light';
    }

    function updateThemeDropdownUI() {
        var dot = document.getElementById('debugNavThemeDot');
        if (dot) dot.style.backgroundColor = THEME_SWATCH[currentTheme] || THEME_SWATCH.dark;
        var label = document.getElementById('debugNavThemeLabel');
        if (label) label.textContent = t(themeLabelKey(currentTheme));
        var root = document.getElementById('debugNavbar');
        if (root) {
            root.querySelectorAll('[data-debug-set-theme]').forEach(function (el) {
                el.classList.toggle('active', el.getAttribute('data-debug-set-theme') === currentTheme);
            });
        }
    }

    function applyDebugTheme(theme, persist, emitEvent) {
        var next = normalizeDebugTheme(theme) || 'dark';
        var isDark = next === 'dark';
        currentTheme = next;
        document.documentElement.setAttribute('data-debug-theme', next);
        document.documentElement.setAttribute('data-spx-theme', spxThemeId(next));
        document.documentElement.setAttribute('data-bs-theme', isDark ? 'dark' : 'light');
        if (persist) {
            try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch (e) { /* ignore */ }
        }
        updateThemeDropdownUI();
        if (emitEvent) {
            document.dispatchEvent(new CustomEvent('debugnav:themechange', { detail: { theme: next } }));
        }
        return next;
    }

    function setDebugNavTheme(theme) {
        return applyDebugTheme(theme, true, true);
    }

    applyDebugTheme(resolveThemeSync(), false, false);

    function ensureDebugNavbarCss() {
        if (document.getElementById('debug-navbar-css') ||
            document.querySelector('link[href*="debug-navbar.css"]')) {
            return;
        }
        var link = document.createElement('link');
        link.id = 'debug-navbar-css';
        link.rel = 'stylesheet';
        link.href = (window.location.pathname.indexOf('/debug-views/') >= 0 ? '../css/debug-navbar.css?v=' : './css/debug-navbar.css?v=') + Date.now();
        document.head.appendChild(link);
    }

    function normalizeDebugNavLang(raw) {
        var s = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
        if (!s) return '';
        if (s === 'zh' || s === 'zh-cn' || s === 'zh-tw' || s.startsWith('zh-')) return 'zh';
        if (s === 'vi' || s.startsWith('vi-')) return 'vi';
        if (s === 'pt' || s.startsWith('pt-')) return 'pt';
        if (s === 'de' || s.startsWith('de-')) return 'de';
        if (s === 'en' || s.startsWith('en-')) return 'en';
        return 'en';
    }

    function t(key) {
        if (LANG[currentLang] && LANG[currentLang][key] !== undefined) {
            return LANG[currentLang][key];
        }
        return LANG.en[key] || key;
    }

    function langFromQuery() {
        try {
            var q = new URLSearchParams(window.location.search).get('lang');
            return q ? normalizeDebugNavLang(q) : '';
        } catch (e) {
            return '';
        }
    }

    function applyHtmlLang(lang) {
        document.documentElement.lang = HTML_LANG_MAP[lang] || 'en';
        document.documentElement.setAttribute('data-debug-lang', lang || 'en');
    }

    function applyDocumentTitle() {
        if (skipDocumentTitle) return;
        var mount = document.getElementById('debug-navbar');
        if (mount && mount.getAttribute('data-debug-own-title') === '1') return;
        var key = PAGE_TO_TITLE_KEY[activePageId];
        var pageName = key ? t(key) : '';
        var panel = t('navDebugPanel');
        document.title = pageName ? (panel + ' - ' + pageName) : panel;
    }

    var MACHINE_PROFILES = {
        0: {
            type: 0, code: 'V1', fsm: 'bfsmV1',
            nameZh: 'V1 单线标准验布机', nameEn: 'V1 Single-Line Standard',
            badgeZh: 'V1 单线', badgeEn: 'V1',
            summaryZh: '主力单线验布机（单路或双拼线阵相机 + 串口顶光 + 停机/不停机贴标 + 热插拔外设槽位）',
            recommendedCamera: 8,
            cameras: [8, 81, 1, 4, 42, 41, 7, 0],
            recommendedLight: 2,
            recommendedLayout: 0,
            wizardPage: 'debugfieldtutorial',
            initTab: 'v1',
            supports: {
                camera: true, encoder503: true, wizardV1: true, wizardV1Sp: false,
                serialLight: true, strobeLight: false, stopTimeoutLight: true, autoBrightness: true, edgeDetect: true,
                ticket: true, nonstop: true, lightband1: true, lightband2: true, escPrinter: true, zplPrinter: true,
                colorDiff: true, colorDiffManual: true, colorReader: true, colorReaderLs: true, colorReaderBle: true,
                fabricSensor: false, widthSensor: true, touchpad: true, sampleStopTasks: true, hotSlots: true
            }
        },
        24: {
            type: 24, code: 'ManualTicket', fsm: 'bfsmV1',
            nameZh: 'V1 单线手动贴标机', nameEn: 'V1 Manual Labeling',
            badgeZh: 'V1 手动贴标', badgeEn: 'V1-Manual',
            summaryZh: '基于 bfsmV1 的人工贴标单线验布机（硬件支持同 V1，默认停机人工贴标）',
            recommendedCamera: 8,
            cameras: [8, 81, 1, 4, 42, 41, 7, 0],
            recommendedLight: 2,
            recommendedLayout: 0,
            wizardPage: 'debugfieldtutorial',
            initTab: 'v1',
            supports: {
                camera: true, encoder503: true, wizardV1: true, wizardV1Sp: false,
                serialLight: true, strobeLight: false, stopTimeoutLight: true, autoBrightness: true, edgeDetect: true,
                ticket: true, nonstop: false, lightband1: true, lightband2: true, escPrinter: true, zplPrinter: true,
                colorDiff: true, colorDiffManual: true, colorReader: true, colorReaderLs: true, colorReaderBle: true,
                fabricSensor: false, widthSensor: true, touchpad: true, sampleStopTasks: true, hotSlots: true
            }
        },
        1: {
            type: 1, code: 'V1Sp', fsm: 'bfsmV1Sp',
            nameZh: 'V1Sp 单线分时频闪验布机', nameEn: 'V1Sp Strobe Dual-Light',
            badgeZh: 'V1Sp 分时', badgeEn: 'V1Sp',
            summaryZh: '单线艾科分时频闪相机（正光 + 背光双路同时采集检测，配专用频闪光源控制器 devlight3）',
            recommendedCamera: 888,
            cameras: [888, 88, 0],
            recommendedLight: 0,
            recommendedLayout: 0,
            wizardPage: 'debugfieldtutorial_v1sp',
            initTab: 'v1sp',
            supports: {
                camera: true, encoder503: true, wizardV1: false, wizardV1Sp: true,
                serialLight: false, strobeLight: true, stopTimeoutLight: true, autoBrightness: true, edgeDetect: true,
                ticket: true, nonstop: true, lightband1: true, lightband2: true, escPrinter: true, zplPrinter: true,
                colorDiff: true, colorDiffManual: false, colorReader: true, colorReaderLs: false, colorReaderBle: false,
                fabricSensor: false, widthSensor: true, touchpad: true, sampleStopTasks: false, hotSlots: false
            }
        },
        12: {
            type: 12, code: 'V1Cam4', fsm: 'bfsmV1Cam4',
            nameZh: 'V1Cam4 单线四路 8K 拼接验布机', nameEn: 'V1Cam4 Quad-8K Stitch',
            badgeZh: 'V1Cam4 四拼', badgeEn: 'V1Cam4',
            summaryZh: '宽幅单线 4 台艾科 8K 线阵裁剪拼接（IKapCamera2Crop + 串口顶光 + 多线程并行检测）',
            recommendedCamera: 82,
            cameras: [82, 81, 811, 88],
            recommendedLight: 2,
            recommendedLayout: 0,
            wizardPage: 'debugfieldtutorial',
            initTab: 'common',
            supports: {
                camera: true, encoder503: false, wizardV1: true, wizardV1Sp: false,
                serialLight: true, strobeLight: false, stopTimeoutLight: false, autoBrightness: true, edgeDetect: true,
                ticket: true, nonstop: false, lightband1: false, lightband2: false, escPrinter: true, zplPrinter: true,
                colorDiff: true, colorDiffManual: false, colorReader: true, colorReaderLs: false, colorReaderBle: false,
                fabricSensor: false, widthSensor: true, touchpad: false, sampleStopTasks: false, hotSlots: false
            }
        },
        26: {
            type: 26, code: 'Doubleside', fsm: 'bfsmDoubleside',
            nameZh: 'Doubleside 双面验布机', nameEn: 'Doubleside Dual-Surface',
            badgeZh: '双面检测', badgeEn: 'Doubleside',
            summaryZh: '正反双面两路艾科二代相机 + 双串口沃德普光源 + Common 跨图合批流水线',
            recommendedCamera: 81,
            cameras: [81, 82],
            recommendedLight: 2,
            recommendedLayout: 2,
            wizardPage: '',
            initTab: 'doubleside',
            supports: {
                camera: true, encoder503: true, wizardV1: false, wizardV1Sp: false,
                serialLight: true, strobeLight: false, stopTimeoutLight: true, autoBrightness: true, edgeDetect: true,
                ticket: true, nonstop: true, lightband1: true, lightband2: true, escPrinter: true, zplPrinter: true,
                colorDiff: true, colorDiffManual: false, colorReader: true, colorReaderLs: false, colorReaderBle: false,
                fabricSensor: false, widthSensor: true, touchpad: false, sampleStopTasks: false, hotSlots: false
            }
        },
        23: {
            type: 23, code: 'V1Online', fsm: 'bfsmV1Online',
            nameZh: 'V1Online 单线在线加装机型', nameEn: 'V1Online Retrofit',
            badgeZh: 'V1 在线加装', badgeEn: 'V1Online',
            summaryZh: '产线加装单线检测模式（支持 PLC 字 75 有无布传感器联动、串口顶光与创联灯带）',
            recommendedCamera: 8,
            cameras: [8, 1, 4, 42, 41, 7, 0],
            recommendedLight: 2,
            recommendedLayout: 0,
            wizardPage: 'debugfieldtutorial',
            initTab: 'common',
            supports: {
                camera: true, encoder503: false, wizardV1: true, wizardV1Sp: false,
                serialLight: true, strobeLight: false, stopTimeoutLight: false, autoBrightness: true, edgeDetect: true,
                ticket: true, nonstop: false, lightband1: true, lightband2: false, escPrinter: false, zplPrinter: false,
                colorDiff: true, colorDiffManual: false, colorReader: true, colorReaderLs: false, colorReaderBle: false,
                fabricSensor: true, widthSensor: true, touchpad: false, sampleStopTasks: false, hotSlots: false
            }
        },
        11: {
            type: 11, code: 'V1SpOnline', fsm: 'bfsmV1SpOnline',
            nameZh: 'V1SpOnline 分时频闪在线加装', nameEn: 'V1SpOnline Strobe Retrofit',
            badgeZh: '分时在线加装', badgeEn: 'V1SpOnline',
            summaryZh: 'AI 无人化/在线加装分时频闪机型（正背光分时相机 + 频闪光源 + 有无布传感器 + ESC 打印）',
            recommendedCamera: 888,
            cameras: [888, 8, 9, 88],
            recommendedLight: 0,
            recommendedLayout: 0,
            wizardPage: 'debugfieldtutorial_v1sp',
            initTab: 'v1sp',
            supports: {
                camera: true, encoder503: false, wizardV1: false, wizardV1Sp: true,
                serialLight: false, strobeLight: true, stopTimeoutLight: false, autoBrightness: true, edgeDetect: true,
                ticket: true, nonstop: false, lightband1: false, lightband2: false, escPrinter: true, zplPrinter: true,
                colorDiff: true, colorDiffManual: false, colorReader: false, colorReaderLs: false, colorReaderBle: false,
                fabricSensor: true, widthSensor: true, touchpad: false, sampleStopTasks: false, hotSlots: false
            }
        },
        25: {
            type: 25, code: 'Hengtian', fsm: 'bfsmDual2',
            nameZh: 'Hengtian 恒田双线加装机型', nameEn: 'Hengtian Dual-Line',
            badgeZh: '恒田双线', badgeEn: 'Dual2',
            summaryZh: '顶部单线正光（串口光源）+ 底部分时正背光（频闪光源）三路检测加装机型',
            recommendedCamera: 81,
            cameras: [81, 888],
            recommendedLight: 2,
            recommendedLayout: 2,
            wizardPage: '',
            initTab: 'dual2',
            supports: {
                camera: true, encoder503: false, wizardV1: false, wizardV1Sp: false,
                serialLight: true, strobeLight: true, stopTimeoutLight: false, autoBrightness: true, edgeDetect: true,
                ticket: true, nonstop: false, lightband1: false, lightband2: false, escPrinter: true, zplPrinter: true,
                colorDiff: true, colorDiffManual: false, colorReader: true, colorReaderLs: false, colorReaderBle: false,
                fabricSensor: true, widthSensor: true, touchpad: false, sampleStopTasks: false, hotSlots: false
            }
        },
        34: {
            type: 34, code: 'Debug', fsm: 'bfsmDebug',
            nameZh: '调试机台（无相机电控联调）', nameEn: 'Debug Bench (No Camera)',
            badgeZh: '无相机调试台', badgeEn: 'DebugBench',
            summaryZh: '不加载任何相机与图像链路，专用于车间电控 PLC、串口光源、灯带、打印机与触摸板联调',
            recommendedCamera: 0,
            cameras: [0],
            recommendedLight: 2,
            recommendedLayout: 0,
            wizardPage: '',
            initTab: 'common',
            supports: {
                camera: false, encoder503: false, wizardV1: false, wizardV1Sp: false,
                serialLight: true, strobeLight: false, stopTimeoutLight: true, autoBrightness: false, edgeDetect: false,
                ticket: true, nonstop: false, lightband1: true, lightband2: false, escPrinter: true, zplPrinter: true,
                colorDiff: false, colorDiffManual: false, colorReader: true, colorReaderLs: false, colorReaderBle: false,
                fabricSensor: false, widthSensor: true, touchpad: true, sampleStopTasks: false, hotSlots: false
            }
        },
        22: {
            type: 22, code: 'Dual', fsm: 'bfsmDualV1',
            nameZh: 'Dual 旧版双线检测（历史机型）', nameEn: 'Legacy Dual-Line',
            badgeZh: '旧双线', badgeEn: 'DualV1',
            summaryZh: '早期双 DALSA/海康相机 + 双串口光源测试机型',
            recommendedCamera: 1,
            cameras: [1, 4],
            recommendedLight: 2,
            recommendedLayout: 2,
            wizardPage: '',
            initTab: 'common',
            supports: {
                camera: true, encoder503: false, wizardV1: false, wizardV1Sp: false,
                serialLight: true, strobeLight: false, stopTimeoutLight: false, autoBrightness: false, edgeDetect: true,
                ticket: true, nonstop: false, lightband1: false, lightband2: false, escPrinter: false, zplPrinter: false,
                colorDiff: false, colorDiffManual: false, colorReader: false, colorReaderLs: false, colorReaderBle: false,
                fabricSensor: false, widthSensor: true, touchpad: false, sampleStopTasks: false, hotSlots: false
            }
        },
        33: {
            type: 33, code: 'Area', fsm: 'bfsmAreaV1',
            nameZh: 'Area 面阵拼接机型 (bfsmAreaV1)', nameEn: 'Area Stitch Camera (bfsmAreaV1)',
            badgeZh: '面阵拼接', badgeEn: 'AreaV1',
            summaryZh: '面阵多路拼接检测机型（IKapCamera2AreaV2 / SimCameraAreaV2），支持定时/PLC触发采集与完整外设槽位',
            recommendedCamera: 81,
            cameras: [81, 41, 0],
            recommendedLight: 2,
            recommendedLayout: 0,
            wizardPage: '',
            initTab: 'common',
            supports: {
                camera: true, encoder503: true, wizardV1: false, wizardV1Sp: false,
                serialLight: true, strobeLight: false, stopTimeoutLight: true, autoBrightness: true, edgeDetect: true,
                ticket: true, nonstop: true, lightband1: true, lightband2: true, escPrinter: true, zplPrinter: false,
                colorDiff: true, colorDiffManual: false, colorReader: true, colorReaderLs: true, colorReaderBle: true,
                fabricSensor: false, widthSensor: true, touchpad: true, sampleStopTasks: true, hotSlots: true
            }
        }
    };

    function parseNavNum(sv, key, defVal) {
        if (!sv || sv[key] === undefined || sv[key] === null || sv[key] === '') return defVal;
        var n = Number(sv[key]);
        return Number.isFinite(n) ? n : defVal;
    }

    function parseNavBool(sv, key, defOn) {
        if (!sv || sv[key] === undefined || sv[key] === null || sv[key] === '') return !!defOn;
        var raw = sv[key];
        return raw === true || raw === 1 || raw === '1' || String(raw).toLowerCase() === 'true';
    }

    function getDebugMachineProfile(mp) {
        var n = Number(mp);
        if (Number.isFinite(n) && MACHINE_PROFILES[n]) return MACHINE_PROFILES[n];
        return null;
    }

    function isCameraTabSupported(pageId, prof, mp, camType) {
        if (!prof || !prof.supports.camera) return false;
        if (pageId === 'debugcameratypes') return true;
        if (mp === 25) {
            return pageId === 'camera-doubleside' || pageId === 'camera-ikap2sp';
        }
        var cams = prof.cameras || [];
        var validSelected = camType > 0 && cams.indexOf(camType) >= 0;
        if (validSelected) {
            if (pageId === 'camera-ikap') return camType === 8 && mp !== 11;
            if (pageId === 'camera-ikap2sp') return camType === 888 || mp === 1 || mp === 11;
            if (pageId === 'camera-doubleside') return camType === 81 || camType === 82 || camType === 811 || (mp === 12 && camType === 88);
            if (pageId === 'camera-dalsa') return camType === 1;
            if (pageId === 'camera-other') return camType === 4 || camType === 41 || camType === 42 || camType === 7;
            return true;
        }
        if (camType === 0 && cams.indexOf(0) >= 0 && cams.length === 1) return false;
        if (pageId === 'camera-ikap') return cams.indexOf(8) >= 0 && mp !== 11;
        if (pageId === 'camera-ikap2sp') return cams.indexOf(888) >= 0 || mp === 1 || mp === 11;
        if (pageId === 'camera-doubleside') return cams.indexOf(81) >= 0 || cams.indexOf(82) >= 0 || cams.indexOf(811) >= 0;
        if (pageId === 'camera-dalsa') return cams.indexOf(1) >= 0;
        if (pageId === 'camera-other') {
            return cams.indexOf(4) >= 0 || cams.indexOf(41) >= 0 || cams.indexOf(42) >= 0 || cams.indexOf(7) >= 0;
        }
        return true;
    }

    function isDebugPageSupported(pageId, sv) {
        if (!pageId || pageId === 'debug' || pageId === 'debug-main' || pageId === 'debugmachineconfig') return true;
        if (!sv || typeof sv !== 'object') return true;
        var mp = parseNavNum(sv, 'MachineProject', 0);
        var prof = getDebugMachineProfile(mp);
        if (!prof) return true;
        var sup = prof.supports;
        var camType = parseNavNum(sv, 'CameraDeviceType', prof.recommendedCamera);
        var lightType = parseNavNum(sv, 'LightDeviceType', prof.recommendedLight || 2);
        var bandType = parseNavNum(sv, 'LightBandDeviceType', 0);
        var nonstop = parseNavBool(sv, 'IsEnabledTicketWithNotStop', false);

        // Overview & Wizards
        if (pageId === 'debugfieldtutorial') return !!sup.wizardV1;
        if (pageId === 'debugfieldtutorial_v1sp') return !!sup.wizardV1Sp;

        // PLC & Sync
        if (pageId === 'debugencoder503') return !!sup.encoder503;

        // Camera & Image
        if (pageId === 'debugcameraarea') {
            return !!sup.camera;
        }
        if (pageId === 'debugcameratypes' || pageId === 'camera-ikap' || pageId === 'camera-ikap2sp' ||
            pageId === 'camera-doubleside' || pageId === 'camera-dalsa' || pageId === 'camera-other') {
            return isCameraTabSupported(pageId, prof, mp, camType);
        }
        if (pageId === 'debugimg' || pageId === 'debug_image' || pageId === 'debug_imgtemps' || pageId === 'debugadddefect') {
            return !!sup.camera;
        }

        // Detection & Lighting
        if (pageId === 'debugautobrightness') return !!sup.autoBrightness;
        if (pageId === 'debugedgedetect') return !!sup.edgeDetect;
        if (pageId === 'debugdefectmerge' || pageId === 'debugdetectrange') return !!sup.camera;
        if (pageId === 'debuglight') return !!sup.serialLight;
        if (pageId === 'debuglight3') return !!sup.strobeLight;
        if (pageId === 'debug_stop_timeout_light') return !!sup.stopTimeoutLight;

        // Labeling, Lightband & Printers
        if (pageId === 'debugticket') return !!sup.ticket;
        if (pageId === 'debugnonstop' || pageId === 'debugnonstop_keyence') {
            return !!sup.nonstop || (mp === 24 && nonstop);
        }
        if (pageId === 'debugdefectmap') return !!sup.camera;
        if (pageId === 'debuglightband') {
            if (!sup.lightband1) return false;
            if ((mp === 0 || mp === 24) && nonstop) return false;
            return bandType === 0 || bandType === 1;
        }
        if (pageId === 'debuglightband2') {
            if (!sup.lightband2) return false;
            if ((mp === 0 || mp === 24) && nonstop) return false;
            return bandType === 0 || bandType === 2;
        }
        if (pageId === 'debugprinter') return !!sup.escPrinter;
        if (pageId === 'debugZplPrinter') return !!sup.zplPrinter;

        // Color, Sensors & Input
        if (pageId === 'colordiff') return !!sup.colorDiff;
        if (pageId === 'colordiffmanual') return !!sup.colorDiffManual;
        if (pageId === 'debugcolorreader') return !!sup.colorReader;
        if (pageId === 'debugcolorreaderls') return !!sup.colorReaderLs;
        if (pageId === 'debugcolorreaderble') return !!sup.colorReaderBle;
        if (pageId === 'debugwidthsensor' || pageId === 'debugclothwidths') return !!sup.widthSensor;
        if (pageId === 'fabricsensor') return !!sup.fabricSensor;
        if (pageId === 'debugtouchpad') return !!sup.touchpad;

        // Tasks & Diagnostics
        if (pageId === 'debugtasks-sample') return !!sup.sampleStopTasks;
        if (pageId === 'debugtasks-label') return !!(sup.nonstop || sup.lightband1);
        if (pageId === 'debugtasks-light') return !!(sup.serialLight || sup.strobeLight);
        if (pageId === 'debugtasks-algo') return !!sup.camera;
        if (pageId === 'debugimagepool') return !!sup.camera;

        return true;
    }

    var NAV_GROUPS = [
        {
            id: 'overview',
            titleKey: 'groupOverview',
            sections: [
                {
                    items: [
                        { page: 'debugmachineconfig', href: '/views/debugmachineconfig', titleKey: 'navDebugMachineConfig' },
                        { page: 'debugmachine', href: '/views/debugmachine', titleKey: 'navDebugMachine' },
                        { page: 'debugfieldtutorial', href: '/views/debugfieldtutorial', titleKey: 'navDebugFieldTutorial' },
                        { page: 'debugfieldtutorial_v1sp', href: '/views/debugfieldtutorial_v1sp', titleKey: 'navDebugFieldTutorialV1Sp' },
                        { page: 'debugopenagent', href: '/views/debugopenagent', titleKey: 'navDebugOpenAgent' }
                    ]
                }
            ]
        },
        {
            id: 'main',
            titleKey: 'groupMain',
            sections: [
                {
                    titleKey: 'subPlcLive',
                    items: [
                        { page: 'plcstatus', href: '/views/v1_plcstatus', titleKey: 'navPLCStatus' },
                        { page: 'debugalarms', href: '/views/debugalarms', titleKey: 'navDebugAlarms' },
                        { page: 'plctool', href: '/views/plctool', titleKey: 'navDebugPLC' },
                        { page: 'debugencoder503', href: '/views/debugencoder503', titleKey: 'navDebugEncoder503' }
                    ]
                },
                {
                    titleKey: 'subPlcRegisters',
                    items: [
                        { page: 'plc', href: '/views/plc', titleKey: 'navDebugPlcLive' },
                        { page: 'plcregisters', href: '/views/plcregisters', titleKey: 'navPLCRegisters' },
                        { page: 'debugplcregisters', href: '/views/debugplcregisters', titleKey: 'navDebugPlcRegisters' }
                    ]
                }
            ]
        },
        {
            id: 'cameraimage',
            titleKey: 'groupCameraImage',
            twoCol: true,
            sections: [
                {
                    col: 0,
                    titleKey: 'subCameraOverview',
                    items: [
                        { page: 'debugcameratypes', href: '/views/debugcameratypes', titleKey: 'navDebugCameraTypes' },
                        { page: 'debugcameraarea', href: '/views/debugcameraarea', label: '面阵拼接 (AreaV2)' },
                        { page: 'camera-ikap', href: '/views/debugcameratypes?profile=ikap', label: '艾科主力 (IKap 8)' },
                        { page: 'camera-ikap2sp', href: '/views/debugcameratypes?profile=ikap2_sp', label: '分时频闪 (V1Sp 888)' },
                        { page: 'camera-doubleside', href: '/views/debugcameratypes?profile=ikap2_multi', label: '双面/四路 (81/82)' },
                        { page: 'camera-dalsa', href: '/views/debugcameratypes?profile=dalsa', label: 'DALSA 经典 (1)' },
                        { page: 'camera-other', href: '/views/debugcameratypes?profile=other', label: '其他 (海康/度申)' }
                    ]
                },
                {
                    col: 1,
                    titleKey: 'subImageDebug',
                    items: [
                        { page: 'debugimg', href: '/views/debugimg', titleKey: 'navDebugImg' },
                        { page: 'debug_image', href: '/views/debug_image', titleKey: 'navDebugImage' },
                        { page: 'debug_imgtemps', href: '/views/debug_imgtemps', titleKey: 'navDebugImgTemps' },
                        { page: 'debugadddefect', href: '/views/debugadddefect', titleKey: 'navDebugAddDefect' }
                    ]
                }
            ]
        },
        {
            id: 'detectionlight',
            titleKey: 'groupDetectionLight',
            sections: [
                {
                    titleKey: 'subDetection',
                    items: [
                        { page: 'debugdetector', href: '/views/debugdetector', titleKey: 'navDebugDetector' },
                        { page: 'debugautobrightness', href: '/views/debugautobrightness', titleKey: 'navDebugAutoBrightness' },
                        { page: 'debugmodel', href: '/views/debugmodel', titleKey: 'navDebugModel' },
                        { page: 'debugyolo', href: '/views/debugyolo', titleKey: 'navDebugYolo' },
                        { page: 'debugdefectmerge', href: '/views/debugdefectmerge', titleKey: 'navDebugDefectMerge' },
                        { page: 'debugdetectrange', href: '/views/debugdetectrange', titleKey: 'navDebugDetectRange' },
                        { page: 'debugedgedetect', href: '/views/debugedgedetect', titleKey: 'navDebugEdgeDetect' }
                    ]
                },
                {
                    titleKey: 'subLightSource',
                    items: [
                        { page: 'debuglight', href: '/views/debuglight', titleKey: 'navDebugLight' },
                        { page: 'debuglight3', href: '/views/debuglight3', titleKey: 'navDebugLight3' },
                        { page: 'debug_stop_timeout_light', href: '/views/debug_stop_timeout_light', titleKey: 'navDebugStopTimeoutLight' }
                    ]
                }
            ]
        },
        {
            id: 'labelprint',
            titleKey: 'groupLabelPrint',
            sections: [
                {
                    titleKey: 'subLabel',
                    items: [
                        { page: 'debugticket', href: '/views/debugticket', titleKey: 'navDebugTicket' },
                        { page: 'debugnonstop', href: '/views/debugnonstop', titleKey: 'navDebugNonStop' },
                        { page: 'debugnonstop_keyence', href: '/views/debugnonstop_keyence', titleKey: 'navDebugNonStopKeyence' },
                        { page: 'debugdefectmap', href: '/views/debugdefectmap', titleKey: 'navDebugDefectMap' }
                    ]
                },
                {
                    titleKey: 'subLightBand',
                    items: [
                        { page: 'debuglightband', href: '/views/debuglightband', titleKey: 'navLightBand' },
                        { page: 'debuglightband2', href: '/views/debuglightband2', titleKey: 'navLightBand2' }
                    ]
                },
                {
                    titleKey: 'subPrinter',
                    items: [
                        { page: 'debugprinter', href: '/views/debugprinter', titleKey: 'navDebugPrinter' },
                        { page: 'debugZplPrinter', href: '/views/debugZplPrinter', titleKey: 'navDebugZplPrinter' }
                    ]
                }
            ]
        },
        {
            id: 'colorsensor',
            titleKey: 'groupColorSensor',
            sections: [
                {
                    titleKey: 'subColor',
                    items: [
                        { page: 'colordiff', href: '/views/colordiff', titleKey: 'navDebugColorDiff' },
                        { page: 'colordiffmanual', href: '/views/colordiffmanual', titleKey: 'navDebugColorDiffManual' },
                        { page: 'debugcolorreader', href: '/views/debugcolorreader', titleKey: 'navDebugColorReader' },
                        { page: 'debugcolorreaderls', href: '/views/debugcolorreaderls', titleKey: 'navDebugColorReaderLs' },
                        { page: 'debugcolorreaderble', href: '/views/debugcolorreaderble', titleKey: 'navDebugColorReaderBle' }
                    ]
                },
                {
                    titleKey: 'subSensorWidth',
                    items: [
                        { page: 'debugwidthsensor', href: '/views/debugwidthsensor', titleKey: 'navDebugWidthSensor' },
                        { page: 'fabricsensor', href: '/views/fabricsensor', titleKey: 'navFabricSensor' },
                        { page: 'debugclothwidths', href: '/views/debugclothwidths', titleKey: 'navDebugClothWidth' }
                    ]
                },
                {
                    titleKey: 'subInputAux',
                    items: [
                        { page: 'debugtouchpad', href: '/views/debugtouchpad', titleKey: 'navDebugTouchpad' },
                        { page: 'debug_mouse', href: '/views/debug_mouse', titleKey: 'navDebugMouse' }
                    ]
                }
            ]
        },
        {
            id: 'tasks',
            titleKey: 'groupTasks',
            sections: [
                {
                    titleKey: 'subTasksCenter',
                    items: [
                        { page: 'debugtasks', href: '/views/debugtasks', titleKey: 'navDebugTasks' }
                    ]
                }
            ]
        },
        {
            id: 'config',
            titleKey: 'groupConfig',
            sections: [
                {
                    titleKey: 'subDefectMachine',
                    items: [
                        { page: 'custom_defects', href: '/views/v1_customdefects', titleKey: 'navCustomDefects' },
                        { page: 'defect_order', href: '/views/defect_order', titleKey: 'navDefectOrder' },
                        { page: 'debugdefectdefault', href: '/views/debugdefectdefault', titleKey: 'navDebugDefectDefault' },
                        { page: 'debuguisettings', href: '/views/debuguisettings', titleKey: 'navDebugUiSettings' },
                        { page: 'debugstopsettings', href: '/views/debugstopsettings', titleKey: 'navDebugStopSettings' },
                        { page: 'db_syssetvalue', href: '/views/db_syssetvalue', titleKey: 'navDbSysSetValue' }
                    ]
                },
                {
                    titleKey: 'subReportErp',
                    items: [
                        { page: 'debugsheet', href: '/views/debugsheet', titleKey: 'navDebugSheet' },
                        { page: 'debugreport', href: '/views/debugreport', titleKey: 'navDebugReport' },
                        { page: 'erpinterface_files', href: '/views/erpinterface_files', titleKey: 'navErpInterfaceFiles' },
                        { page: 'debugerp', href: '/views/debugerp', titleKey: 'navDebugErp' }
                    ]
                }
            ]
        },
        {
            id: 'monitor',
            titleKey: 'groupMonitorTools',
            sections: [
                {
                    titleKey: 'subRuntimeMonitor',
                    items: [
                        { page: 'debug-main', href: '/views/debug?page=debug-main', titleKey: 'navDebugMain' },
                        { page: 'debugqueuemonitor', href: '/views/debugqueuemonitor', titleKey: 'navDebugQueueMonitor' },
                        { page: 'debugimagepool', href: '/views/debugimagepool', titleKey: 'navDebugImagePool' },
                        { page: 'debug_performance', href: '/newviews/debug_performance', titleKey: 'navDebugPerf' },
                        { page: 'debugoperations', href: '/views/debugoperations', titleKey: 'navDebugOperations' },
                        { page: 'debugsystem', href: '/views/debugsystem', titleKey: 'navDebugSystem' }
                    ]
                },
                {
                    titleKey: 'subToolsIssue',
                    items: [
                        { page: 'debugbfs', href: '/views/debugbfs', titleKey: 'navDebugBFS' },
                        { page: 'debugissue', href: '/views/debugissue', titleKey: 'navDebugIssue' },
                        { page: 'issueview', href: '/views/issueview', titleKey: 'navIssueView' }
                    ]
                }
            ]
        }
    ];

    function escHtmlAttr(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function renderDropdownItemHtml(item, asListItem) {
        var text = item.titleKey
            ? '<span data-i18n="' + escHtmlAttr(item.titleKey) + '">' + escHtmlAttr(LANG.en[item.titleKey] || item.titleKey) + '</span>'
            : escHtmlAttr(item.label || item.page);
        var anchor = '<a class="dropdown-item" href="' + escHtmlAttr(item.href) + '" data-debug-nav-page="' + escHtmlAttr(item.page) + '">' + text + '</a>';
        return asListItem ? ('<li>' + anchor + '</li>') : anchor;
    }

    function renderNavGroupHtml(group) {
        var groupLabel = LANG.en[group.titleKey] || group.titleKey;
        var html = '<li class="nav-item dropdown">' +
            '<a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown" data-debug-nav-group="' + escHtmlAttr(group.id) + '">' +
            '<span data-i18n="' + escHtmlAttr(group.titleKey) + '">' + escHtmlAttr(groupLabel) + '</span></a>';
        if (group.twoCol) {
            var cols = [[], []];
            group.sections.forEach(function (sec) {
                var c = sec.col === 1 ? 1 : 0;
                cols[c].push(sec);
            });
            html += '<div class="dropdown-menu debug-nav-2col"><div class="debug-nav-cols">';
            cols.forEach(function (secList) {
                html += '<div class="debug-nav-col">';
                secList.forEach(function (sec, idx) {
                    if (idx > 0) html += '<hr class="dropdown-divider">';
                    if (sec.titleKey) {
                        var secLabel = LANG.en[sec.titleKey] || sec.titleKey;
                        html += '<h6 class="dropdown-header"><span data-i18n="' + escHtmlAttr(sec.titleKey) + '">' + escHtmlAttr(secLabel) + '</span></h6>';
                    }
                    sec.items.forEach(function (item) {
                        html += renderDropdownItemHtml(item, false);
                    });
                });
                html += '</div>';
            });
            html += '</div></div>';
        } else {
            html += '<ul class="dropdown-menu">';
            group.sections.forEach(function (sec, idx) {
                if (idx > 0) html += '<li><hr class="dropdown-divider"></li>';
                if (sec.titleKey) {
                    var secLabel = LANG.en[sec.titleKey] || sec.titleKey;
                    html += '<li class="dropdown-header"><span data-i18n="' + escHtmlAttr(sec.titleKey) + '">' + escHtmlAttr(secLabel) + '</span></li>';
                }
                sec.items.forEach(function (item) {
                    html += renderDropdownItemHtml(item, true);
                });
            });
            html += '</ul>';
        }
        html += '</li>';
        return html;
    }

    function navHtml(isMinimal) {
        var groupsHtml = isMinimal ? '' : NAV_GROUPS.map(renderNavGroupHtml).join('');
        return '' +
            '<nav class="navbar navbar-expand-lg navbar-light" id="debugNavbar">' +
            '  <div class="container-fluid px-3 px-lg-4">' +
            '    <a class="navbar-brand" href="/views/debug"><span data-i18n="navDebugPanel">Debug Panel</span></a>' +
            '    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#debugNavbarNav">' +
            '      <span class="navbar-toggler-icon"></span>' +
            '    </button>' +
            '    <div class="collapse navbar-collapse" id="debugNavbarNav">' +
            '      <ul class="navbar-nav">' +
            '        <li class="nav-item"><a class="nav-link" href="/newviews/home" data-debug-nav="home"><span data-i18n="navHome">Home</span></a></li>' +
            '        <li class="nav-item"><a class="nav-link" href="/views/debug" data-debug-nav="debug"><span data-i18n="navDebug">Debug</span></a></li>' +
            groupsHtml +
            '      </ul>' +
            '      <ul class="navbar-nav ms-auto">' +
            '        <li class="nav-item dropdown">' +
            '          <a class="nav-link dropdown-toggle debug-theme-item" href="#" id="debugNavThemeDropdown" role="button" data-bs-toggle="dropdown">' +
            '            <span class="debug-theme-dot" id="debugNavThemeDot"></span><span id="debugNavThemeLabel" data-i18n="themeDark">Dark</span>' +
            '          </a>' +
            '          <ul class="dropdown-menu dropdown-menu-end">' +
            '            <li class="dropdown-header"><span data-i18n="navTheme">Theme</span></li>' +
            '            <li><a class="dropdown-item debug-theme-item" href="#" data-debug-set-theme="dark"><span class="debug-theme-dot" style="background:#6B9AFF"></span><span data-i18n="themeDark">Dark</span></a></li>' +
            '            <li><a class="dropdown-item debug-theme-item" href="#" data-debug-set-theme="light"><span class="debug-theme-dot" style="background:#2558D4"></span><span data-i18n="themeLight">Light</span></a></li>' +
            '            <li><a class="dropdown-item debug-theme-item" href="#" data-debug-set-theme="gray"><span class="debug-theme-dot" style="background:#4B5563"></span><span data-i18n="themeGray">Gray</span></a></li>' +
            '          </ul>' +
            '        </li>' +
            '        <li class="nav-item dropdown">' +
            '          <a class="nav-link dropdown-toggle" href="#" id="debugNavLangDropdown" role="button" data-bs-toggle="dropdown"><span id="debugNavLangLabel">English</span></a>' +
            '          <ul class="dropdown-menu dropdown-menu-end">' +
            '            <li><a class="dropdown-item" href="#" data-debug-set-lang="en">English</a></li>' +
            '            <li><a class="dropdown-item" href="#" data-debug-set-lang="zh">中文</a></li>' +
            '            <li><a class="dropdown-item" href="#" data-debug-set-lang="vi">Tiếng Việt</a></li>' +
            '            <li><a class="dropdown-item" href="#" data-debug-set-lang="pt">Português</a></li>' +
            '            <li><a class="dropdown-item" href="#" data-debug-set-lang="de">Deutsch</a></li>' +
            '          </ul>' +
            '        </li>' +
            '      </ul>' +
            '    </div>' +
            '  </div>' +
            '</nav>';
    }

    function applyDebugNavLanguage() {
        var root = document.getElementById('debugNavbar');
        if (!root) return;
        root.querySelectorAll('[data-i18n]').forEach(function (el) {
            var key = el.getAttribute('data-i18n');
            if (key && t(key)) el.textContent = t(key);
        });
        var label = document.getElementById('debugNavLangLabel');
        if (label) label.textContent = LANG_LABELS[currentLang] || 'English';
        applyHtmlLang(currentLang);
        applyDocumentTitle();
        updateThemeDropdownUI();
        syncDebugNavbarHeight();
    }

    function markLegacyDebugLayout() {
        var body = document.body;
        if (!body) return;
        if (body.classList.contains('ds-body') || body.classList.contains('dl-body') || body.classList.contains('debug-overlay')) return;
        if (document.querySelector('.debug-page, .plc-page')) return;
        body.classList.add('debug-legacy');
    }

    function syncDebugNavbarHeight() {
        var mount = document.getElementById('debug-navbar');
        if (!mount) return;
        var height = Math.ceil(mount.getBoundingClientRect().height);
        document.documentElement.style.setProperty('--debug-navbar-height', height + 'px');
    }

    function bindDropdownViewport(root) {
        if (!root || root.getAttribute('data-debug-dropdown-bound') === '1') return;
        root.setAttribute('data-debug-dropdown-bound', '1');
        root.addEventListener('show.bs.dropdown', function (e) {
            var dropdown = e.target;
            if (!dropdown || !dropdown.querySelector) return;
            var toggle = dropdown.querySelector('.dropdown-toggle');
            var menu = dropdown.querySelector('.dropdown-menu');
            if (!toggle || !menu) return;
            var rect = toggle.getBoundingClientRect();
            var menuWidth = menu.classList.contains('debug-nav-2col')
                ? 480
                : Math.min(360, Math.max(menu.scrollWidth || 0, 192));
            var spaceRight = window.innerWidth - rect.left - 8;
            var spaceLeft = rect.right - 8;
            if (spaceRight < menuWidth && spaceLeft > spaceRight) {
                menu.classList.add('dropdown-menu-end');
            } else {
                menu.classList.remove('dropdown-menu-end');
            }
        });
        if (!root.getAttribute('data-debug-resize-bound')) {
            root.setAttribute('data-debug-resize-bound', '1');
            window.addEventListener('resize', syncDebugNavbarHeight);
            if (window.ResizeObserver) {
                var mount = document.getElementById('debug-navbar');
                if (mount) new ResizeObserver(syncDebugNavbarHeight).observe(mount);
            }
        }
    }

    function bindLangSwitcher(root) {
        if (!root || root.getAttribute('data-debug-lang-bound') === '1') return;
        root.setAttribute('data-debug-lang-bound', '1');
        root.addEventListener('click', function (e) {
            var item = e.target && e.target.closest ? e.target.closest('[data-debug-set-lang]') : null;
            if (!item) return;
            e.preventDefault();
            setDebugNavLanguage(item.getAttribute('data-debug-set-lang'));
        });
    }

    function bindThemeSwitcher(root) {
        if (!root || root.getAttribute('data-debug-theme-bound') === '1') return;
        root.setAttribute('data-debug-theme-bound', '1');
        root.addEventListener('click', function (e) {
            var item = e.target && e.target.closest ? e.target.closest('[data-debug-set-theme]') : null;
            if (!item) return;
            e.preventDefault();
            setDebugNavTheme(item.getAttribute('data-debug-set-theme'));
        });
    }

    function markActivePage(activePage) {
        var root = document.getElementById('debugNavbar');
        if (!root || !activePage) return;

        if (activePage === 'debug') {
            var debugLink = root.querySelector('[data-debug-nav="debug"]');
            if (debugLink) debugLink.classList.add('active');
            return;
        }

        var group = PAGE_TO_GROUP[activePage];
        if (group) {
            var groupLink = root.querySelector('[data-debug-nav-group="' + group + '"]');
            if (groupLink) groupLink.classList.add('active');
        }

        var pageLink = root.querySelector('[data-debug-nav-page="' + activePage + '"]');
        if (pageLink) pageLink.classList.add('active');
    }

    function applyLangInternal(lang, persist, emitEvent) {
        var next = normalizeDebugNavLang(lang) || 'en';
        currentLang = next;
        if (persist) {
            try { localStorage.setItem(STORAGE_KEY, next); } catch (e) { /* ignore */ }
        }
        applyDebugNavLanguage();
        if (emitEvent) {
            document.dispatchEvent(new CustomEvent('debugnav:langchange', { detail: { lang: next } }));
        }
    }

    function setDebugNavLanguage(lang) {
        pendingApiLang = false;
        applyLangInternal(lang, true, true);
    }

    function resolveLangSync() {
        var urlLang = langFromQuery();
        if (urlLang) return urlLang;
        try {
            var stored = localStorage.getItem(STORAGE_KEY);
            if (stored) return normalizeDebugNavLang(stored);
        } catch (e) { /* ignore */ }
        return 'en';
    }

    function fetchCurrentLanguage() {
        function fromJson(data) {
            if (!data) return '';
            if (data.CurrentLanguage) return normalizeDebugNavLang(data.CurrentLanguage);
            if (Array.isArray(data)) {
                for (var i = 0; i < data.length; i++) {
                    var row = data[i];
                    if (row && (row.KeyName === 'CurrentLanguage' || row.key === 'CurrentLanguage')) {
                        return normalizeDebugNavLang(row.KeyValue || row.value);
                    }
                }
            }
            return '';
        }
        return fetch('/api/v0/settings/syssettings')
            .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
            .then(fromJson)
            .catch(function () {
                return fetch('/api/v0/settings/advanced')
                    .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
                    .then(fromJson)
                    .catch(function () { return ''; });
            });
    }

    function pageIdFromPath() {
        var mount = document.getElementById('debug-navbar');
        if (mount) {
            var explicit = mount.getAttribute('data-debug-active-page');
            if (explicit) return explicit;
        }
        var path = window.location.pathname.replace(/\/$/, '');
        var match = path.match(/\/(?:newviews|views)\/([^/?#]+)/);
        return match ? match[1] : null;
    }

    function isInDebugHubFrame() {
        try {
            return window.self !== window.top && !!(window.parent && window.parent.__DEBUG_HUB_SHELL__);
        } catch (e) {
            return false;
        }
    }

    function bindEmbeddedLinkDelegation() {
        if (!isInDebugHubFrame() || !document || document.documentElement.getAttribute('data-debug-hub-link-bound') === '1') {
            return;
        }
        document.documentElement.setAttribute('data-debug-hub-link-bound', '1');
        document.addEventListener('click', function (e) {
            if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            if (!link) return;
            var target = (link.getAttribute('target') || '').trim().toLowerCase();
            if (target && target !== '_self') return;
            var href = link.getAttribute('href') || '';
            if (!href || href.charAt(0) === '#') return;
            try {
                if (window.parent && typeof window.parent.openDebugHubByHref === 'function') {
                    if (window.parent.openDebugHubByHref(href)) {
                        e.preventDefault();
                    }
                }
            } catch (err) { /* ignore */ }
        });
    }

    function isDebugNavbarHidden() {
        var params = new URLSearchParams(window.location.search);
        var v = params.get('hideNavbar');
        var emb = params.get('debugEmbed');
        return v === '1' || v === 'true' || emb === '1' || emb === 'true' || isInDebugHubFrame();
    }

    function normalizeSysSettingsPayload(raw) {
        if (!raw) return null;
        if (Array.isArray(raw)) {
            var map = {};
            raw.forEach(function (row) {
                if (row && (row.KeyName || row.key)) {
                    map[row.KeyName || row.key] = (row.KeyValue !== undefined) ? row.KeyValue : row.value;
                }
            });
            return map;
        }
        if (typeof raw === 'object' && raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)) {
            return raw.data;
        }
        return typeof raw === 'object' ? raw : null;
    }

    function applyNavbarMachineFilter(sv) {
        var root = document.getElementById('debugNavbar');
        if (!root || !sv) return;
        root.querySelectorAll('[data-debug-nav-page]').forEach(function (link) {
            var pageId = link.getAttribute('data-debug-nav-page');
            var ok = isDebugPageSupported(pageId, sv);
            var holder = link.parentElement && link.parentElement.tagName === 'LI' ? link.parentElement : link;
            holder.style.display = ok ? '' : 'none';
            link.setAttribute('data-machine-supported', ok ? '1' : '0');
        });
        root.querySelectorAll('.nav-item.dropdown').forEach(function (dd) {
            var groupToggle = dd.querySelector('[data-debug-nav-group]');
            if (!groupToggle) return;
            var anyVisible = !!dd.querySelector('[data-debug-nav-page][data-machine-supported="1"]');
            dd.style.display = anyVisible ? '' : 'none';
        });
        syncDebugNavbarHeight();
    }

    function refreshNavbarMachineFilter() {
        var root = document.getElementById('debugNavbar');
        if (!root || !root.querySelector('[data-debug-nav-group]')) return Promise.resolve(null);
        return Promise.all([
            fetch('/api/v0/settings/syssettings').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
            fetch('/api/v0/debug/machine/initconfig').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
        ]).then(function (parts) {
            var sv = Object.assign({}, normalizeSysSettingsPayload(parts[0]) || {}, parts[1] || {});
            if (Object.keys(sv).length) applyNavbarMachineFilter(sv);
            return sv;
        });
    }

    function initDebugNavbar(activePage) {
        if (isDebugNavbarHidden()) {
            var hiddenMount = document.getElementById('debug-navbar');
            if (hiddenMount) {
                hiddenMount.style.display = 'none';
                hiddenMount.innerHTML = '';
            }
            document.body.classList.add('debug-no-navbar');
            document.documentElement.style.setProperty('--debug-navbar-height', '0px');
            var hiddenUrlLang = langFromQuery();
            currentLang = resolveLangSync();
            if (hiddenUrlLang) {
                try { localStorage.setItem(STORAGE_KEY, currentLang); } catch (e) { /* ignore */ }
            }
            applyHtmlLang(currentLang);
            applyDebugTheme(resolveThemeSync(), !!themeFromQuery(), false);
            markLegacyDebugLayout();
            bindEmbeddedLinkDelegation();
            return;
        }
        ensureDebugNavbarCss();
        var mount = document.getElementById('debug-navbar');
        if (!mount) return;
        activePageId = activePage || pageIdFromPath();
        skipDocumentTitle = mount.getAttribute('data-debug-own-title') === '1';
        var isMinimal = mount.getAttribute('data-debug-nav-mode') === 'minimal';
        mount.innerHTML = navHtml(isMinimal);
        var urlLang = langFromQuery();
        var storedLang = '';
        try { storedLang = normalizeDebugNavLang(localStorage.getItem(STORAGE_KEY)); } catch (e) { storedLang = ''; }
        currentLang = resolveLangSync();
        if (urlLang) {
            try { localStorage.setItem(STORAGE_KEY, currentLang); } catch (e) { /* ignore */ }
        }
        applyDebugTheme(resolveThemeSync(), !!themeFromQuery(), false);
        applyDebugNavLanguage();
        markActivePage(activePageId);
        var navbar = document.getElementById('debugNavbar');
        bindLangSwitcher(navbar);
        bindThemeSwitcher(navbar);
        bindDropdownViewport(navbar);
        markLegacyDebugLayout();
        syncDebugNavbarHeight();
        if (!isMinimal) refreshNavbarMachineFilter();

        // First visit: follow software CurrentLanguage. Later visits keep debug_lang
        // so the navbar language switcher persists across debug pages.
        pendingApiLang = !urlLang && !storedLang;
        if (!pendingApiLang) return;
        fetchCurrentLanguage().then(function (apiLang) {
            if (!pendingApiLang || !apiLang) return;
            pendingApiLang = false;
            if (apiLang !== currentLang) {
                applyLangInternal(apiLang, true, true);
            }
        });
    }

    function initDebugNavbarFromPath() {
        initDebugNavbar(pageIdFromPath());
    }

    global.isDebugNavbarHidden = isDebugNavbarHidden;
    global.initDebugNavbar = initDebugNavbar;
    global.initDebugNavbarFromPath = initDebugNavbarFromPath;
    global.setDebugNavLanguage = setDebugNavLanguage;
    global.setDebugNavTheme = setDebugNavTheme;
    global.syncDebugNavTheme = function (theme) { return applyDebugTheme(theme, false, true); };
    global.syncDebugNavLang = function (lang) { pendingApiLang = false; applyLangInternal(lang, false, true); };
    global.getDebugNavGroups = function () { return NAV_GROUPS; };
    global.getDebugMachineProfiles = function () { return MACHINE_PROFILES; };
    global.getDebugMachineProfile = getDebugMachineProfile;
    global.isDebugPageSupported = isDebugPageSupported;
    global.normalizeDebugSysSettings = normalizeSysSettingsPayload;
    global.refreshNavbarMachineFilter = refreshNavbarMachineFilter;
    global.getDebugNavTheme = function () { return currentTheme; };
    global.applyDebugNavLanguage = applyDebugNavLanguage;
    global.getDebugNavLang = function () { return currentLang; };
    global.normalizeDebugNavLang = normalizeDebugNavLang;
    global.getDebugNavT = t;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            var mount = document.getElementById('debug-navbar');
            if (mount && !mount.innerHTML.trim()) initDebugNavbarFromPath();
        });
    } else {
        var mountNow = document.getElementById('debug-navbar');
        if (mountNow && !mountNow.innerHTML.trim()) initDebugNavbarFromPath();
    }
})(window);
