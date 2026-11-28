# Kokoro 日语引擎

容器使用 Kokoro-82M v1.0 的 CPU ONNX 模型生成 24 kHz 单声道 WAV，提供一个男声和四个女声。在仓库根目录运行 `./install.sh kokoro` 可单独安装此引擎和工作台。

| 风格 ID | 模型音色 |
| --- | --- |
| 0 | jm_kumo |
| 1 | jf_alpha |
| 2 | jf_gongitsune |
| 3 | jf_nezumi |
| 4 | jf_tebukuro |

构建时从 PyPI 安装哈希锁定的运行依赖，从固定版本下载模型、词表和五个音色文件，逐一核对 SHA-256。下载来源和摘要见 [模型下载脚本](fetch_models.py)。

## 第三方来源

Kokoro-82M、其 ONNX 转换和 Misaki 发布于 Apache 2.0 许可下。日语文本处理使用 Misaki 的 Cutlet 代码、fugashi 及 UniDic Lite。软件随附 Apache 2.0、Cutlet MIT 和 UniDic 的 BSD 许可及作者名单。模型再分发和输出使用应核对相应的上游条款。[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) · [ONNX 转换](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231) · [Misaki](https://github.com/hexgrad/misaki) · [Cutlet](https://github.com/polm/cutlet) · [UniDic](https://clrd.ninjal.ac.jp/unidic/commerce_use.html) · [随附许可](licenses/)
