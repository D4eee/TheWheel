# Windows 打包工程

这个文件夹是独立的 Windows 桌面打包工程，不会影响上层原型代码。

## 目录说明

- `app/`：复制进来的前端原型文件
- `main.js`：Electron 主进程
- `preload.js`：预加载脚本
- `release/`：打包输出目录

## 本地运行

```bash
cd windows-electron-build
npm install
npm start
```

## 打包 Windows

```bash
cd windows-electron-build
npm install
npm run pack-win
```

成功后，产物会输出到：

```text
windows-electron-build/release
```

通常会包含：

- `赌命轮盘-0.1.0-portable.exe`
- `赌命轮盘-0.1.0-nsis.exe`

## 给 Windows 用户

最省事的是把 `portable.exe` 发给对方，双击即可运行，不需要安装。
