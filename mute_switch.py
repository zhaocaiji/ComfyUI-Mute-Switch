import torch


class AnyType(str):
    def __ne__(self, __value: object) -> bool:
        return False


any_type = AnyType("*")


class MuteSwitch:
    def __init__(self):
        pass

    @classmethod
    def INPUT_TYPES(s):
        return {
            "required": {
                "control_value": ("INT", {"default": 1, "min": 0, "max": 999999999, "display": "number"}),
                "invert": ("BOOLEAN", {"default": False}),
            },
            "optional": {
                # 初始只给一个输入口，后面的靠 JS 动态加
                "input_1": (any_type,),
            },
        }

    # 设置为输出节点，意味着它是工作流的尽头，ComfyUI 必须尝试执行它
    OUTPUT_NODE = True

    # 没有输出
    RETURN_TYPES = ()
    FUNCTION = "switch_logic"
    CATEGORY = "Custom/Logic"

    # 使用 **kwargs 接收所有动态生成的 input_x
    def switch_logic(self, control_value, invert, **kwargs):
        # Python 端其实不需要做任何逻辑处理
        # 因为 JS 端已经把不需要运行的上游节点 Mute (静音) 了
        # 这里只是作为一个占位符，保证流程能走通
        return ()


NODE_CLASS_MAPPINGS = {
    "MuteSwitch": MuteSwitch
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "MuteSwitch": "Mute Switch (Dynamic)"
}