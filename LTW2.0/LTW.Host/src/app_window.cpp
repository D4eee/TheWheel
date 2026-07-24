#include "app_window.h"

#include <shlobj.h>
#include <windowsx.h>
#include <dwmapi.h>

#include <filesystem>
#include <string_view>

using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;

namespace
{
constexpr int kInitialWidth = 1440;
constexpr int kInitialHeight = 920;

std::wstring ExtractJsonString(std::wstring_view json, std::wstring_view key)
{
  const auto pattern = std::wstring(L"\"") + std::wstring(key) + L"\":\"";
  const auto start = json.find(pattern);
  if (start == std::wstring_view::npos)
  {
    return L"";
  }

  const auto valueStart = start + pattern.size();
  const auto valueEnd = json.find(L'"', valueStart);
  if (valueEnd == std::wstring_view::npos)
  {
    return L"";
  }

  return std::wstring(json.substr(valueStart, valueEnd - valueStart));
}

bool ExtractJsonBool(std::wstring_view json, std::wstring_view key, bool fallback)
{
  const auto pattern = std::wstring(L"\"") + std::wstring(key) + L"\":";
  const auto start = json.find(pattern);
  if (start == std::wstring_view::npos)
  {
    return fallback;
  }

  const auto valueStart = start + pattern.size();
  if (json.substr(valueStart, 4) == L"true")
  {
    return true;
  }
  if (json.substr(valueStart, 5) == L"false")
  {
    return false;
  }
  return fallback;
}

COREWEBVIEW2_MOUSE_EVENT_KIND ToMouseEventKind(UINT message)
{
  switch (message)
  {
    case WM_MOUSEMOVE:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_MOVE;
    case WM_LBUTTONDOWN:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_LEFT_BUTTON_DOWN;
    case WM_LBUTTONUP:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_LEFT_BUTTON_UP;
    case WM_LBUTTONDBLCLK:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_LEFT_BUTTON_DOUBLE_CLICK;
    case WM_RBUTTONDOWN:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_RIGHT_BUTTON_DOWN;
    case WM_RBUTTONUP:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_RIGHT_BUTTON_UP;
    case WM_RBUTTONDBLCLK:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_RIGHT_BUTTON_DOUBLE_CLICK;
    case WM_MBUTTONDOWN:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_MIDDLE_BUTTON_DOWN;
    case WM_MBUTTONUP:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_MIDDLE_BUTTON_UP;
    case WM_MBUTTONDBLCLK:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_MIDDLE_BUTTON_DOUBLE_CLICK;
    case WM_MOUSEWHEEL:
    case WM_MOUSEHWHEEL:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_WHEEL;
    case WM_MOUSELEAVE:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_LEAVE;
    default:
      return COREWEBVIEW2_MOUSE_EVENT_KIND_MOVE;
  }
}

COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS ToVirtualKeys(WPARAM wparam)
{
  COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS keys = COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_NONE;

  if ((wparam & MK_CONTROL) != 0)
  {
    keys = static_cast<COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS>(keys | COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_CONTROL);
  }
  if ((wparam & MK_SHIFT) != 0)
  {
    keys = static_cast<COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS>(keys | COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_SHIFT);
  }
  if ((wparam & MK_LBUTTON) != 0)
  {
    keys = static_cast<COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS>(keys | COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_LEFT_BUTTON);
  }
  if ((wparam & MK_RBUTTON) != 0)
  {
    keys = static_cast<COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS>(keys | COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_RIGHT_BUTTON);
  }
  if ((wparam & MK_MBUTTON) != 0)
  {
    keys = static_cast<COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS>(keys | COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_MIDDLE_BUTTON);
  }

  return keys;
}
}

AppWindow::AppWindow() = default;

bool AppWindow::Create()
{
  return RegisterWindowClass() && CreateMainWindow() && InitializeDirectComposition() && InitializeWebView();
}

