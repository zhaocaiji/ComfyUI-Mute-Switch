import { app } from "../../scripts/app.js";

app.registerExtension({
    name: "Comfy.MuteSwitch",
    async nodeCreated(node, app) {
        if (node.comfyClass === "MuteSwitch") {
            
            // --- 核心功能 1: Mute 控制逻辑 ---
            const checkAndMute = () => {
                let controlVal = 1; 
                let isInverted = false;

                // 1. 获取参数
                const controlWidget = node.widgets.find(w => w.name === "control_value");
                if (controlWidget) controlVal = controlWidget.value;

                const invertWidget = node.widgets.find(w => w.name === "invert");
                if (invertWidget) isInverted = invertWidget.value;

                // 2. 读取上游数值 (支持各种 Int 节点)
                const controlInput = node.inputs.find(i => i.name === "control_value");
                if (controlInput && controlInput.link) {
                    const link = app.graph.links[controlInput.link];
                    if (link) {
                        const originNode = app.graph.getNodeById(link.origin_id);
                        if (originNode && originNode.widgets) {
                            const numWidget = originNode.widgets.find(w => typeof w.value === 'number');
                            if (numWidget) controlVal = numWidget.value;
                        }
                    }
                }

                // 3. 计算状态
                const isOdd = controlVal % 2 !== 0;
                const shouldOpen = isInverted ? !isOdd : isOdd;
                const targetMode = shouldOpen ? 0 : 2; // 0=运行, 2=变灰

                // 4. 应用状态到所有动态端口
                if (node.inputs) {
                    for (const slot of node.inputs) {
                        if (slot.name.startsWith("input_") && slot.link) {
                            const link = app.graph.links[slot.link];
                            if (link) {
                                const upstreamNode = app.graph.getNodeById(link.origin_id);
                                if (upstreamNode && upstreamNode.mode !== targetMode) {
                                    upstreamNode.mode = targetMode;
                                    app.graph.setDirtyCanvas(true, true);
                                }
                            }
                        }
                    }
                }
            };

            // --- 核心功能 2: 动态端口管理 (新增自动收缩) ---
            const updateDynamicInputs = () => {
                if (!node.inputs) return;

                // 1. 找到所有动态端口 (input_ 开头)
                const dynamicInputs = node.inputs.filter(i => i.name.startsWith("input_"));
                
                // --- A. 清理逻辑 (Compact) ---
                // 规则：只要不是“最后一个”端口，且它是空的，就删掉它
                // 这样可以消除中间的空洞，也可以消除末尾多余的空口
                
                const slotsToRemove = [];
                // 倒序遍历，除了最后一个 input 之外的每一个
                for (let i = dynamicInputs.length - 2; i >= 0; i--) {
                    const slot = dynamicInputs[i];
                    if (!slot.link) {
                        // 找到它在 node.inputs 里的真实索引
                        const realIndex = node.inputs.indexOf(slot);
                        if (realIndex > -1) slotsToRemove.push(realIndex);
                    }
                }
                
                // 如果最后一个也是空的，且它前面还有空的（这种情况很少见，但也处理一下）
                // 简单来说：保证只有一个空口在末尾
                // 我们上面的循环已经保留了最后一个，现在检查“最后一个”是否需要新增

                // 执行删除 (从大索引开始删，防止索引错位)
                slotsToRemove.sort((a, b) => b - a);
                for (const idx of slotsToRemove) {
                    node.removeInput(idx);
                }

                // --- B. 重命名逻辑 (Rename) ---
                // 删掉中间的端口后，名字可能会断层 (input_1, input_3...)
                // 这里强制重命名为顺序 input_1, input_2...
                const currentDynamic = node.inputs.filter(i => i.name.startsWith("input_"));
                currentDynamic.forEach((slot, index) => {
                    const expectedName = `input_${index + 1}`;
                    if (slot.name !== expectedName) {
                        slot.name = expectedName;
                    }
                });

                // --- C. 自动增长逻辑 (Expand) ---
                // 检查现在的最后一个端口，如果它连上了线，就再加一个新的
                const lastInput = currentDynamic[currentDynamic.length - 1];
                if (lastInput && lastInput.link) {
                    const nextIndex = currentDynamic.length + 1;
                    node.addInput(`input_${nextIndex}`, "*");
                }
                
                // 调整节点大小以适应端口变化
                node.onResize && node.onResize(node.size);
            };

            // --- 事件监听 ---

            const onConnectionsChange = node.onConnectionsChange;
            node.onConnectionsChange = function(type, index, connected, link_info, slot) {
                if (onConnectionsChange) onConnectionsChange.apply(this, arguments);
                
                // 1. 先整理端口 (收缩/重命名/扩张)
                updateDynamicInputs();
                
                // 2. 稍微延迟后检查 Mute 状态 (确保图关系已更新)
                setTimeout(checkAndMute, 20);
            };

            node.onWidgetChanged = function() { checkAndMute(); };
            
            const onDrawForeground = node.onDrawForeground;
            node.onDrawForeground = function(ctx) {
                if (onDrawForeground) onDrawForeground.apply(this, arguments);
                if (node.inputs[0].link) checkAndMute();
            };

            // 初始化运行
            setTimeout(() => {
                updateDynamicInputs();
                checkAndMute();
            }, 100);
        }
    }
});