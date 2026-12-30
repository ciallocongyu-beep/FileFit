# FileFit 文件处理助手

[English](../README.md) · [简体中文](zh-CN.md) · [繁體中文](zh-TW.md) · [日本語](ja.md) · [한국어](ko.md)

[简体中文网页版](https://filefit-local.bravebench16.chatgpt.site/?lang=zh-CN) · [下载离线版](https://github.com/ciallocongyu-beep/FileFit/releases/latest/download/FileFit.html) · [试用 413 × 579 模板](https://filefit-local.bravebench16.chatgpt.site/?lang=zh-CN#mode=image&format=jpg&width=413&height=579&min=20000&max=200000)

## v0.2.0 新用法

- [整套材料](https://filefit-local.bravebench16.chatgpt.site/?lang=zh-CN#mode=kit)支持 1 至 8 项。点「用示例填充空项」先试跑。展开各项可设置类型、格式、大小和图片尺寸。缺项、单项失败或合计超限时不生成整包。图片按比例留白，PDF 不做图片化。ZIP 封装会额外占用少量空间。
- [图片合成 PDF](https://filefit-local.bravebench16.chatgpt.site/?lang=zh-CN#mode=image&format=pdf) 按列表顺序每图一页。[PDF 转图片](https://filefit-local.bravebench16.chatgpt.site/?lang=zh-CN#mode=pdf&action=toImages) 可指定页码，导出 JPG 或 PNG。
- 粘贴要求后可直接处理，冲突时请核对文字或切换手动设置。支持同时限制单张与整批大小、按比例限定最大或最小尺寸、按编号在前的顺序命名。工具无法核对照片底色、DPI 或证件内容。
- 处理后点击图片预览，可拖动分隔线对比、放大或复制为 PNG。要保留指定格式和大小，请下载结果。符合条件的原图可能带有位置等元数据，可在「更多设置」勾选始终重新编码。
- 点「我的模板」收藏规格。设备会保存语言、主题、模板和自定义名称，名称里请勿填写隐私。通过「安装应用」或浏览器菜单添加到主屏幕。首次联网加载完成后，支持的浏览器可以离线使用。

## 用一张示例图试试

1. 打开「图片」，点击「试用示例图片」。也可以从剪贴板粘贴或批量选择自己的照片。
2. 粘贴「JPG 格式，413 × 579 像素，20 至 200 KB」，点击「识别要求」。确认设置后，可用文件名旁的裁剪按钮调整位置。
3. 点击「开始处理」，检查结果中的尺寸和文件大小。点击缩略图可放大预览，再下载文件。
4. 需要别人按同样规格准备文件时，点击「分享模板」，发送链接或二维码。对方在自己的设备上处理，文件仍通过原渠道提交。

## 更多用法

- **图片**可导入 JPG、PNG、WebP、HEIC 等静态图片，导出 JPG、PNG、WebP。只填一边尺寸可保持比例。在「更多设置」里可选择整批合计大小或按姓名与编号重命名。合计大小不包含 ZIP 封装。
- **PDF** 可调整顺序后合并，也可输入 `1-3,5` 拆成两份。压缩时若允许页面图片化，请逐页检查，文字选择、表单或链接可能丢失。保留签名原件。
- **视频**可指定大小上限并输出 MP4 或 WebM。支持情况取决于浏览器和设备。只处理主要音视频轨道，可能丢失额外音轨和字幕。

文件仅在本机处理。模板不包含个人姓名、编号、原文和文件内容。离线版下载后直接打开即可断网使用。程序按规则识别常见要求，提交前请核对各项设置和网站的其他限制。