int AppWindow::Run()
{
  MSG message{};
  while (GetMessageW(&message, nullptr, 0, 0))
  {
    TranslateMessage(&message);
    DispatchMessageW(&message);
  }

  return static_cast<int>(message.wParam);
}

bool AppWindow::RegisterWindowClass()
{
  WNDCLASSEXW windowClass{};
  windowClass.cbSize = sizeof(windowClass);
  windowClass.lpfnWndProc = WindowProc;
  windowClass.hInstance = GetModuleHandleW(nullptr);
  windowClass.hCursor = LoadCursorW(nullptr, IDC_ARROW);
  windowClass.lpszClassName = kWindowClassName;

  return RegisterClassExW(&windowClass) != 0;
}

bool AppWindow::CreateMainWindow()
{
  const DWORD exStyle = WS_EX_APPWINDOW | WS_EX_NOREDIRECTIONBITMAP;
  const DWORD style = WS_POPUP | WS_VISIBLE;

  hwnd_ = CreateWindowExW(
    exStyle,
    kWindowClassName,
    L"赌命轮盘",
    style,
    CW_USEDEFAULT,
    CW_USEDEFAULT,
    kInitialWidth,
    kInitialHeight,
    nullptr,
    nullptr,
    GetModuleHandleW(nullptr),
    this);

  if (!hwnd_)
  {
    return false;
  }

  MARGINS margins{ -1 };
  DwmExtendFrameIntoClientArea(hwnd_, &margins);
  ShowWindow(hwnd_, SW_SHOW);
  UpdateWindow(hwnd_);
  return true;
}

bool AppWindow::InitializeDirectComposition()
{
  if (FAILED(DCompositionCreateDevice(nullptr, IID_PPV_ARGS(&dcompDevice_))))
  {
    return false;
  }
  if (FAILED(dcompDevice_->CreateTargetForHwnd(hwnd_, TRUE, &dcompTarget_)))
  {
    return false;
  }
  if (FAILED(dcompDevice_->CreateVisual(&dcompRootVisual_)))
  {
    return false;
  }
  if (FAILED(dcompTarget_->SetRoot(dcompRootVisual_.Get())))
  {
    return false;
  }

  return SUCCEEDED(dcompDevice_->Commit());
}

bool AppWindow::InitializeWebView()
{
  const auto userDataDir = GetUserDataDirectory();

  return SUCCEEDED(CreateCoreWebView2EnvironmentWithOptions(
    nullptr,
    userDataDir.c_str(),
    nullptr,
    Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
      [this](HRESULT result, ICoreWebView2Environment* environment) -> HRESULT
      {
        return OnCreateEnvironment(result, environment);
      }).Get()));
}

HRESULT AppWindow::OnCreateEnvironment(HRESULT result, ICoreWebView2Environment* environment)
{
  if (FAILED(result) || environment == nullptr)
  {
    return result;
  }

  webviewEnvironment_ = environment;

  return webviewEnvironment_->CreateCoreWebView2CompositionController(
    hwnd_,
    Callback<ICoreWebView2CreateCoreWebView2CompositionControllerCompletedHandler>(
      [this](HRESULT controllerResult, ICoreWebView2CompositionController* controller) -> HRESULT
      {
        return OnCreateController(controllerResult, controller);
      }).Get());
}

