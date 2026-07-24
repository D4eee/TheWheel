# LTW2.0

这是 `LifeTakeWheel` 当前大厅原型的 WebView2 + 原生宿主版本。

目录结构：

- `app/`: 复用现有 HTML/CSS/JS 前端
- `LTW.Host/`: Windows 原生宿主，使用 `CMake + Win32 C++ + WebView2 + DirectComposition`

## 当前实现

- 无边框原生窗口
- WebView2 加载本地前端资源
- `window.desktopWindow` 桥接接口
- 透明模式切换
- 关闭窗口
- 顶部拖拽区拖动窗口

## 当前限制

- 当前宿主已经切到更底层的原生窗口方向，用来继续逼近真正透明的桌面宿主
- 这份工程需要在 Windows 上构建和运行
- 透明宿主这条路线仍需要结合实机表现继续调试

## Windows 运行

要求：

- Visual Studio 2022 或 Build Tools
- CMake 3.24+
- WebView2 Runtime

命令：

```powershell
cd LTW.Host
cmake -S . -B build -A x64
cmake --build build --config Release
```

## 后续建议

如果要把 Electron 版的“逐控件裁剪”完整迁过来，下一步需要在原生宿主层继续补：

- 自定义命中测试
- 非矩形区域管理
- 或多窗口方案
