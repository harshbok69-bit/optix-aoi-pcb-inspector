/*
 * OPTIX-AOI — ESP32-CAM (AI-Thinker OV2640) Bench Inspection Firmware
 *
 * Endpoints served on port 80 (with CORS enabled):
 *   GET /capture  -> Single high-resolution UXGA (1600x1200) JPEG snapshot
 *   GET /stream   -> Live MJPEG preview stream (multipart/x-mixed-replace)
 *
 * Arduino IDE Board Settings:
 *   Board:            AI Thinker ESP32-CAM
 *   PSRAM:            Enabled
 *   Partition Scheme: Huge APP (3MB No OTA / 1MB SPIFFS)
 *   Flash Frequency:  80MHz
 *   Flash Mode:       QIO
 */

#include "esp_camera.h"
#include "esp_http_server.h"
#include "esp_timer.h"
#include "img_converters.h"
#include "soc/soc.h"
#include "soc/rtc_cntl_reg.h"
#include <WiFi.h>

// ============================================================================
// 1. Wi-Fi Credentials (Update before flashing)
// ============================================================================
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// ============================================================================
// 2. AI-Thinker ESP32-CAM Pin Definitions (OV2640)
// ============================================================================
#define PWDN_GPIO_NUM     32
#define RESET_GPIO_NUM    -1
#define XCLK_GPIO_NUM      0
#define SIOD_GPIO_NUM     26
#define SIOC_GPIO_NUM     27

#define Y9_GPIO_NUM       35
#define Y8_GPIO_NUM       34
#define Y7_GPIO_NUM       39
#define Y6_GPIO_NUM       36
#define Y5_GPIO_NUM       21
#define Y4_GPIO_NUM       19
#define Y3_GPIO_NUM       18
#define Y2_GPIO_NUM        5
#define VSYNC_GPIO_NUM    25
#define HREF_GPIO_NUM     23
#define PCLK_GPIO_NUM     22

// Onboard high-power white flash LED (kept OFF to avoid solder glare)
#define FLASH_LED_PIN      4

static httpd_handle_t aoi_httpd = NULL;

#define PART_BOUNDARY "123456789000000000000987654321"
static const char* STREAM_CONTENT_TYPE =
    "multipart/x-mixed-replace;boundary=" PART_BOUNDARY;
static const char* STREAM_BOUNDARY = "\r\n--" PART_BOUNDARY "\r\n";
static const char* STREAM_PART =
    "Content-Type: image/jpeg\r\nContent-Length: %u\r\n\r\n";

// ============================================================================
// HTTP Handler: GET /capture (Full-Res UXGA 1600x1200 JPEG Snapshot)
// ============================================================================
static esp_err_t capture_handler(httpd_req_t* req) {
  camera_fb_t* fb = esp_camera_fb_get();
  if (!fb) {
    Serial.println("[AOI] Camera capture failed (null framebuffer)");
    httpd_resp_send_500(req);
    return ESP_FAIL;
  }

  httpd_resp_set_type(req, "image/jpeg");
  httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");
  httpd_resp_set_hdr(req, "Cache-Control", "no-store, no-cache, must-revalidate");
  httpd_resp_set_hdr(req, "Content-Disposition", "inline; filename=pcb_capture.jpg");

  esp_err_t res = ESP_OK;
  if (fb->format == PIXFORMAT_JPEG) {
    res = httpd_resp_send(req, (const char*)fb->buf, fb->len);
  } else {
    uint8_t* jpg_buf = NULL;
    size_t jpg_len = 0;
    bool ok = frame2jpg(fb, 90, &jpg_buf, &jpg_len);
    if (!ok) {
      esp_camera_fb_return(fb);
      httpd_resp_send_500(req);
      return ESP_FAIL;
    }
    res = httpd_resp_send(req, (const char*)jpg_buf, jpg_len);
    free(jpg_buf);
  }

  esp_camera_fb_return(fb);
  return res;
}

// ============================================================================
// HTTP Handler: GET /stream (Live MJPEG Preview)
// ============================================================================
static esp_err_t stream_handler(httpd_req_t* req) {
  camera_fb_t* fb = NULL;
  esp_err_t res = ESP_OK;
  size_t jpg_len = 0;
  uint8_t* jpg_buf = NULL;
  char part_header[64];

  res = httpd_resp_set_type(req, STREAM_CONTENT_TYPE);
  if (res != ESP_OK) return res;

  httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");
  httpd_resp_set_hdr(req, "Cache-Control", "no-store, no-cache, must-revalidate");

  while (true) {
    fb = esp_camera_fb_get();
    if (!fb) {
      Serial.println("[AOI] Stream framebuffer capture failed");
      res = ESP_FAIL;
    } else {
      if (fb->format != PIXFORMAT_JPEG) {
        bool converted = frame2jpg(fb, 85, &jpg_buf, &jpg_len);
        esp_camera_fb_return(fb);
        fb = NULL;
        if (!converted) {
          res = ESP_FAIL;
        }
      } else {
        jpg_len = fb->len;
        jpg_buf = fb->buf;
      }
    }

    if (res == ESP_OK) {
      res = httpd_resp_send_chunk(req, STREAM_BOUNDARY, strlen(STREAM_BOUNDARY));
    }
    if (res == ESP_OK) {
      int hlen = snprintf(part_header, sizeof(part_header), STREAM_PART, (unsigned int)jpg_len);
      res = httpd_resp_send_chunk(req, part_header, hlen);
    }
    if (res == ESP_OK) {
      res = httpd_resp_send_chunk(req, (const char*)jpg_buf, jpg_len);
    }

    if (fb) {
      esp_camera_fb_return(fb);
      fb = NULL;
      jpg_buf = NULL;
    } else if (jpg_buf) {
      free(jpg_buf);
      jpg_buf = NULL;
    }

    if (res != ESP_OK) {
      break;
    }
  }

  return res;
}