HRESULT AppWindow::OnCreateController(HRESULT result, ICoreWebView2CompositionController* controller)
{
  if (FAILED(result) || controller == nullptr)
  {
    return result;
  }

  compositionController_ = controller;
  compositionController_.As(&webviewController_);
  if (!webviewController_)
  {
    return E_FAIL;
  }

  HRESULT hr = webviewController_->get_CoreWebView2(&webview_);
  if (FAILED(hr) || !webview_)
  {
    return hr;
  }

  hr = compositionController_->put_RootVisualTarget(dcompRootVisual_.Get());
  if (FAILED(hr))
  {
    return hr;
  }

  ComPtr<ICoreWebView2Controller2> controller2;
  if (SUCCEEDED(webviewController_.As(&controller2)) && controller2)
  {
    COREWEBVIEW2_COLOR transparentColor{ 0, 0, 0, 0 };
    controller2->put_DefaultBackgroundColor(transparentColor);
  }

  ComPtr<ICoreWebView2Settings> settings;
  if (SUCCEEDED(webview_->get_Settings(&settings)) && settings)
  {
    settings->put_AreDefaultContextMenusEnabled(FALSE);
    settings->put_AreDevToolsEnabled(TRUE);
    settings->put_IsStatusBarEnabled(FALSE);
  }

  webview_->add_WebMessageReceived(
    Callback<ICoreWebView2WebMessageReceivedEventHandler>(
      [this](ICoreWebView2*, ICoreWebView2WebMessageReceivedEventArgs* args) -> HRESULT
      {
        LPWSTR json = nullptr;
        if (SUCCEEDED(args->get_WebMessageAsJson(&json)) && json != nullptr)
        {
          HandleWebMessage(json);
          CoTaskMemFree(json);
        }
        return S_OK;
      }).Get(),
    nullptr);

  ResizeWebView();
  NavigateToApp();
  ApplyTransparentMode(true);
  dcompDevice_->Commit();
  return S_OK;
}

void AppWindow::NavigateToApp()
{
  ComPtr<ICoreWebView2_3> webview3;
  if (SUCCEEDED(webview_.As(&webview3)) && webview3)
  {
    const auto appDir = GetAppDirectory();
    webview3->SetVirtualHostNameToFolderMapping(
      L"lifetakewheel.app",
      appDir.c_str(),
      COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_ALLOW);
  }

  webview_->Navigate(L"https://lifetakewheel.app/index.html");
}

void AppWindow::ResizeWebView()
{
  if (!webviewController_)
  {
    return;
  }

  RECT bounds{};
  GetClientRect(hwnd_, &bounds);
  webviewController_->put_Bounds(bounds);
  dcompDevice_->Commit();
}

void AppWindow::ApplyTransparentMode(bool enabled)
{
  transparentModeEnabled_ = enabled;
  UpdateWindowVisual();
  BroadcastTransparentMode();
}

void AppWindow::UpdateWindowVisual()
{
  DWM_BLURBEHIND blurBehind{};
  blurBehind.dwFlags = DWM_BB_ENABLE;
  blurBehind.fEnable = transparentModeEnabled_ ? TRUE : FALSE;
  DwmEnableBlurBehindWindow(hwnd_, &blurBehind);
  InvalidateRect(hwnd_, nullptr, TRUE);
}

void AppWindow::BroadcastTransparentMode()
{
  if (!webview_)
  {
    return;
  }

  const std::wstring json = transparentModeEnabled_
    ? L"{\"type\":\"desktop:transparent-mode-changed\",\"enabled\":true}"
    : L"{\"type\":\"desktop:transparent-mode-changed\",\"enabled\":false}";

  webview_->PostWebMessageAsJson(json.c_str());
}

void AppWindow::BeginDragWindow()
{
  ReleaseCapture();
  SendMessageW(hwnd_, WM_NCLBUTTONDOWN, HTCAPTION, 0);
}

void AppWindow::HandleWebMessage(const std::wstring& json)
{
  const auto type = ExtractJsonString(json, L"type");

  if (type == L"desktop:set-transparent")
  {
    ApplyTransparentMode(ExtractJsonBool(json, L"enabled", true));
  }
  else if (type == L"desktop:set-controls-only-mode")
  {
    SetWindowLongPtrW(hwnd_, GWL_EXSTYLE, GetWindowLongPtrW(hwnd_, GWL_EXSTYLE) & ~WS_EX_TRANSPARENT);
  }
  else if (type == L"desktop:close-window")
  {
    DestroyWindow(hwnd_);
  }
  else if (type == L"window:begin-drag")
  {
    BeginDragWindow();
  }
}

void AppWindow::UpdateTrackingMouse()
{
  if (trackingMouse_)
  {
    return;
  }

  TRACKMOUSEEVENT event{};
  event.cbSize = sizeof(event);
  event.dwFlags = TME_LEAVE;
  event.hwndTrack = hwnd_;
  TrackMouseEvent(&event);
  trackingMouse_ = true;
}

