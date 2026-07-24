cmake_minimum_required(VERSION 3.24)

project(LTWHost LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

set(WEBVIEW2_VERSION "1.0.3405.78" CACHE STRING "WebView2 SDK version")
set(WEBVIEW2_PACKAGE_URL "https://www.nuget.org/api/v2/package/Microsoft.Web.WebView2/${WEBVIEW2_VERSION}")
set(WEBVIEW2_PACKAGE_DIR "${CMAKE_BINARY_DIR}/_deps/webview2")
set(WEBVIEW2_PACKAGE_FILE "${CMAKE_BINARY_DIR}/_deps/Microsoft.Web.WebView2.${WEBVIEW2_VERSION}.nupkg")

file(MAKE_DIRECTORY "${CMAKE_BINARY_DIR}/_deps")

if(NOT EXISTS "${WEBVIEW2_PACKAGE_DIR}/build/native/include/WebView2.h")
  message(STATUS "Downloading WebView2 SDK ${WEBVIEW2_VERSION}")
  file(DOWNLOAD
    "${WEBVIEW2_PACKAGE_URL}"
    "${WEBVIEW2_PACKAGE_FILE}"
    SHOW_PROGRESS
    STATUS WEBVIEW2_DOWNLOAD_STATUS)
  list(GET WEBVIEW2_DOWNLOAD_STATUS 0 WEBVIEW2_DOWNLOAD_CODE)
  if(NOT WEBVIEW2_DOWNLOAD_CODE EQUAL 0)
    message(FATAL_ERROR "Failed to download WebView2 SDK: ${WEBVIEW2_DOWNLOAD_STATUS}")
  endif()

  file(ARCHIVE_EXTRACT
    INPUT "${WEBVIEW2_PACKAGE_FILE}"
    DESTINATION "${WEBVIEW2_PACKAGE_DIR}")
endif()

set(WEBVIEW2_INCLUDE_DIR "${WEBVIEW2_PACKAGE_DIR}/build/native/include")
set(WEBVIEW2_LOADER_LIB "${WEBVIEW2_PACKAGE_DIR}/build/native/x64/WebView2LoaderStatic.lib")

add_executable(LTW.Host WIN32
  src/main.cpp
  src/app_window.cpp
  src/app_window.h)

target_include_directories(LTW.Host PRIVATE "${WEBVIEW2_INCLUDE_DIR}")
target_link_libraries(LTW.Host PRIVATE
  dcomp
  dwmapi
  windowsapp
  "${WEBVIEW2_LOADER_LIB}")

target_compile_definitions(LTW.Host PRIVATE
  UNICODE
  _UNICODE
  NOMINMAX
  WIN32_LEAN_AND_MEAN)

set(APP_SOURCE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../app")

add_custom_command(TARGET LTW.Host POST_BUILD
  COMMAND "${CMAKE_COMMAND}" -E copy_directory
          "${APP_SOURCE_DIR}"
          "$<TARGET_FILE_DIR:LTW.Host>/app")

install(TARGETS LTW.Host RUNTIME DESTINATION .)
install(DIRECTORY "${APP_SOURCE_DIR}/" DESTINATION app)
