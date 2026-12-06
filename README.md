# OPTIX-AOI — SMT PCB Automated Optical Inspection Console

Full-stack Automated Optical Inspection (AOI) web application combining an interactive scroll-driven 3D PCB hardware showcase (`/`) with a live **ESP32-CAM (OV2640)** + **Google Gemini Vision API** inspection workstation (`/inspect`).

---

## Features

- **3D Hardware Showcase (`/`):** Interactive scroll-driven Three.js stage featuring a solder-mask green (`#0D5C36`) PCB with gold ENIG pads, copper trace planes, white silkscreen markings, and 3D SMD components (LQFP-48, SOIC-8, QFN-16, MLCC capacitors, SMD resistors, crystal oscillator) that smoothly assemble and explode on scroll.
- **Live AOI Inspection Workstation (`/inspect`):**
  - **ESP32-CAM Wi-Fi Bridge:** Connect to your bench ESP32-CAM via local IP (`http://192.168.1.x`) using either live MJPEG `/stream` or `/capture` polling, plus one-click **"Capture & Inspect PCB"**.
  - **Drag-and-Drop / Local Image Upload & Sample PCB Presets:** Instant testing with local JPG/PNG/WebP PCB photos or 3 built-in **"Load Sample PCB"** test presets (*Board #01: Solder Bridge & Tombstoning on R12/U2*, *Board #02: Missing Component & Misalignment on C4/Q1*, and *Board #03: Clean Pass Board*).
  - **5-Defect Structured Output Engine (`/api/inspect`):** Uses `@google/genai` (`gemini-2.5-flash` or `gemini-2.5-pro`) with strict JSON Schema structured outputs restricted exclusively to:
    1. `Solder Bridge`
    2. `Tombstoning`
    3. `Missing Component`
    4. `Misalignment`
    5. `Insufficient Solder`
  - **Interactive Defect Canvas:** Zoom/pan viewport with corner-bracket bounding boxes (`[ymin, xmin, ymax, xmax]` 0–1000 normalized), box visibility toggle, and click-to-pulse defect highlighting synced with diagnostic rework cards.
  - **Modular YOLOv11 Hook:** Set `YOLO_API_URL` in `.env.local` to enable optional local YOLOv11 candidate pre-screening alongside Gemini.
  - **Session QA Log & Export:** In-session inspection history across all 5 defect categories with one-click **JSON** and **CSV** QA report downloads.

---

## Setup & Local Development

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure `.env.local`

`.env.local` is pre-created from `.env.example`. Open `.env.local` and paste your Google AI Studio API key:

```env
GEMINI_API_KEY=your_google_ai_studio_api_key
YOLO_API_URL=
```

> `GEMINI_API_KEY` is read strictly on the server inside `/api/inspect` and is never exposed to the browser.

### 3. Run the Application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser (or go straight to [http://localhost:3000/inspect](http://localhost:3000/inspect)).

---

## Flashing the ESP32-CAM Firmware (`esp32-cam/esp32_cam_aoi.ino`)

Ready-to-flash Arduino firmware for the **AI-Thinker ESP32-CAM (OV2640)** is included at [`esp32-cam/esp32_cam_aoi.ino`](esp32-cam/esp32_cam_aoi.ino). It configures PSRAM UXGA (`1600x1200`) JPEG captures on `/capture`, live MJPEG streaming on `/stream`, CORS headers (`Access-Control-Allow-Origin: *`) on both endpoints, and keeps the onboard white flash LED disabled (`LOW`) to prevent solder glare.

### 1. FTDI Programmer Wiring (Upload Mode)

| FTDI Adapter Pin | ESP32-CAM Pin | Notes |
| --- | --- | --- |
| `5V` (or `VCC` @ 5V) | `5V` | Use a stable 5V supply |
| `GND` | `GND` | Common ground |
| `TX` | `U0R` (`GPIO 3`) | Cross TX -> RX |
| `RX` | `U0T` (`GPIO 1`) | Cross RX -> TX |
| *(Jumper wire)* | **`GPIO 0` -> `GND`** | **Required during upload only** |

### 2. Arduino IDE Upload Steps

1. Install the **ESP32 by Espressif Systems** board package in Arduino IDE (`Tools -> Board -> Boards Manager`).
2. Open [`esp32-cam/esp32_cam_aoi.ino`](esp32-cam/esp32_cam_aoi.ino) and set `WIFI_SSID` and `WIFI_PASSWORD` to your 2.4 GHz Wi-Fi network.
3. Under **Tools**, select:
   - **Board:** `AI Thinker ESP32-CAM`
   - **PSRAM:** `Enabled`
   - **Partition Scheme:** `Huge APP (3MB No OTA / 1MB SPIFFS)`
   - **Flash Mode:** `QIO` / **Flash Frequency:** `80MHz`
4. With **`GPIO 0` tied to `GND`**, click **Upload** (press the onboard `RST` button when `Connecting...` appears if needed).
5. After upload finishes, **disconnect the `GPIO 0` -> `GND` jumper**, open Serial Monitor at `115200` baud, and press `RST`.
6. Note the printed IP (e.g., `http://192.168.1.45`) and enter it into the **ESP32-CAM Wi-Fi Bridge** on `/inspect`.

### 3. Macro Focus & Bench Setup (~10–15 cm)

- **OV2640 Macro Focus:** Factory OV2640 lenses are focused at infinity. Position a test PCB **~10–15 cm** under the camera, start **Live Preview** on `/inspect`, gently break any small glue dot on the lens barrel, and rotate the lens ring counter-clockwise (~1/4 to 1/2 turn) until IC pins and silkscreen markings are sharp.
- **Lighting:** Use diffused overhead/angled desk illumination (~30–45°) over a matte ESD mat to avoid harsh specular reflections on solder fillets.

---

## Optional YOLOv11 Hybrid Endpoint Contract

If `YOLO_API_URL` is configured (for example `http://127.0.0.1:8000/predict`), toggling **YOLOv11** on `/inspect` sends a `POST` request with:

```json
{
  "image_base64": "<base64>",
  "mime_type": "image/jpeg"
}
```

Expected response format:

```json
{
  "predictions": [
    {
      "defect_type": "Solder Bridge",
      "confidence": 88.5,
      "bounding_box": [410, 520, 465, 590]
    }
  ]
}
```

The backend feeds those candidate regions into Gemini for visual verification while keeping the frontend JSON response contract identical.