bool AppWindow::ForwardMouseMessage(UINT message, WPARAM wparam, LPARAM lparam)
{
  if (!compositionController_)
  {
    return false;
  }

  if (message == WM_MOUSEMOVE)
  {
    UpdateTrackingMouse();
  }
  else if (message == WM_MOUSELEAVE)
  {
    trackingMouse_ = false;
  }

  POINT point{ GET_X_LPARAM(lparam), GET_Y_LPARAM(lparam) };
  const auto kind = ToMouseEventKind(message);
  const auto keys = ToVirtualKeys(wparam);
  const int wheelData = (message == WM_MOUSEWHEEL || message == WM_MOUSEHWHEEL) ? GET_WHEEL_DELTA_WPARAM(wparam) : 0;

  compositionController_->SendMouseInput(kind, keys, wheelData, point);
  return true;
}

std::wstring AppWindow::GetAppDirectory() const
{
  wchar_t modulePath[MAX_PATH]{};
  GetModuleFileNameW(nullptr, modulePath, MAX_PATH);
  std::filesystem::path path(modulePath);
  path = path.parent_path() / L"app";
  return path.wstring();
}

std::wstring AppWindow::GetUserDataDirectory() const
{
  PWSTR localAppData = nullptr;
  SHGetKnownFolderPath(FOLDERID_LocalAppData, KF_FLAG_DEFAULT, nullptr, &localAppData);
  std::filesystem::path path(localAppData ? localAppData : L"");
  if (localAppData != nullptr)
  {
    CoTaskMemFree(localAppData);
  }
  path /= L"LifeTakeWheel";
  path /= L"WebView2Native";
  std::filesystem::create_directories(path);
  return path.wstring();
}

LRESULT CALLBACK AppWindow::WindowProc(HWND hwnd, UINT message, WPARAM wparam, LPARAM lparam)
{
  AppWindow* window = nullptr;

  if (message == WM_NCCREATE)
  {
    const auto createStruct = reinterpret_cast<CREATESTRUCTW*>(lparam);
    window = static_cast<AppWindow*>(createStruct->lpCreateParams);
    SetWindowLongPtrW(hwnd, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(window));
    window->hwnd_ = hwnd;
  }
  else
  {
    window = reinterpret_cast<AppWindow*>(GetWindowLongPtrW(hwnd, GWLP_USERDATA));
  }

  if (!window)
  {
    return DefWindowProcW(hwnd, message, wparam, lparam);
  }

  return window->HandleMessage(message, wparam, lparam);
}

LRESULT AppWindow::HandleMessage(UINT message, WPARAM wparam, LPARAM lparam)
{
  switch (message)
  {
    case WM_ERASEBKGND:
      return 1;
    case WM_PAINT:
    {
      PAINTSTRUCT paint{};
      BeginPaint(hwnd_, &paint);
      EndPaint(hwnd_, &paint);
      return 0;
    }
    case WM_SIZE:
      ResizeWebView();
      return 0;
    case WM_MOUSEMOVE:
    case WM_MOUSELEAVE:
    case WM_LBUTTONDOWN:
    case WM_LBUTTONUP:
    case WM_LBUTTONDBLCLK:
    case WM_RBUTTONDOWN:
    case WM_RBUTTONUP:
    case WM_RBUTTONDBLCLK:
    case WM_MBUTTONDOWN:
    case WM_MBUTTONUP:
    case WM_MBUTTONDBLCLK:
    case WM_MOUSEWHEEL:
    case WM_MOUSEHWHEEL:
      if (ForwardMouseMessage(message, wparam, lparam))
      {
        return 0;
      }
      break;
    case WM_SETFOCUS:
      if (webviewController_)
      {
        webviewController_->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
      }
      return 0;
    case WM_DESTROY:
      PostQuitMessage(0);
      return 0;
  }

  return DefWindowProcW(hwnd_, message, wparam, lparam);
}
