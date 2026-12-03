# SRT Voice · 日语字幕配音工作台

上传一批 SRT 字幕，选择人物和风格，生成按字幕时间轴对齐的 WAV。浏览器提供中文操作界面，推理和音频处理在服务器上完成。支持 AivisSpeech、VOICEVOX、VOICEVOX Nemo 和 Kokoro。

## Windows 桌面版

工作室可以在每台 Windows 10/11 x64 电脑上安装自己的工作台。打开程序，在「引擎管理」中点击所需引擎的下载按钮。引擎就绪后，选中人物和风格，导入一批 SRT，点击「开始配音」。[下载 Windows 安装包](https://github.com/GHUNLIL/srtvoice-selfhosted/releases/latest/download/SRTVoiceStudio-Setup-x64.exe)

字幕、队列和生成的音频保存在当前 Windows 用户的电脑上。每台电脑最多同时处理 3 个文件。退出时会保存队列，下次启动会重新处理先前未完成的文件。可以逐个试听、导出 WAV，或将已完成的文件一起导出为 ZIP。引擎和新音色首次下载需要联网。内置配音引擎在 CPU 上运行。

### 通过 VoiceStudio 模仿参考声音

在同一台 Windows 电脑安装 [VoiceStudio](https://github.com/debpalash/VoiceStudio/releases/latest)，在它的模型目录安装 VoxCPM2 或 Confucius4-TTS。模型运行在 VoiceStudio 选择的设备上。

在字幕工作台的「配音引擎」选择 **VoiceStudio**，打开本机 VoiceStudio，等它启动后点击「连接并保存」。默认端口是 3900，启用了本地 API 鉴权时填写密钥。工作台会记住连接，后续可以直接读取已就绪的模型和声音。

选择已有参考音色，或点「添加参考声音」上传一段清晰的单人 WAV，填写音色名称并保存。选择模型、字幕语言和音色后可直接试听、批量导入 SRT、按时间轴导出 WAV 或 ZIP。VoxCPM2 支持额外填写朗读风格。第一次使用模型可能需要 VoiceStudio 联网获取模型权重，配音期间请保持 VoiceStudio 运行。

## Docker 一键安装

在装有 Git、Docker Engine 和 Docker Compose v2（2.24 或更高版本）的服务器上运行以下命令。

```sh
git clone https://github.com/GHUNLIL/srtvoice-selfhosted.git && cd srtvoice-selfhosted && ./install.sh
```

按提示设置管理员用户名和密码。从安装机访问 [http://localhost:8787](http://localhost:8787)，用刚设置的账户登录。远程 VPS 可在自己的电脑上运行 `ssh -L 8787:127.0.0.1:8787 用户名@服务器地址` 后打开同一地址。

完整安装会从上游下载四个 CPU 引擎及所需依赖。首次启动的时间取决于服务器下载速度。磁盘或内存有限时，可以先在仓库目录运行 `./install.sh nemo`，只安装工作台和 Nemo。Aivis 默认按使用情况从发布方下载并校验角色模型，打开首页只加载音色目录。引擎端口仅在 Docker 网络内使用。

## 上传与下载

1. 登录后选择一个或多个 `.srt` 文件，选好声线、人物和风格。可以试听，调节语速、音调、音量和时间轴模式。
2. 点击「开始配音」。每个文件独立上传。等文件显示「排队中」「正在配音」或「配音完成」后即可关闭页面。仍显示「等待上传」或「正在上传」的文件需要保持页面打开。
3. **全站最多并发处理三个文件**，多个账号共用同一条队列。服务器按接收顺序启动任务，各文件独立完成。服务器重启后，进行中的文件会重新排队，从该文件开头生成。
4. 再次登录同一账号，可以查看进度、取消未完成的任务、播放或下载单个 WAV，也可以点击「打包下载已完成」获取 ZIP。同名音频在 ZIP 内会自动编号。

单份 SRT 的 UTF-8 文本上限为 2 MiB，时间轴上限为 6 小时。每个账号最多有 500 个未结束文件。结束后的文件和任务默认保留 7 天，可提前清理。输出为 22,050 Hz 单声道 16 位 PCM，约 151 MiB/小时。下载 ZIP 采用流式传输。

## 发布到自己的域名

复制 `.env.example` 为 `.env`，将 `PUBLIC_ORIGIN` 改成用户实际访问的 HTTPS 地址。已有反向代理或 Cloudflare Tunnel 时，将入口指向本机 `127.0.0.1:8787`，保留访问域名的 Host，然后运行 `docker compose up -d web` 载入配置。

也可以将域名 DNS 指向 VPS、开放 TCP 80 和 443，再运行 `docker compose --profile tls up -d web caddy`。Caddy 负责 HTTPS。使用可控的反向代理覆盖客户端提供的转发头后，设置 `TRUST_PROXY=1` 可按访问者 IP 限流。

## 管理员和引擎配置

| 位置 | 设置 |
| --- | --- |
| 网站「账户」 | 查看已注册用户、开放或暂停注册、更改管理员密码。 |
| 网站「账户 → 点数与支付」 | 配置自己的商户编号、密钥、支付渠道和每元点数。充值默认关闭。 |
| `.env` | 配置公网地址、端口、`JOB_RETENTION_DAYS`（1–365）、可选的易支付兼容网关 `PAY_BASE_URL`。 |
| `config/engines.env` | 本次安装启用的引擎地址。各本地引擎在服务器上执行合成。 |
| `config/site.env` | 安装时为当前站点生成的管理员初始校验值和支付密钥加密材料，须与数据库一起备份。 |

四个本地引擎当前均可直接配音。充值产生账户余额，这个版本没有按文件或字符自动扣点的定价设置。需要使用 Aivis 官方云服务时，在 `.env` 中设置 `AIVIS_MODE=cloud` 和自己的 `AIVIS_CLOUD_KEY`，然后重建 Web 容器。开启后，选用 Aivis 的合成文本会发送给该服务，费用由该账号承担。

## 更新与备份

查看服务状态用 `docker compose ps`，查看站点日志用 `docker compose logs --tail=100 web`。更新时先备份，再运行 `git pull --ff-only` 并按原先的引擎选择重新执行安装命令。请保留原项目目录、Compose 项目名、`.env` 和 `config/`。

完整备份可在维护窗口执行 `docker compose stop web`，保存 `web_data` 数据卷、`config/` 和 `.env`，再运行 `docker compose start web`。数据卷包含 SQLite、队列字幕和已完成音频。若需同时保留下载好的 Aivis 模型与 Caddy 证书，另存 `aivis_data`、`caddy_data` 和 `caddy_config` 卷。恢复时停掉 Web，将文件和数据卷放回同一项目，再启动服务。

## 音色使用与项目范围

欢迎使用本仓库在自己的服务器上安装、配置和运行字幕配音站。引擎、模型、角色和音色各自适用发布方条款。选音色时可展开「署名与使用条件」，已完成的任务中也提供发布说明。模型与词典的随附声明见 [Kokoro 第三方声明](deploy/kokoro/licenses/)。

## 验证

`node --test test/*.test.mjs` 在临时 SQLite 数据库中验证跨账号的并发限制、FIFO、重启恢复、取消、权限隔离、时间轴和 ZIP。需要 Node.js 24 或以上版本和 Python 3。仓库的 Docker CI 还会在空数据卷安装 Nemo、重新运行安装命令，用真实引擎合成五份 SRT，并逐一检查 WAV 和 ZIP。
