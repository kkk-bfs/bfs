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
      {
        id: "encoder-value",
        label: "编码器值",
        type: "int",
        addr: 0,
        unit: "",
      },
      {
        id: "servo-value",
        label: "伺服器值",
        type: "float",
        addr: 29,
        unit: "",
      },

      {
        id: "main-motor-speed",
        label: "主电机速度",
        type: "float",
        addr: 18,
        unit: "m/s",
      },

      {
        id: "encoder-speed",
        label: "编码器速度",
        type: "float",
        addr: 56,
        unit: "m/s",
      },

      {
        id: "tension-feedback",
        label: "送布张力反馈",
        type: "float",
        addr: 62,
        unit: "N",
      },

      {
        id: "winding-tension",
        label: "收卷张力反馈",
        type: "float",
        addr: 66,
        unit: "N",
      },
    ],
  },

  realTimeStatus2: {
    title: "实时状态2",

    fields: [
      {
        id: "machine-state",
        label: "停止状态",
        type: "short",
        addr: 34,
        unit: "",
      },
      { id: "width", label: "幅宽", type: "float", addr: 70, unit: "cm" },

      {
        id: "real-weight",
        label: "称重实时重量",
        type: "float",
        addr: 11,
        unit: "kg",
      },

      {
        id: "total-weight",
        label: "称重累计重量",
        type: "float",
        addr: 13,
        unit: "kg",
      },
    ],
  },

  parameterSettings: {
    title: "参数设置",

    fields: [
      {
        id: "set-main-motor-speed",
        label: "主电机速度",
        type: "float",
        addr: 18,
        unit: "m/s",
      },

      {
        id: "set-tension",
        label: "送布张力设定",
        type: "float",
        addr: 60,
        unit: "N",
      },

      {
        id: "set-winding-tension",
        label: "收卷张力设定",
        type: "float",
        addr: 64,
        unit: "N",
      },

      {
        id: "mode",

        label: "进布/退卷模式",

        type: "short",

        addr: 41,
        unit: "",
      },

      {
        id: "label-encodervalueset",

        label: "编码器值设置",

        type: "int",

        addr: 82,
        unit: "",
      },
    ],
  },

  labelMachineDebug: {
    title: "贴标机调试",

    fields: [
      {
        id: "current-x",
        label: "当前X坐标",
        type: "float",
        addr: 25,
        unit: "mm",
      },

      {
        id: "current-y",
        label: "当前Y坐标",
        type: "float",
        addr: 29,
        unit: "mm",
      },

      {
        id: "current-z",
        label: "当前Z坐标",
        type: "float",
        addr: 27,
        unit: "mm",
      },

      {
        id: "preset-Z",
        label: "贴标z坐标",
        type: "float",
        addr: 54,
        unit: "mm",
      },

      {
        id: "preset-coord",
        label: "贴标Y坐标",
        type: "float",
        addr: 38,
        unit: "mm",
      },

      {
        id: "label-x",
        label: "贴标X坐标",
        type: "float",
        addr: 36,
        unit: "mm",
      },

      {
        id: "label-status",

        label: "贴标完成状态",

        type: "short",

        addr: 9,
        unit: "",
      },

      {
        id: "label-ticketstart",
        label: "通知贴标",
        type: "bit",
        addr: 35,
        bit: 0,
      },
    ],
  },

  systemParameters: {
    title: "系统参数",

    fields: [
      {
        id: "Unwinding-Correction-Method",
        label: "放卷纠偏方式",
        type: "correctionMethod",
        addr: 110,
        bit: 0,
        offLabel: "电缸纠偏",
        onLabel: "齿轮齿条纠偏",
      },

      {
        id: "winding-Correction-Method",
        label: "收卷纠偏方式",
        type: "correctionMethod",
        addr: 110,
        bit: 1,
        offLabel: "电缸纠偏",
        onLabel: "齿轮齿条纠偏",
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

      {
        id: "Unwind-Or-Infeed",
        label: "放卷/进布架",
        type: "correctionMethod",
        addr: 110,
        bit: 5,
        offLabel: "放卷",
        onLabel: "进布架",
      },

      {
        id: "Fold-Cloth-Mode",
        label: "叠布方式",
        type: "correctionMethod",
        addr: 110,
        bit: 6,
        offLabel: "普通叠布",
        onLabel: "带蒸汽叠布",
      },

      {
        id: "Unwind-Motor-Mode",
        label: "放卷方式",
        type: "correctionMethod",
        addr: 110,
        bit: 7,
        offLabel: "普通放卷",
        onLabel: "双电机放卷",
      },

      { id: "tension-speed", label: "叠布电机速度系数", type: "float", addr: 50 },

      {
        id: "fine-tension-amp-plus",
        label: "张力轴反转张力补偿",
        type: "float",
        addr: 89,
      },

      {
        id: "label-height",
        label: "贴标机下降高度",
        type: "float",
        addr: 54,
        unit: "mm",
      },

      {
        id: "set-dust-fan-freq",
        label: "除尘风机频率设置",
        type: "short",
        addr: 69,
        unit: "Hz",
      },

      {
        id: "area-light-switch",
        label: "面阵光源开关控制",
        type: "shortSwitch",
        addr: 74,
      },
    ],
  },

  systemParameters2: {
    title: "系统参数2",

    fields: [
      {
        id: "coarse-tension-amp-plus1",
        label: "放卷摆杆设定下限",
        type: "short",
        addr: 111,
      },

      {
        id: "coarse-tension-amp-minus1",
        label: "放卷摆杆设定上限",
        type: "short",
        addr: 112,
      },

      {
        id: "coarse-tension-amp-plus2",
        label: "放卷摆杆模拟量反馈值",
        type: "short",
        addr: 113,
      },

      {
        id: "coarse-tension-amp-minus2",
        label: "收卷摆杆设定下限",
        type: "short",
        addr: 114,
      },

      {
        id: "coarse-tension-amp-plus3",
        label: "收卷摆杆设定上限",
        type: "short",
        addr: 115,
      },

      {
        id: "coarse-tension-amp-minus3",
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

      {
        id: "labelstoprange",
        label: "停机偏移",
        type: "float",
        addr: 120,
      },
    ],
  },

  tensionParameters: {
    title: "张力参数",

    fields: [
      {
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

      { id: "feed-coef", label: "放卷正转速度系数", type: "float", addr: 23 },

      {
        id: "fine-tension-range-minus",
        label: "放卷反转速度系数",
        type: "float",
        addr: 87,
      },

      {
        id: "feed-coef-2",
        label: "放卷电机2正转速度系数",
        type: "float",
        addr: 101,
      },

      {
        id: "feed-coef-2-rev",
        label: "放卷电机2反转速度系数",
        type: "float",
        addr: 103,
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
        unit: "mm",
      },
    ],
  },

  manualControl: {
    title: "收放卷点动控制",
    fields: [
      {
        id: "unwinding-correction-forward",
        label: "放卷纠偏正转向右动",
        type: "bit",
        addr: 145,
        bit: 0,
      },
      {
        id: "unwinding-correction-reverse",
        label: "放卷纠偏反转向左动",
        type: "bit",
        addr: 145,
        bit: 1,
      },
      {
        id: "winding-correction-forward",
        label: "收卷纠偏正转向右动",
        type: "bit",
        addr: 145,
        bit: 2,
      },
      {
        id: "winding-correction-reverse",
        label: "收卷纠偏反转向左动",
        type: "bit",
        addr: 145,
        bit: 3,
      },
    ]
  }
};

// Helper function to get register info by field ID
function getRegisterByFieldId(fieldId) {
  for (const panelKey in PLC_PANELS) {
    const panel = PLC_PANELS[panelKey];
    for (const field of panel.fields) {
      if (field.id === fieldId) {
        if (field.type === "bit" || field.type === "correctionMethod") {
          return {
            addr: field.addr,
            type: "bit",
            bit: field.bit,
          };
        }

        if (field.type === "shortSwitch") {
          return {
            addr: field.addr,
            type: "short",
          };
        }

        return {
          addr: field.addr,
          type: field.type,
        };
      }
    }
  }
  return null;
}

function updateCorrectionMethodButton(toggle, isOn) {
  const value = isOn ? "1" : "0";
  toggle.dataset.value = value;
  toggle.classList.toggle("method-on", !!isOn);
  const offSeg = toggle.querySelector(".segment-off");
  const onSeg = toggle.querySelector(".segment-on");
  if (offSeg) offSeg.classList.toggle("active", !isOn);
  if (onSeg) onSeg.classList.toggle("active", !!isOn);
  const valueEl = document.getElementById(`${toggle.id}-value`);
  if (valueEl) {
    valueEl.textContent = value;
  }
}

// Function to generate panel HTML
function generatePanelHTML(panelConfig) {
  const panel = document.createElement("div");
  panel.className = "panel";

  // Add panel title
  const titleDiv = document.createElement("div");
  titleDiv.className = "panel-title";
  titleDiv.textContent = panelConfig.title;
  panel.appendChild(titleDiv);

  // Add fields
  panelConfig.fields.forEach((field) => {
    const formGroup = document.createElement("div");
    formGroup.className =
      field.type === "correctionMethod" ? "form-group correction-field" : "form-group";

    // Add label
    const label = document.createElement("label");
    label.className = "form-label";
    const labelText = document.createElement("span");
    labelText.className = "form-label-text";
    labelText.textContent = field.label;
    label.appendChild(labelText);

    label.setAttribute("for", field.id);
    formGroup.appendChild(label);

    // Create input wrapper
    const inputWrapper = document.createElement("div");
    inputWrapper.className = "input-wrapper";

    if (field.type === "correctionMethod") {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "correction-method-toggle";
      toggle.id = field.id;
      toggle.dataset.offLabel = field.offLabel || "电缸纠偏";
      toggle.dataset.onLabel = field.onLabel || "齿轮齿条纠偏";

      const offSeg = document.createElement("span");
      offSeg.className = "correction-method-segment segment-off";
      offSeg.textContent = toggle.dataset.offLabel;

      const onSeg = document.createElement("span");
      onSeg.className = "correction-method-segment segment-on";
      onSeg.textContent = toggle.dataset.onLabel;

      toggle.appendChild(offSeg);
      toggle.appendChild(onSeg);
      updateCorrectionMethodButton(toggle, false);
      inputWrapper.appendChild(toggle);

      const valueSpan = document.createElement("span");
      valueSpan.className = "correction-method-value";
      valueSpan.id = `${field.id}-value`;
      valueSpan.textContent = "0";
      inputWrapper.appendChild(valueSpan);
    } else if (field.type === "bit" || field.type === "shortSwitch") {
      // Create toggle switch for bit / shortSwitch type
      const toggleSwitch = document.createElement("label");
      toggleSwitch.className = "switch";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = field.id;

      const slider = document.createElement("span");
      slider.className = "slider";

      toggleSwitch.appendChild(checkbox);
      toggleSwitch.appendChild(slider);
      inputWrapper.appendChild(toggleSwitch);
    } else {
      // Create regular text input for other types
      const input = document.createElement("input");
      input.type = "text";
      input.className = "form-input display-only";
      input.id = field.id;
      input.setAttribute("readonly", true);

      const valueBox = document.createElement("div");
      valueBox.className = "value-with-unit";
      valueBox.appendChild(input);
      if (field.unit) {
        const unitSpan = document.createElement("span");
        unitSpan.className = "param-unit";
        unitSpan.textContent = `[${field.unit}]`;
        valueBox.appendChild(unitSpan);
      }
      inputWrapper.appendChild(valueBox);
    }

    // Enter icon only for editable text fields
    if (field.type !== "bit" && field.type !== "shortSwitch" && field.type !== "correctionMethod") {
      const enterIcon = document.createElement("span");
      enterIcon.className = "enter-icon";
      enterIcon.id = `${field.id}-enter`;
      enterIcon.textContent = "↵";
      inputWrapper.appendChild(enterIcon);
    }

    formGroup.appendChild(inputWrapper);
    panel.appendChild(formGroup);
  });

  return panel;
}

// Function to initialize all panels
function initializePanels() {
  const panelContainer = document.querySelector(".panel-container");
  if (!panelContainer) return;

  // Clear existing panels
  panelContainer.innerHTML = "";

  // Generate and append panels
  for (const [key, config] of Object.entries(PLC_PANELS)) {
    //add main display panel to status box
    if (key === "mainDisplay") {
      const statusBox = document.querySelector(".status-box");
      statusBox.appendChild(generatePanelHTML(config));
    } else {
      const panel = generatePanelHTML(config);
      panelContainer.appendChild(panel);
    }
  }
}

// Export configuration and functions
window.PLC_PANELS = PLC_PANELS;
window.getRegisterByFieldId = getRegisterByFieldId;
window.initializePanels = initializePanels;
window.updateCorrectionMethodButton = updateCorrectionMethodButton;
