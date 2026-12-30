// PLC Panel Configuration with integrated register definitions

const PLC_PANELS = {
    // mainDisplay: {
    //     title: "主显示",
    //     fields: [
    //         { id: 'main-position-value', label: '位置', type: 'float', addr: 61, unit: 'm' },
    //         { id: 'main-speed-value', label: '速度', type: 'float', addr: 18, unit: 'm/s' },
    //         { id: 'main-plc-status', label: '状态', type: 'short', addr: 10, unit: '' }
    //     ]
    // },

    realTimeStatus: {
        title: "实时状态",

        fields: [
            { id: "encoder-value", label: "编码器值", type: "int", addr: 0 },

            { id: "servo-value", label: "伺服器值", type: "float", addr: 29 },

            {
                id: "main-motor-speed",
                label: "主电机速度(m/s)",
                type: "float",
                addr: 18,
            },

            {
                id: "encoder-speed",
                label: "编码器速度(m/s)",
                type: "float",
                addr: 56,
            },

            {
                id: "tension-feedback",
                label: "送布张力反馈(N)",
                type: "float",
                addr: 62,
            },

            {
                id: "winding-tension",
                label: "收卷张力反馈(N)",
                type: "float",
                addr: 66,
            },

            { id: "width", label: "幅宽(cm)", type: "float", addr: 70 },

            { id: "real-weight", label: "称重实时重量(kg)", type: "float", addr: 11 },

            {
                id: "total-weight",
                label: "称重累计重量(kg)",
                type: "float",
                addr: 13,
            },
        ],
    },

    parameterSettings: {
        title: "参数设置",

        fields: [{
                id: "set-main-motor-speed",
                label: "主电机速度(m/s)",
                type: "float",
                addr: 18,
            },

            { id: "set-tension", label: "送布张力设定(N)", type: "float", addr: 60 },

            {
                id: "set-winding-tension",
                label: "收卷张力设定(N)",
                type: "float",
                addr: 64,
            },

            {
                id: "mode",

                label: "进布/退卷模式",

                type: "short",

                addr: 41,
            },

            {
                id: "label-encodervalueset",

                label: "编码器值设置",

                type: "int",

                addr: 82,
            },
        ],
    },

    labelMachineDebug: {
        title: "贴标机调试",

        fields: [
            { id: "current-x", label: "当前X坐标", type: "float", addr: 25 },

            { id: "current-y", label: "当前Y坐标", type: "float", addr: 29 },

            { id: "current-z", label: "当前Z坐标", type: "float", addr: 27 },

            { id: "preset-Z", label: "贴标z坐标", type: "float", addr: 54 },

            { id: "preset-coord", label: "贴标Y坐标", type: "float", addr: 38 },

            { id: "label-x", label: "贴标X坐标", type: "float", addr: 36 },

            {
                id: "label-status",

                label: "贴标完成状态",

                type: "short",

                addr: 9,
            },

            { id: "label-ticketstart", label: "通知贴标", type: "short", addr: 35 },
        ],
    },

    systemParameters: {
        title: "系统参数",

        fields: [{
                id: "Unwinding-Correction-Method",
                label: "放卷纠偏方式",
                type: "bit",
                addr: 110,
                bit: 0,
            },

            {
                id: "winding-Correction-Method",
                label: "收卷纠偏方式",
                type: "bit",
                addr: 110,
                bit: 1,
            },

            {
                id: "Is-Rewinding-Correction-Enabled",
                label: "收卷纠偏是否启用",
                type: "bit",
                addr: 110,
                bit: 2,
            },

            {
                id: "Is-Rewinding-Swing-Arm-Enabled",
                label: "收卷摆杆是否启用",
                type: "bit",
                addr: 110,
                bit: 3,
            },

            {
                id: "Is-Weighing-Enabled",
                label: "称重是否启用",
                type: "bit",
                addr: 110,
                bit: 4,
            },

            { id: "tension-speed", label: "张力差速(m/s)", type: "float", addr: 50 },

            {
                id: "fine-tension-amp-plus",
                label: "张力轴反转张力补偿",
                type: "float",
                addr: 89,
            },

            {
                id: "label-height",
                label: "贴标机下降高度(mm)",
                type: "float",
                addr: 54,
            },

            {
                id: "coarse-tension-amp-plus",
                label: "放卷摆杆设定下限",
                type: "short",
                addr: 111,
            },

            {
                id: "coarse-tension-amp-minus",
                label: "放卷摆杆设定上限",
                type: "short",
                addr: 112,
            },

            {
                id: "coarse-tension-amp-plus",
                label: "放卷摆杆模拟量反馈值",
                type: "short",
                addr: 113,
            },

            {
                id: "coarse-tension-amp-minus",
                label: "收卷摆杆设定下限",
                type: "short",
                addr: 114,
            },

            {
                id: "coarse-tension-amp-plus",
                label: "收卷摆杆设定上限",
                type: "short",
                addr: 115,
            },

            {
                id: "coarse-tension-amp-minus",
                label: "收卷摆杆模拟量反馈值",
                type: "short",
                addr: 116,
            },

            {
                id: "weight-cal-min",
                label: "称重标定设定下限",
                type: "short",
                addr: 117,
            },

            {
                id: "weight-cal-max",
                label: "称重标定设定上限",
                type: "short",
                addr: 118,
            },

            {
                id: "weight-meter-fb",
                label: "称重仪表反馈值",
                type: "short",
                addr: 119,
            },
        ],
    },

    tensionParameters: {
        title: "张力参数",

        fields: [{
                id: "tension-coef",
                label: "张力轴正转速度系数",
                type: "float",
                addr: 20,
            },

            {
                id: "fine-tension-range-plus",
                label: "张力轴反转速度系数",
                type: "float",
                addr: 85,
            },

            { id: "feed-coef", label: "放卷正转速度系数", type: "float", addr: 64 },

            {
                id: "fine-tension-range-minus",
                label: "放卷反转速度系数",
                type: "float",
                addr: 87,
            },

            { id: "feed-speed", label: "收卷正转速度系数", type: "float", addr: 52 },

            {
                id: "fine-tension-amp-minus",
                label: "收卷反转速度系数",
                type: "float",
                addr: 91,
            },

            {
                id: "coarse-tension-range-plus",
                label: "放卷摆杆反馈值",
                type: "float",
                addr: 93,
            },

            {
                id: "coarse-tension-range-minus",
                label: "放卷摆杆设定值",
                type: "float",
                addr: 95,
            },

            {
                id: "encoder-pulse-center",
                label: "编码器脉冲长度",
                type: "float",
                addr: 72,
            },
        ],
    },
};