#include "app_window.h"

#include <windows.h>

int WINAPI wWinMain(HINSTANCE, HINSTANCE, PWSTR, int)
{
  CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);

  AppWindow window;
  if (!window.Create())
  {
    CoUninitialize();
    return -1;
  }

  const int result = window.Run();
  CoUninitialize();
  return result;
}
