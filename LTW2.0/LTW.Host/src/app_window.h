#pragma once

#include <windows.h>
#include <wrl.h>
#include <dcomp.h>

#include <string>

#include "WebView2.h"

class AppWindow
{
public:
  AppWindow();

  bool Create();
  int Run();

private:
  static constexpr wchar_t kWindowClassName[] = L"LTWNativeHostWindow";

  static LRESULT CALLBACK WindowProc(HWND hwnd, UINT message, WPARAM wparam, LPARAM lparam);
  LRESULT HandleMessage(UINT message, WPARAM wparam, LPARAM lparam);

  bool RegisterWindowClass();
  bool CreateMainWindow();
  bool InitializeDirectComposition();
  bool InitializeWebView();
  void ResizeWebView();
  void ApplyTransparentMode(bool enabled);
  void BroadcastTransparentMode();
  void BeginDragWindow();
  void UpdateWindowVisual();

  HRESULT OnCreateEnvironment(HRESULT result, ICoreWebView2Environment* environment);
  HRESULT OnCreateController(HRESULT result, ICoreWebView2CompositionController* controller);

  void HandleWebMessage(const std::wstring& json);
  void NavigateToApp();
  void UpdateTrackingMouse();
  bool ForwardMouseMessage(UINT message, WPARAM wparam, LPARAM lparam);

  std::wstring GetAppDirectory() const;
  std::wstring GetUserDataDirectory() const;

  HWND hwnd_{nullptr};
  bool trackingMouse_{false};
  bool transparentModeEnabled_{true};

  Microsoft::WRL::ComPtr<IDCompositionDevice> dcompDevice_;
  Microsoft::WRL::ComPtr<IDCompositionTarget> dcompTarget_;
  Microsoft::WRL::ComPtr<IDCompositionVisual> dcompRootVisual_;

  Microsoft::WRL::ComPtr<ICoreWebView2Environment> webviewEnvironment_;
  Microsoft::WRL::ComPtr<ICoreWebView2Controller> webviewController_;
  Microsoft::WRL::ComPtr<ICoreWebView2CompositionController> compositionController_;
  Microsoft::WRL::ComPtr<ICoreWebView2> webview_;
};