// ============================================================================
// Start HTTP Server
// ============================================================================
static void startAoiCameraServer() {
  httpd_config_t config = HTTPD_DEFAULT_CONFIG();
  config.server_port = 80;
  config.max_uri_handlers = 4;

  httpd_uri_t capture_uri = {
      .uri       = "/capture",
      .method    = HTTP_GET,
      .handler   = capture_handler,
      .user_ctx  = NULL
  };

  httpd_uri_t stream_uri = {
      .uri       = "/stream",
      .method    = HTTP_GET,
      .handler   = stream_handler,
      .user_ctx  = NULL
  };

  if (httpd_start(&aoi_httpd, &config) == ESP_OK) {
    httpd_register_uri_handler(aoi_httpd, &capture_uri);
    httpd_register_uri_handler(aoi_httpd, &stream_uri);
    Serial.println("[AOI] HTTP server started on port 80 (/capture, /stream)");
  } else {
    Serial.println("[AOI] ERROR: Failed to start HTTP server");
  }
}

void setup() {
  // Disable brownout detector reset if USB adapter dips briefly during Wi-Fi init
  WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);

  Serial.begin(115200);
  Serial.setDebugOutput(false);
  Serial.println("\n=== OPTIX-AOI ESP32-CAM Booting ===");

  // Keep onboard white flash LED strictly disabled by default
  pinMode(FLASH_LED_PIN, OUTPUT);
  digitalWrite(FLASH_LED_PIN, LOW);

  camera_config_t config;
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer   = LEDC_TIMER_0;
  config.pin_d0       = Y2_GPIO_NUM;
  config.pin_d1       = Y3_GPIO_NUM;
  config.pin_d2       = Y4_GPIO_NUM;
  config.pin_d3       = Y5_GPIO_NUM;
  config.pin_d4       = Y6_GPIO_NUM;
  config.pin_d5       = Y7_GPIO_NUM;
  config.pin_d6       = Y8_GPIO_NUM;
  config.pin_d7       = Y9_GPIO_NUM;
  config.pin_xclk     = XCLK_GPIO_NUM;
  config.pin_pclk     = PCLK_GPIO_NUM;
  config.pin_vsync    = VSYNC_GPIO_NUM;
  config.pin_href     = HREF_GPIO_NUM;
  config.pin_sccb_sda = SIOD_GPIO_NUM;
  config.pin_sccb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn     = PWDN_GPIO_NUM;
  config.pin_reset    = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.grab_mode    = CAMERA_GRAB_LATEST;

  if (psramFound()) {
    config.frame_size   = FRAMESIZE_UXGA; // 1600x1200 high-resolution inspection frame
    config.jpeg_quality = 10;             // High JPEG clarity for solder joint inspection
    config.fb_count     = 2;
    config.fb_location  = CAMERA_FB_IN_PSRAM;
    Serial.println("[AOI] PSRAM detected -> UXGA (1600x1200) mode enabled");
  } else {
    config.frame_size   = FRAMESIZE_SVGA;
    config.jpeg_quality = 12;
    config.fb_count     = 1;
    config.fb_location  = CAMERA_FB_IN_DRAM;
    Serial.println("[AOI] WARNING: No PSRAM detected -> falling back to SVGA");
  }

  esp_err_t err = esp_camera_init(&config);
  if (err != ESP_OK) {
    Serial.printf("[AOI] Camera init failed with error 0x%x\n", err);
    return;
  }

  // Fine-tune OV2640 sensor defaults for bench PCB lighting
  sensor_t* s = esp_camera_sensor_get();
  if (s != NULL) {
    s->set_brightness(s, 0);
    s->set_contrast(s, 1);
    s->set_saturation(s, 0);
    s->set_whitebal(s, 1);
    s->set_awb_gain(s, 1);
    s->set_exposure_ctrl(s, 1);
    s->set_gain_ctrl(s, 1);
  }

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("[AOI] Connecting to Wi-Fi '%s'", WIFI_SSID);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\n[AOI] Wi-Fi connected!");
  Serial.print("[AOI] ESP32-CAM Base URL: http://");
  Serial.println(WiFi.localIP());
  Serial.printf("[AOI] Snapshot endpoint:  http://%s/capture\n",
                WiFi.localIP().toString().c_str());
  Serial.printf("[AOI] Stream endpoint:    http://%s/stream\n",
                WiFi.localIP().toString().c_str());

  startAoiCameraServer();
}

void loop() {
  // Keep main loop lightweight; httpd runs in its own FreeRTOS task
  delay(1000);
}
