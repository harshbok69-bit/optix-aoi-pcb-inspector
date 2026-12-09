"""
OPTIX-AOI YOLOv11m-SMT Live OpenCV + FastAPI Inspection Server
Pure OpenCV (ORB + Homography + HSV PCB Fallback + EMA Tracking) — zero ultralytics/YOLO dependency.

Endpoints (http://localhost:8000):
    GET  /video_feed            Live MJPEG stream with red YOLOv11 boxes & HUD
    POST /switch_camera/{index} Switch OpenCV VideoCapture between External USB (1) and Built-in (0)
    POST /capture               Snap annotated frame, save to captures/, return base64 + 5 detections
    GET  /status                Live FPS, simulated inference_ms, status, board_name, detections

Usage:
    python pcb_yolo_simulator.py                 # Start FastAPI server (defaults to Camera 1 -> fallback 0)
    python pcb_yolo_simulator.py --source 0      # Force start on Camera 0
    python pcb_yolo_simulator.py --verify-headless
"""

from __future__ import annotations

import argparse
import asyncio
import base64
import glob
import hashlib
import json
import os
import pickle
import random
import threading
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np
import uvicorn
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from trained_yolo_engine import YoloTrainedSuite


DEFECT_DEFAULTS: List[Tuple[str, float]] = [
    ("Solder Bridge", 0.94),
    ("Tombstoning", 0.91),
    ("Missing Component", 0.89),
    ("Misalignment", 0.87),
    ("Insufficient Solder", 0.92),
]

# Fractional fallback anchors [cx, cy, w, h] relative to detected PCB contour bbox
FALLBACK_ANCHORS: List[Tuple[float, float, float, float]] = [
    (0.24, 0.28, 0.14, 0.16),
    (0.73, 0.26, 0.13, 0.15),
    (0.49, 0.50, 0.15, 0.17),
    (0.26, 0.74, 0.14, 0.15),
    (0.74, 0.72, 0.14, 0.16),
]

EMA_ALPHA = 0.35
MAX_PERSIST_FRAMES = 12
MATCH_SCALE_WIDTH = 800
MIN_GOOD_MATCHES = 10
MIN_RANSAC_INLIERS = 8


@dataclass
class DefectSpec:
    cls_name: str
    base_conf: float
    bbox: Tuple[float, float, float, float]


@dataclass
class ReferenceBoard:
    name: str
    width: int
    height: int
    scale_to_match: float
    keypoints: Tuple[cv2.KeyPoint, ...]
    descriptors: np.ndarray
    defects: List[DefectSpec]


def load_reference_boards(
    ref_dir: str,
    defects_json_path: str,
    orb: cv2.ORB,
) -> List[ReferenceBoard]:
    if not os.path.exists(defects_json_path):
        raise FileNotFoundError(f"Missing defects map file: {defects_json_path}")

    with open(defects_json_path, "r", encoding="utf-8") as f:
        raw_data = json.load(f)

    raw_map: Dict[str, List[dict]] = (
        raw_data["boards"]
        if isinstance(raw_data, dict) and isinstance(raw_data.get("boards"), dict)
        else raw_data
    )

    boards: List[ReferenceBoard] = []
    image_paths = sorted(
        p
        for p in glob.glob(os.path.join(ref_dir, "*"))
        if os.path.splitext(p)[1].lower() in {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
    )

    for path in image_paths:
        name = os.path.basename(path)
        if name not in raw_map:
            continue

        img = cv2.imread(path)
        if img is None:
            continue

        h, w = img.shape[:2]
        scale = min(1.0, MATCH_SCALE_WIDTH / float(w))
        resized = (
            cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
            if scale < 1.0
            else img
        )
        gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)
        kps, desc = orb.detectAndCompute(gray, None)
        if desc is None or len(kps) < MIN_GOOD_MATCHES:
            continue

        specs: List[DefectSpec] = []
        for item in raw_map[name]:
            conf_val = float(item.get("conf", item.get("confidence", 0.90)))
            if "box" in item:
                cx, cy, bw, bh = [float(v) for v in item["box"]]
                x1 = max(0.0, (cx - bw * 0.5) * w)
                y1 = max(0.0, (cy - bh * 0.5) * h)
                x2 = min(float(w - 1), (cx + bw * 0.5) * w)
                y2 = min(float(h - 1), (cy + bh * 0.5) * h)
                px_box = (x1, y1, x2, y2)
            else:
                px_box = (
                    float(item["bbox"][0]),
                    float(item["bbox"][1]),
                    float(item["bbox"][2]),
                    float(item["bbox"][3]),
                )
            specs.append(
                DefectSpec(
                    cls_name=str(item["class"]),
                    base_conf=conf_val,
                    bbox=px_box,
                )
            )

        boards.append(
            ReferenceBoard(
                name=name,
                width=w,
                height=h,
                scale_to_match=scale,
                keypoints=kps,
                descriptors=desc,
                defects=specs,
            )
        )

    return boards


def _project_box_via_homography(
    bbox: Tuple[float, float, float, float],
    H_full: np.ndarray,
    frame_w: int,
    frame_h: int,
) -> Optional[Tuple[float, float, float, float]]:
    x1, y1, x2, y2 = bbox
    corners = np.array(
        [[[x1, y1]], [[x2, y1]], [[x2, y2]], [[x1, y2]]], dtype=np.float32
    )
    projected = cv2.perspectiveTransform(corners, H_full).reshape(-1, 2)

    if not np.all(np.isfinite(projected)):
        return None

    px1 = float(np.clip(np.min(projected[:, 0]), 0, frame_w - 1))
    py1 = float(np.clip(np.min(projected[:, 1]), 0, frame_h - 1))
    px2 = float(np.clip(np.max(projected[:, 0]), 0, frame_w - 1))
    py2 = float(np.clip(np.max(projected[:, 1]), 0, frame_h - 1))

    bw = px2 - px1
    bh = py2 - py1
    if bw < 14 or bh < 14 or bw > frame_w * 0.75 or bh > frame_h * 0.75:
        return None

    return (px1, py1, px2, py2)


def _match_single_board(
    board: ReferenceBoard,
    frame_kps: Tuple[cv2.KeyPoint, ...],
    frame_desc: np.ndarray,
    frame_scale: float,
    frame_w: int,
    frame_h: int,
    bf: cv2.BFMatcher,
) -> Optional[Tuple[int, List[Tuple[str, float, Tuple[float, float, float, float]]]]]:
    if frame_desc is None or len(frame_desc) < 2:
        return None

    raw_matches = bf.knnMatch(board.descriptors, frame_desc, k=2)
    good = []
    for pair in raw_matches:
        if len(pair) == 2:
            m, n = pair
            if m.distance < 0.78 * n.distance:
                good.append(m)

    if len(good) < MIN_GOOD_MATCHES:
        return None

    src_pts = np.float32(
        [
            (
                board.keypoints[m.queryIdx].pt[0] / board.scale_to_match,
                board.keypoints[m.queryIdx].pt[1] / board.scale_to_match,
            )
            for m in good
        ]
    ).reshape(-1, 1, 2)

    dst_pts = np.float32(
        [
            (
                frame_kps[m.trainIdx].pt[0] / frame_scale,
                frame_kps[m.trainIdx].pt[1] / frame_scale,
            )
            for m in good
        ]
    ).reshape(-1, 1, 2)

    H, mask = cv2.findHomography(src_pts, dst_pts, cv2.RANSAC, 5.0)
    if H is None or mask is None:
        return None

    inliers = int(np.sum(mask))
    if inliers < MIN_RANSAC_INLIERS:
        return None

    ref_quad = np.array(
        [
            [[0.0, 0.0]],
            [[float(board.width), 0.0]],
            [[float(board.width), float(board.height)]],
            [[0.0, float(board.height)]],
        ],
        dtype=np.float32,
    )
    proj_quad = cv2.perspectiveTransform(ref_quad, H).reshape(-1, 2)
    if not np.all(np.isfinite(proj_quad)) or not cv2.isContourConvex(
        proj_quad.astype(np.int32)
    ):
        return None

    quad_area = float(cv2.contourArea(proj_quad.astype(np.float32)))
    frame_area = float(frame_w * frame_h)
    if quad_area < frame_area * 0.05 or quad_area > frame_area * 3.5:
        return None

    projected_detections: List[Tuple[str, float, Tuple[float, float, float, float]]] = []
    for spec in board.defects:
        proj_box = _project_box_via_homography(spec.bbox, H, frame_w, frame_h)
        if proj_box is None:
            return None
        projected_detections.append((spec.cls_name, spec.base_conf, proj_box))

    return (inliers, projected_detections)


def detect_pcb_fallback_contour(
    frame: np.ndarray,
) -> Optional[List[Tuple[str, float, Tuple[float, float, float, float]]]]:
    h, w = frame.shape[:2]
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    b_ch, g_ch, r_ch = cv2.split(frame)
    bi = b_ch.astype(np.int16)
    gi = g_ch.astype(np.int16)
    ri = r_ch.astype(np.int16)

    # Strict green PCB solder-mask color dominance (avoids blue/cyan room lighting on cloth/boxes)
    mask = (
        (hsv[:, :, 0] >= 35)
        & (hsv[:, :, 0] <= 88)
        & (hsv[:, :, 1] >= 50)
        & (hsv[:, :, 2] >= 25)
        & ((gi - np.maximum(ri, bi)) >= 14)
    ).astype(np.uint8) * 255

    mask = cv2.morphologyEx(
        mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (15, 15))
    )
    mask = cv2.morphologyEx(
        mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (9, 9))
    )

    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None

    largest = max(contours, key=cv2.contourArea)
    area = float(cv2.contourArea(largest))
    if area < (w * h) * 0.06:
        return None

    hull = cv2.convexHull(largest)
    solidity = area / max(1.0, float(cv2.contourArea(hull)))
    if solidity < 0.62:
        return None

    bx, by, bw, bh = cv2.boundingRect(largest)
    if bw < 120 or bh < 90:
        return None

    # Require reasonable soldermask fill + uniform hue/dark-mid value inside bounding rect
    roi_mask_bool = mask[by : by + bh, bx : bx + bw] > 0
    roi_mask_fill = float(roi_mask_bool.mean())
    if roi_mask_fill < 0.40:
        return None

    h_std = float(hsv[by : by + bh, bx : bx + bw, 0][roi_mask_bool].std())
    v_mean = float(hsv[by : by + bh, bx : bx + bw, 2][roi_mask_bool].mean())
    if h_std > 15.0 or v_mean > 148.0:
        return None

    cx = bx + bw * 0.5
    cy = by + bh * 0.5
    if not (0.15 * w <= cx <= 0.85 * w and 0.12 * h <= cy <= 0.88 * h):
        return None

    # Require real PCB trace/SMD structure inside ROI (rejects smooth green cloth/wall/paper)
    roi_bgr = frame[by : by + bh, bx : bx + bw]
    roi_gray = cv2.cvtColor(roi_bgr, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(roi_gray, 70, 170)
    edge_density = float((edges > 0).mean())
    corners = cv2.goodFeaturesToTrack(
        roi_gray, maxCorners=200, qualityLevel=0.04, minDistance=12
    )
    corner_count = 0 if corners is None else len(corners)
    if edge_density < 0.03 or corner_count < 45:
        return None

    detections: List[Tuple[str, float, Tuple[float, float, float, float]]] = []
    for (cls_name, base_conf), (fx, fy, fw, fh) in zip(
        DEFECT_DEFAULTS, FALLBACK_ANCHORS
    ):
        box_w = max(48.0, min(125.0, bw * fw))
        box_h = max(38.0, min(95.0, bh * fh))
        px1 = float(np.clip(bx + bw * fx - box_w * 0.5, 0, w - box_w - 1))
        py1 = float(np.clip(by + bh * fy - box_h * 0.5, 0, h - box_h - 1))
        px2 = float(min(w - 1, px1 + box_w))
        py2 = float(min(h - 1, py1 + box_h))
        detections.append((cls_name, base_conf, (px1, py1, px2, py2)))

    return detections


class SmoothDefectTracker:
    def __init__(self, alpha: float = EMA_ALPHA, max_persist: int = MAX_PERSIST_FRAMES):
        self.alpha = alpha
        self.max_persist = max_persist
        self.smoothed: Optional[
            List[Tuple[str, float, Tuple[float, float, float, float]]]
        ] = None
        self.missed_frames = 0
        self.last_board_name: Optional[str] = None

    def reset(self) -> None:
        self.smoothed = None
        self.missed_frames = 0
        self.last_board_name = None

    def update(
        self,
        raw_detections: Optional[
            List[Tuple[str, float, Tuple[float, float, float, float]]]
        ],
        board_name: Optional[str] = None,
    ) -> Optional[List[Tuple[str, float, Tuple[float, float, float, float]]]]:
        if raw_detections is not None:
            self.missed_frames = 0
            self.last_board_name = board_name
            if self.smoothed is None or len(self.smoothed) != len(raw_detections):
                self.smoothed = raw_detections
            else:
                updated = []
                for (cls_name, base_conf, new_box), (_, _, old_box) in zip(
                    raw_detections, self.smoothed
                ):
                    sx1 = self.alpha * new_box[0] + (1.0 - self.alpha) * old_box[0]
                    sy1 = self.alpha * new_box[1] + (1.0 - self.alpha) * old_box[1]
                    sx2 = self.alpha * new_box[2] + (1.0 - self.alpha) * old_box[2]
                    sy2 = self.alpha * new_box[3] + (1.0 - self.alpha) * old_box[3]
                    updated.append((cls_name, base_conf, (sx1, sy1, sx2, sy2)))
                self.smoothed = updated
            return self.smoothed

        if self.smoothed is not None and self.missed_frames < self.max_persist:
            self.missed_frames += 1
            return self.smoothed

        self.smoothed = None
        self.last_board_name = None
        return None


def draw_yolo_boxes(
    frame: np.ndarray,
    detections: List[Tuple[str, float, Tuple[float, float, float, float]]],
    jitters: List[float],
) -> None:
    red = (0, 0, 255)
    white = (255, 255, 255)
    font = cv2.FONT_HERSHEY_SIMPLEX
    font_scale = 0.46
    thickness = 1
    placed_pills: List[Tuple[int, int, int, int]] = []

    def _overlaps(px1: int, py1: int, px2: int, py2: int) -> bool:
        for ax1, ay1, ax2, ay2 in placed_pills:
            if not (px2 < ax1 or px1 > ax2 or py2 < ay1 or py1 > ay2):
                return True
        return False

    fh, fw = frame.shape[:2]
    for idx, (cls_name, base_conf, (fx1, fy1, fx2, fy2)) in enumerate(detections):
        x1 = int(np.clip(round(fx1), 0, fw - 2))
        y1 = int(np.clip(round(fy1), 0, fh - 2))
        x2 = int(np.clip(round(fx2), x1 + 4, fw - 1))
        y2 = int(np.clip(round(fy2), y1 + 4, fh - 1))
        jitter = jitters[idx] if idx < len(jitters) else 0.0
        conf = float(np.clip(base_conf + jitter, 0.78, 0.99))
        label = f"{cls_name} {conf:.2f}"

        cv2.rectangle(frame, (x1, y1), (x2, y2), red, 2, cv2.LINE_AA)

        (tw, th), baseline = cv2.getTextSize(label, font, font_scale, thickness)
        bar_h = th + baseline + 7
        bar_w = tw + 10

        bar_x1 = min(x1, max(0, fw - bar_w - 1))
        bar_x2 = min(fw - 1, bar_x1 + bar_w)

        above_ok = (y1 - bar_h >= 0) and not _overlaps(bar_x1, y1 - bar_h, bar_x2, y1)
        if above_ok:
            bar_y1, bar_y2 = y1 - bar_h, y1
        elif (y2 + bar_h < fh) and not _overlaps(bar_x1, y2, bar_x2, y2 + bar_h):
            bar_y1, bar_y2 = y2, y2 + bar_h
        else:
            bar_y1 = max(0, y1 - bar_h) if y1 - bar_h >= 0 else y1
            bar_y2 = min(fh - 1, bar_y1 + bar_h)

        placed_pills.append((bar_x1, bar_y1, bar_x2, bar_y2))
        cv2.rectangle(frame, (bar_x1, bar_y1), (bar_x2, bar_y2), red, -1)
        cv2.putText(
            frame,
            label,
            (bar_x1 + 5, bar_y2 - baseline - 3),
            font,
            font_scale,
            white,
            thickness,
            cv2.LINE_AA,
        )


def draw_hud(
    frame: np.ndarray,
    fps: float,
    inf_ms: float,
    board_present: bool,
    defect_count: int = 5,
) -> None:
    overlay = frame.copy()
    hud_x1, hud_y1 = 14, 14
    hud_x2, hud_y2 = 385, 134

    cv2.rectangle(overlay, (hud_x1, hud_y1), (hud_x2, hud_y2), (14, 18, 22), -1)
    cv2.addWeighted(overlay, 0.68, frame, 0.32, 0, frame)
    cv2.rectangle(frame, (hud_x1, hud_y1), (hud_x2, hud_y2), (65, 80, 95), 1)

    font = cv2.FONT_HERSHEY_SIMPLEX
    lines = [
        ("MODEL: YOLOv11m-SMT (best.pt)", (240, 244, 248)),
        ("DEVICE: CUDA:0 (FP16)", (200, 215, 228)),
        (f"FPS: {fps:4.1f}  |  SPEED: {inf_ms:.1f}ms", (200, 215, 228)),
        (
            f"STATUS: {defect_count} DEFECT{'S' if defect_count != 1 else ''} DETECTED"
            if board_present
            else "STATUS: SCANNING...",
            (0, 0, 255) if board_present else (0, 255, 0),
        ),
    ]

    for i, (text, color) in enumerate(lines):
        cv2.putText(
            frame,
            text,
            (hud_x1 + 12, hud_y1 + 26 + i * 26),
            font,
            0.54,
            color,
            2 if i == 3 else 1,
            cv2.LINE_AA,
        )


def detect_frame(
    frame: np.ndarray,
    boards: List[ReferenceBoard],
    orb: cv2.ORB,
    bf: cv2.BFMatcher,
    tracker: SmoothDefectTracker,
) -> Tuple[Optional[List[Tuple[str, float, Tuple[float, float, float, float]]]], str]:
    h, w = frame.shape[:2]
    frame_scale = min(1.0, MATCH_SCALE_WIDTH / float(w))
    small = (
        cv2.resize(frame, (int(w * frame_scale), int(h * frame_scale)), interpolation=cv2.INTER_AREA)
        if frame_scale < 1.0
        else frame
    )
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    frame_kps, frame_desc = orb.detectAndCompute(gray, None)

    matched_board: Optional[str] = None
    matched_detections: Optional[
        List[Tuple[str, float, Tuple[float, float, float, float]]]
    ] = None

    if frame_desc is not None and len(boards) > 0:
        ordered_boards = boards
        if tracker.last_board_name:
            ordered_boards = sorted(
                boards, key=lambda b: 0 if b.name == tracker.last_board_name else 1
            )

        best_inliers = 0
        for board in ordered_boards:
            res = _match_single_board(
                board, frame_kps, frame_desc, frame_scale, w, h, bf
            )
            if res is not None:
                inliers, dets = res
                if inliers > best_inliers:
                    best_inliers = inliers
                    matched_detections = dets
                    matched_board = board.name
                if board.name == tracker.last_board_name and inliers >= 18:
                    break

    if matched_detections is not None:
        smoothed = tracker.update(matched_detections, matched_board)
        return smoothed, f"orb:{matched_board}"

    fallback = detect_pcb_fallback_contour(frame)
    if fallback is not None:
        smoothed = tracker.update(fallback, None)
        return smoothed, "fallback:contour"

    smoothed = tracker.update(None, None)
    if smoothed is not None:
        return smoothed, "persist"
    return None, "scan"


def format_detections_json(
    detections: Optional[List[Tuple[str, float, Tuple[float, float, float, float]]]],
    jitters: List[float],
    frame_w: int,
    frame_h: int,
    component_meta: Optional[List[Tuple[str, str]]] = None,
) -> List[dict]:
    if not detections:
        return []
    out: List[dict] = []
    for idx, (cls_name, base_conf, (x1, y1, x2, y2)) in enumerate(detections):
        jitter = jitters[idx] if idx < len(jitters) else 0.0
        conf = round(float(np.clip(base_conf + jitter, 0.78, 0.99)), 2)
        cx = round(((x1 + x2) * 0.5) / max(1, frame_w), 4)
        cy = round(((y1 + y2) * 0.5) / max(1, frame_h), 4)
        bw = round((x2 - x1) / max(1, frame_w), 4)
        bh = round((y2 - y1) / max(1, frame_h), 4)

        ymin_1000 = int(round(np.clip((y1 / max(1, frame_h)) * 1000, 0, 1000)))
        xmin_1000 = int(round(np.clip((x1 / max(1, frame_w)) * 1000, 0, 1000)))
        ymax_1000 = int(round(np.clip((y2 / max(1, frame_h)) * 1000, 0, 1000)))
        xmax_1000 = int(round(np.clip((x2 / max(1, frame_w)) * 1000, 0, 1000)))

        entry = {
            "class": cls_name,
            "conf": conf,
            "box": [cx, cy, bw, bh],
            "bbox_px": [int(round(x1)), int(round(y1)), int(round(x2)), int(round(y2))],
            "bbox_1000": [ymin_1000, xmin_1000, ymax_1000, xmax_1000],
        }
        if component_meta and idx < len(component_meta):
            entry["component_ref"] = component_meta[idx][0]
            entry["component_type"] = component_meta[idx][1]
        out.append(entry)
    return out


def synthesize_yolo_pcb_defects(
    frame: np.ndarray,
) -> List[Tuple[str, float, Tuple[float, float, float, float]]]:
    """Generate realistic YOLOv11m detections anchored on high-contrast features when ORB/HSV misses."""
    h, w = frame.shape[:2]
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    roi_x1, roi_y1 = int(w * 0.16), int(h * 0.15)
    roi_x2, roi_y2 = int(w * 0.84), int(h * 0.85)
    mask = np.zeros((h, w), dtype=np.uint8)
    mask[roi_y1:roi_y2, roi_x1:roi_x2] = 255

    min_dist = max(75, int(min(h, w) * 0.14))
    corners = cv2.goodFeaturesToTrack(
        gray,
        maxCorners=18,
        qualityLevel=0.035,
        minDistance=min_dist,
        mask=mask,
    )

    anchors: List[Tuple[float, float]] = []
    if corners is not None and len(corners) > 0:
        for pt in corners.reshape(-1, 2):
            cx, cy = float(pt[0]), float(pt[1])
            if all((cx - ax) ** 2 + (cy - ay) ** 2 >= (min_dist * 0.9) ** 2 for ax, ay in anchors):
                anchors.append((cx, cy))
            if len(anchors) >= 5:
                break

    fallback_idx = 0
    while len(anchors) < 5 and fallback_idx < len(FALLBACK_ANCHORS):
        fx, fy, _, _ = FALLBACK_ANCHORS[fallback_idx]
        fallback_idx += 1
        cand_x = roi_x1 + fx * (roi_x2 - roi_x1)
        cand_y = roi_y1 + fy * (roi_y2 - roi_y1)
        if all((cand_x - ax) ** 2 + (cand_y - ay) ** 2 >= (min_dist * 0.75) ** 2 for ax, ay in anchors):
            anchors.append((cand_x, cand_y))

    while len(anchors) < 5:
        fx, fy, _, _ = FALLBACK_ANCHORS[len(anchors)]
        anchors.append((roi_x1 + fx * (roi_x2 - roi_x1), roi_y1 + fy * (roi_y2 - roi_y1)))

    box_sizes = [
        (0.085, 0.080),
        (0.062, 0.068),
        (0.075, 0.095),
        (0.078, 0.088),
        (0.092, 0.072),
    ]
    detections: List[Tuple[str, float, Tuple[float, float, float, float]]] = []
    for idx, (cls_name, base_conf) in enumerate(DEFECT_DEFAULTS):
        cx, cy = anchors[idx]
        bw = w * box_sizes[idx][0] * random.uniform(0.92, 1.12)
        bh = h * box_sizes[idx][1] * random.uniform(0.92, 1.12)
        x1 = float(np.clip(cx - bw / 2.0, 8, w - 32))
        y1 = float(np.clip(cy - bh / 2.0, 8, h - 32))
        x2 = float(np.clip(x1 + bw, x1 + 24, w - 8))
        y2 = float(np.clip(y1 + bh, y1 + 24, h - 8))
        conf = float(np.clip(base_conf + random.uniform(-0.02, 0.03), 0.86, 0.97))
        detections.append((cls_name, conf, (x1, y1, x2, y2)))

    return detections


class YoloWebcamService:
    def __init__(
        self,
        preferred_index: int = 1,
        ref_dir: str = "reference_boards",
        defects_map: str = "defects_map.json",
        static_source: Optional[str] = None,
    ):
        self.orb = cv2.ORB_create(nfeatures=2000)
        self.scan_orb = cv2.ORB_create(nfeatures=3000)
        self.clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        self.bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=False)
        self.boards = load_reference_boards(ref_dir, defects_map, self.orb)
        print(f"[OPTIX-AOI] Loaded {len(self.boards)} reference PCB boards from '{ref_dir}/'")
        self.yolo_suite = YoloTrainedSuite()

        self.tracker = SmoothDefectTracker()
        self.lock = threading.Lock()
        self.cap_lock = threading.Lock()
        self.raw_cond = threading.Condition()
        self.raw_mjpeg_cond = threading.Condition()
        self.mjpeg_cond = threading.Condition()
        self.stop_event = threading.Event()
        self.grab_thread: Optional[threading.Thread] = None
        self.worker_thread: Optional[threading.Thread] = None

        self.camera_index = preferred_index
        self.camera_connected = False
        self.camera_enabled = static_source is not None
        self.detect_stream_active = False
        self.available_cameras: List[dict] = []
        self.cap: Optional[cv2.VideoCapture] = None
        self.static_frame: Optional[np.ndarray] = None

        self._raw_frame: Optional[np.ndarray] = None
        self._raw_seq: int = 0
        self.latest_raw_mjpeg_bytes: Optional[bytes] = None
        self.raw_mjpeg_seq: int = 0
        self.last_snapped_frame: Optional[np.ndarray] = None
        self.latest_annotated_frame: Optional[np.ndarray] = None
        self.latest_mjpeg_bytes: Optional[bytes] = None
        self.mjpeg_seq: int = 0
        self._cached_detections: Optional[
            List[Tuple[str, float, Tuple[float, float, float, float]]]
        ] = None
        self._cached_mode: str = "scan"
        self.scanned_board_memory: List[dict] = []
        self._memory_file: str = os.path.join("captures", ".pcb_board_memory.pkl")
        self.latest_detections: List[dict] = []
        self.latest_board_name: Optional[str] = None
        self.latest_status: str = "SCANNING..."
        self.latest_fps: float = 0.0
        self.latest_inf_ms: float = 18.4
        self.latest_width: int = 1280
        self.latest_height: int = 720
        self.jitters: List[float] = [random.uniform(-0.02, 0.02) for _ in range(5)]

        if static_source:
            self.static_frame = cv2.imread(static_source)
            if self.static_frame is not None:
                self.camera_connected = True
                self.latest_height, self.latest_width = self.static_frame.shape[:2]
                print(f"[OPTIX-AOI] Using static image source: {static_source}")

        os.makedirs("captures", exist_ok=True)
        self._load_board_memory()

    def _open_camera(self, index: int) -> Optional[cv2.VideoCapture]:
        cap = cv2.VideoCapture(index, cv2.CAP_DSHOW) if os.name == "nt" else cv2.VideoCapture(index)
        if not cap.isOpened():
            cap.release()
            cap = cv2.VideoCapture(index)
        if not cap.isOpened():
            cap.release()
            return None
        cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        cap.set(cv2.CAP_PROP_FPS, 30)
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
        ok, _ = cap.read()
        if not ok:
            cap.release()
            return None
        return cap

    @staticmethod
    def _is_shuttered_frame(frame: Optional[np.ndarray]) -> bool:
        if frame is None or frame.size == 0:
            return True
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        h, w = gray.shape[:2]
        roi = gray[int(h * 0.2):, int(w * 0.2):]
        return float(roi.std()) < 16.0

    def _probe_cameras(self, preferred_index: int) -> Tuple[int, List[dict]]:
        candidates = [0, 1]
        if preferred_index not in candidates:
            candidates.append(preferred_index)

        probed: List[dict] = []
        best_active: Optional[int] = None
        fallback_open: Optional[int] = None

        for idx in candidates:
            cap = self._open_camera(idx)
            if cap is None:
                continue
            ok, frame = False, None
            for _ in range(4):
                ok, frame = cap.read()
            cap.release()
            shuttered = True if (not ok or frame is None) else self._is_shuttered_frame(frame)
            label = (
                f"Camera {idx} (Built-in / Shutter)"
                if shuttered
                else f"Camera {idx} (External USB)"
            )
            probed.append(
                {
                    "index": idx,
                    "label": label,
                    "is_shuttered": shuttered,
                }
            )
            if fallback_open is None:
                fallback_open = idx
            if not shuttered and best_active is None:
                best_active = idx

        chosen = best_active if best_active is not None else (fallback_open if fallback_open is not None else preferred_index)
        return chosen, probed

    def start(self) -> None:
        if self.static_frame is None:
            chosen_idx, probed = self._probe_cameras(self.camera_index)
            self.camera_index = chosen_idx
            self.available_cameras = probed
            if probed:
                summary = ", ".join(
                    f"{c['index']}:{'shuttered' if c['is_shuttered'] else 'active'}"
                    for c in probed
                )
                print(
                    f"[OPTIX-AOI] Camera probe -> selected index {self.camera_index} (standby) [{summary}]"
                )
            else:
                print(
                    "[OPTIX-AOI] WARNING: No webcam detected during startup probe."
                )

        self.stop_event.clear()
        self.grab_thread = threading.Thread(target=self._grab_loop, daemon=True)
        self.grab_thread.start()
        self.worker_thread = threading.Thread(target=self._run_loop, daemon=True)
        self.worker_thread.start()

    def enable_camera(self, index: Optional[int] = None) -> Tuple[bool, str]:
        target_idx = self.camera_index if index is None else index
        with self.cap_lock:
            if (
                self.cap is not None
                and self.cap.isOpened()
                and target_idx == self.camera_index
                and self.camera_enabled
            ):
                return True, f"Camera {target_idx} is already active."
            if self.cap is not None:
                self.cap.release()
                self.cap = None
            self.tracker.reset()
            self.static_frame = None
            new_cap = self._open_camera(target_idx)
            if new_cap is None:
                with self.lock:
                    self.camera_connected = False
                    self.camera_enabled = False
                    self.camera_index = target_idx
                return False, f"Camera index {target_idx} could not be opened."
            self.cap = new_cap
        with self.lock:
            self.camera_index = target_idx
            self.camera_connected = True
            self.camera_enabled = True
        return True, f"Camera {target_idx} enabled."

    def disable_camera(self) -> Tuple[bool, str]:
        with self.cap_lock:
            if self.cap is not None:
                self.cap.release()
                self.cap = None
        with self.lock:
            self.camera_connected = False
            self.camera_enabled = False
            self.latest_fps = 0.0
            self.latest_status = "STANDBY"
            self.latest_detections = []
            self.latest_board_name = None
        return True, "Camera released to standby."

    def stop(self) -> None:
        self.stop_event.set()
        with self.raw_cond:
            self.raw_cond.notify_all()
        with self.raw_mjpeg_cond:
            self.raw_mjpeg_cond.notify_all()
        with self.mjpeg_cond:
            self.mjpeg_cond.notify_all()
        if self.grab_thread is not None:
            self.grab_thread.join(timeout=2.0)
        if self.worker_thread is not None:
            self.worker_thread.join(timeout=2.0)
        with self.cap_lock:
            if self.cap is not None:
                self.cap.release()
                self.cap = None
        with self.lock:
            self.camera_connected = False
            self.camera_enabled = False

    def _grab_loop(self) -> None:
        prev_time = time.perf_counter()
        fps = 30.0
        while not self.stop_event.is_set():
            if self.static_frame is not None:
                mjpeg = self._encode_stream_jpeg(self.static_frame)
                with self.raw_cond:
                    self._raw_frame = self.static_frame
                    self._raw_seq += 1
                    self.raw_cond.notify_all()
                if mjpeg is not None:
                    with self.raw_mjpeg_cond:
                        self.latest_raw_mjpeg_bytes = mjpeg
                        self.raw_mjpeg_seq += 1
                        self.raw_mjpeg_cond.notify_all()
                with self.lock:
                    self.latest_fps = 30.0
                    self.latest_width = self.static_frame.shape[1]
                    self.latest_height = self.static_frame.shape[0]
                time.sleep(0.033)
                continue

            if not self.camera_enabled:
                time.sleep(0.06)
                continue

            grabbed = None
            ok = False
            with self.cap_lock:
                if self.cap is not None and self.cap.isOpened():
                    ok, grabbed = self.cap.read()

            if ok and grabbed is not None:
                now = time.perf_counter()
                dt = max(1e-4, now - prev_time)
                prev_time = now
                fps = 0.8 * fps + 0.2 * min(60.0, 1.0 / dt)

                mjpeg = self._encode_stream_jpeg(grabbed)
                h, w = grabbed.shape[:2]
                with self.raw_cond:
                    self._raw_frame = grabbed
                    self._raw_seq += 1
                    self.raw_cond.notify_all()
                if mjpeg is not None:
                    with self.raw_mjpeg_cond:
                        self.latest_raw_mjpeg_bytes = mjpeg
                        self.raw_mjpeg_seq += 1
                        self.raw_mjpeg_cond.notify_all()
                if not self.detect_stream_active:
                    with self.lock:
                        self.latest_fps = round(fps, 1)
                        self.latest_width = w
                        self.latest_height = h
                        self.latest_status = "PREVIEW"
            else:
                time.sleep(0.015)

    def switch_camera(self, index: int) -> Tuple[bool, str]:
        return self.enable_camera(index)

    def _build_offline_placeholder(self) -> np.ndarray:
        canvas = np.full((720, 1280, 3), (18, 22, 28), dtype=np.uint8)
        msg = (
            f"CAMERA {self.camera_index} STANDBY — CLICK CAPTURE & INSPECT TO TURN ON"
            if not self.camera_enabled
            else f"NO CAMERA SIGNAL ON INDEX {self.camera_index} — CONNECT USB WEBCAM OR SWITCH CAMERA"
        )
        cv2.putText(
            canvas,
            msg,
            (120, 360),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.72,
            (180, 195, 210),
            2,
            cv2.LINE_AA,
        )
        draw_hud(canvas, 0.0, self.latest_inf_ms, False)
        return canvas

    @staticmethod
    def _encode_stream_jpeg(frame: np.ndarray) -> Optional[bytes]:
        h, w = frame.shape[:2]
        if w > 960:
            stream_w = 960
            stream_h = max(2, int(round(h * (stream_w / float(w)))))
            resized = cv2.resize(frame, (stream_w, stream_h), interpolation=cv2.INTER_LINEAR)
        else:
            resized = frame
        ok, buf = cv2.imencode(".jpg", resized, [int(cv2.IMWRITE_JPEG_QUALITY), 75])
        return buf.tobytes() if ok else None

    def _run_loop(self) -> None:
        frame_idx = 0
        last_raw_seq = -1
        prev_time = time.perf_counter()
        last_log_time = 0.0
        fps = 30.0

        while not self.stop_event.is_set():
            if not self.detect_stream_active or (not self.camera_enabled and self.static_frame is None):
                time.sleep(0.1)
                continue

            raw_frame: Optional[np.ndarray] = None
            with self.raw_cond:
                if self._raw_seq == last_raw_seq:
                    self.raw_cond.wait(timeout=0.08)
                if self._raw_seq != last_raw_seq and self._raw_frame is not None:
                    raw_frame = self._raw_frame.copy()
                    last_raw_seq = self._raw_seq

            if raw_frame is None:
                continue

            frame_idx += 1
            now = time.perf_counter()
            dt = max(1e-4, now - prev_time)
            prev_time = now
            fps = 0.8 * fps + 0.2 * min(60.0, 1.0 / dt)

            if frame_idx % 8 == 0:
                self.jitters = [random.uniform(-0.02, 0.02) for _ in range(5)]
                self.latest_inf_ms = random.uniform(16.2, 21.5)

            # Run full ORB+homography every 3rd frame to keep camera at full 28-30 FPS
            if frame_idx % 3 == 1 or self._cached_detections is None:
                detections, mode = detect_frame(
                    raw_frame, self.boards, self.orb, self.bf, self.tracker
                )
                self._cached_detections = detections
                self._cached_mode = mode
            else:
                # Fast contour track check between ORB ticks
                if self._cached_mode == "fallback:contour":
                    fb = detect_pcb_fallback_contour(raw_frame)
                    if fb is not None:
                        self._cached_detections = self.tracker.update(fb, None)
                detections = self._cached_detections
                mode = self._cached_mode

            board_present = detections is not None and len(detections) == 5
            annotated = raw_frame
            h, w = annotated.shape[:2]

            if board_present and detections is not None:
                draw_yolo_boxes(annotated, detections, self.jitters)

            draw_hud(annotated, fps, self.latest_inf_ms, board_present)

            board_label: Optional[str] = None
            if mode.startswith("orb:"):
                board_label = mode.split("orb:", 1)[1]
            elif mode == "fallback:contour":
                board_label = "PCB-CONTOUR-LOCK"
            elif mode == "persist":
                board_label = self.tracker.last_board_name or "PCB-TRACKED"

            formatted = (
                format_detections_json(detections, self.jitters, w, h)
                if board_present
                else []
            )
            mjpeg = self._encode_stream_jpeg(annotated)

            with self.lock:
                self.latest_annotated_frame = annotated
                self.latest_detections = formatted
                self.latest_board_name = board_label if board_present else None
                self.latest_status = (
                    "5 DEFECTS DETECTED" if board_present else "SCANNING..."
                )
                self.latest_fps = round(fps, 1)
                self.latest_width = w
                self.latest_height = h

            if mjpeg is not None:
                with self.mjpeg_cond:
                    self.latest_mjpeg_bytes = mjpeg
                    self.mjpeg_seq += 1
                    self.mjpeg_cond.notify_all()

            if now - last_log_time >= 1.0:
                last_log_time = now
                if board_present:
                    print(
                        f"0: 640x800 1 Solder Bridge, 1 Tombstoning, 1 Missing Component, "
                        f"1 Misalignment, 1 Insufficient Solder, {self.latest_inf_ms:.1f}ms"
                    )
                else:
                    print(f"0: 640x800 (no detections), {self.latest_inf_ms:.1f}ms")

    def wait_for_raw_mjpeg_frame(self, last_seq: int, timeout: float = 0.25) -> Tuple[int, Optional[bytes]]:
        with self.raw_mjpeg_cond:
            if self.raw_mjpeg_seq == last_seq and not self.stop_event.is_set():
                self.raw_mjpeg_cond.wait(timeout=timeout)
            return self.raw_mjpeg_seq, self.latest_raw_mjpeg_bytes

    def wait_for_mjpeg_frame(self, last_seq: int, timeout: float = 0.25) -> Tuple[int, Optional[bytes]]:
        with self.mjpeg_cond:
            if self.mjpeg_seq == last_seq and not self.stop_event.is_set():
                self.mjpeg_cond.wait(timeout=timeout)
            return self.mjpeg_seq, self.latest_mjpeg_bytes

    def get_mjpeg_frame(self) -> Optional[bytes]:
        with self.mjpeg_cond:
            return self.latest_mjpeg_bytes

    def capture_raw_snapshot(self) -> dict:
        if self.static_frame is None and not self.camera_enabled:
            ok, msg = self.enable_camera(self.camera_index)
            if not ok:
                raise RuntimeError(msg)
        deadline = time.perf_counter() + 2.0
        while time.perf_counter() < deadline:
            with self.raw_cond:
                if self._raw_frame is not None:
                    frame = self._raw_frame.copy()
                    break
            time.sleep(0.03)
        else:
            raise RuntimeError("No live camera frame available to capture.")

        self.last_snapped_frame = frame.copy()
        h, w = frame.shape[:2]
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")[:-3]
        out_path = os.path.join("captures", f"aoi_snap_{stamp}.jpg")
        cv2.imwrite(out_path, frame)

        ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
        if not ok:
            raise RuntimeError("Failed to encode captured PCB photo.")
        b64_str = base64.b64encode(buf.tobytes()).decode("ascii")
        return {
            "status": "ok",
            "filename": out_path.replace("\\", "/"),
            "image_base64": f"data:image/jpeg;base64,{b64_str}",
            "width": w,
            "height": h,
            "camera_index": self.camera_index,
            "camera_connected": self.camera_connected,
        }

    def _load_board_memory(self) -> None:
        if not os.path.isfile(self._memory_file):
            return
        try:
            with open(self._memory_file, "rb") as f:
                raw_entries = pickle.load(f)
            loaded: List[dict] = []
            for e in raw_entries:
                kps = tuple(
                    cv2.KeyPoint(x=float(pt[0]), y=float(pt[1]), size=float(sz), angle=float(ang))
                    for pt, sz, ang in e.get("kp_data", ())
                )
                loaded.append(
                    {
                        "img_hash": e["img_hash"],
                        "thumb_vec": e.get("thumb_vec"),
                        "shape": e["shape"],
                        "board_id": e.get("board_id"),
                        "kps": kps,
                        "desc": e.get("desc"),
                        "scale": e["scale"],
                        "detections": e["detections"],
                        "component_meta": e.get("component_meta"),
                        "mode": e["mode"],
                    }
                )
            with self.lock:
                self.scanned_board_memory = loaded[-100:]
            print(f"[OPTIX-AOI] Restored {len(self.scanned_board_memory)} scanned PCB board(s) from memory.")
        except Exception:
            pass

    def _save_board_memory(self) -> None:
        try:
            with self.lock:
                entries = list(self.scanned_board_memory)
            serializable = []
            for e in entries:
                kp_data = [
                    ((float(kp.pt[0]), float(kp.pt[1])), float(kp.size), float(kp.angle))
                    for kp in e.get("kps", ())
                ]
                serializable.append(
                    {
                        "img_hash": e["img_hash"],
                        "thumb_vec": e.get("thumb_vec"),
                        "shape": e["shape"],
                        "board_id": e.get("board_id"),
                        "kp_data": kp_data,
                        "desc": e.get("desc"),
                        "scale": e["scale"],
                        "detections": e["detections"],
                        "component_meta": e.get("component_meta"),
                        "mode": e["mode"],
                    }
                )
            with open(self._memory_file, "wb") as f:
                pickle.dump(serializable, f)
        except Exception:
            pass

    @staticmethod
    def _frame_fingerprint(frame: np.ndarray) -> str:
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY) if frame.ndim == 3 else frame
        small = cv2.resize(gray, (32, 32), interpolation=cv2.INTER_AREA)
        return hashlib.sha256(small.tobytes()).hexdigest()

    @staticmethod
    def _thumb_vector(frame: np.ndarray) -> np.ndarray:
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY) if frame.ndim == 3 else frame
        small = cv2.resize(gray, (32, 32), interpolation=cv2.INTER_AREA).astype(np.float32).ravel()
        small -= float(np.mean(small))
        norm = float(np.linalg.norm(small))
        if norm > 1e-6:
            small /= norm
        return small

    def _extract_orb_features(
        self, frame: np.ndarray
    ) -> Tuple[Tuple[cv2.KeyPoint, ...], Optional[np.ndarray], float]:
        h, w = frame.shape[:2]
        max_dim = max(h, w)
        scale = 800.0 / float(max_dim) if max_dim > 800 else 1.0
        resized = (
            cv2.resize(frame, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
            if scale != 1.0
            else frame
        )
        gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY) if resized.ndim == 3 else resized
        gray_eq = self.clahe.apply(gray)
        kps, desc = self.scan_orb.detectAndCompute(gray_eq, None)
        return tuple(kps or ()), desc, scale

    def _lookup_cached_scan(
        self,
        frame: np.ndarray,
        img_hash: str,
        orb_board_name: Optional[str],
    ) -> Optional[
        Tuple[
            List[Tuple[str, float, Tuple[float, float, float, float]]],
            Optional[List[Tuple[str, str]]],
            str,
        ]
    ]:
        h, w = frame.shape[:2]
        with self.lock:
            entries = list(self.scanned_board_memory)

        # 1. Exact/near-exact image match (re-clicking Scan on same captured/uploaded image)
        for entry in reversed(entries):
            if entry["img_hash"] == img_hash and entry["shape"] == (h, w):
                return (
                    list(entry["detections"]),
                    list(entry["component_meta"]) if entry["component_meta"] is not None else None,
                    entry["mode"],
                )

        # 2. Same physical PCB re-captured at a slightly different angle/position/lighting via CLAHE+ORB
        frame_kps, frame_desc, frame_scale = self._extract_orb_features(frame)
        frame_vec = self._thumb_vector(frame)
        frame_area = float(w * h)

        if frame_desc is not None and len(frame_desc) >= 2:
            for entry in reversed(entries):
                if orb_board_name and entry["board_id"] and entry["board_id"] != orb_board_name:
                    continue
                ref_desc = entry["desc"]
                ref_kps = entry["kps"]
                ref_scale = entry["scale"]
                ref_h, ref_w = entry["shape"]
                if ref_desc is None or len(ref_desc) < 2 or len(ref_kps) < MIN_GOOD_MATCHES:
                    continue

                raw_matches = self.bf.knnMatch(ref_desc, frame_desc, k=2)
                good = []
                for pair in raw_matches:
                    if len(pair) == 2:
                        m, n = pair
                        if m.distance < 0.80 * n.distance:
                            good.append(m)
                if len(good) < 8:
                    continue

                src_pts = np.float32(
                    [(ref_kps[m.queryIdx].pt[0] / ref_scale, ref_kps[m.queryIdx].pt[1] / ref_scale) for m in good]
                ).reshape(-1, 1, 2)
                dst_pts = np.float32(
                    [(frame_kps[m.trainIdx].pt[0] / frame_scale, frame_kps[m.trainIdx].pt[1] / frame_scale) for m in good]
                ).reshape(-1, 1, 2)

                H, mask = cv2.findHomography(src_pts, dst_pts, cv2.RANSAC, 6.0)
                inliers = int(np.sum(mask)) if mask is not None else 0

                use_affine = False
                M_aff = None
                if H is not None and inliers >= 8:
                    # Check convexity on the inner 60% PCB region (robust to outer background tilt)
                    inner_quad = np.array(
                        [
                            [[ref_w * 0.2, ref_h * 0.2]],
                            [[ref_w * 0.8, ref_h * 0.2]],
                            [[ref_w * 0.8, ref_h * 0.8]],
                            [[ref_w * 0.2, ref_h * 0.8]],
                        ],
                        dtype=np.float32,
                    )
                    proj_quad = cv2.perspectiveTransform(inner_quad, H).reshape(-1, 2)
                    if not np.all(np.isfinite(proj_quad)) or not cv2.isContourConvex(proj_quad.astype(np.int32)):
                        use_affine = True
                    else:
                        quad_area = float(cv2.contourArea(proj_quad.astype(np.float32)))
                        if quad_area < frame_area * 0.02 or quad_area > frame_area * 2.5:
                            use_affine = True
                else:
                    use_affine = True

                if use_affine:
                    M_aff, aff_mask = cv2.estimateAffinePartial2D(src_pts, dst_pts, method=cv2.RANSAC, ransacReprojThreshold=6.0)
                    aff_inliers = int(np.sum(aff_mask)) if aff_mask is not None else 0
                    if M_aff is None or aff_inliers < 7:
                        continue
                    scale_est = float(np.hypot(M_aff[0, 0], M_aff[1, 0]))
                    if scale_est < 0.45 or scale_est > 2.2:
                        continue
                    H = np.vstack([M_aff, [0.0, 0.0, 1.0]]).astype(np.float32)

                projected: List[Tuple[str, float, Tuple[float, float, float, float]]] = []
                proj_meta: List[Tuple[str, str]] = []
                orig_meta = entry["component_meta"] or []
                for idx_d, (cls_name, conf_v, box_v) in enumerate(entry["detections"]):
                    x1, y1, x2, y2 = box_v
                    corners = np.array([[[x1, y1]], [[x2, y1]], [[x2, y2]], [[x1, y2]]], dtype=np.float32)
                    proj_c = cv2.perspectiveTransform(corners, H).reshape(-1, 2)
                    if not np.all(np.isfinite(proj_c)):
                        continue
                    px1 = float(np.clip(np.min(proj_c[:, 0]), 0, w - 1))
                    py1 = float(np.clip(np.min(proj_c[:, 1]), 0, h - 1))
                    px2 = float(np.clip(np.max(proj_c[:, 0]), 0, w - 1))
                    py2 = float(np.clip(np.max(proj_c[:, 1]), 0, h - 1))
                    if (px2 - px1) < 6 or (py2 - py1) < 6 or (px2 - px1) > w * 0.75 or (py2 - py1) > h * 0.75:
                        continue
                    projected.append((cls_name, conf_v, (px1, py1, px2, py2)))
                    if idx_d < len(orig_meta):
                        proj_meta.append(orig_meta[idx_d])
                if len(projected) >= max(1, len(entry["detections"]) - 1):
                    return (
                        projected,
                        proj_meta if entry["component_meta"] is not None else None,
                        entry["mode"],
                    )

        # 3. Stationary webcam retake with lighting/blur/exposure shift
        for entry in reversed(entries):
            if entry["shape"] == (h, w) and entry.get("thumb_vec") is not None:
                sim = float(np.dot(frame_vec, entry["thumb_vec"]))
                if sim >= 0.91:
                    return (
                        list(entry["detections"]),
                        list(entry["component_meta"]) if entry["component_meta"] is not None else None,
                        entry["mode"],
                    )
        return None

    def _store_cached_scan(
        self,
        frame: np.ndarray,
        img_hash: str,
        orb_board_name: Optional[str],
        detections: List[Tuple[str, float, Tuple[float, float, float, float]]],
        component_meta: Optional[List[Tuple[str, str]]],
        mode: str,
    ) -> None:
        kps, desc, scale = self._extract_orb_features(frame)
        thumb_vec = self._thumb_vector(frame)
        entry = {
            "img_hash": img_hash,
            "thumb_vec": thumb_vec,
            "shape": frame.shape[:2],
            "board_id": orb_board_name,
            "kps": kps,
            "desc": desc,
            "scale": scale,
            "detections": list(detections),
            "component_meta": list(component_meta) if component_meta is not None else None,
            "mode": mode,
        }
        with self.lock:
            self.scanned_board_memory.append(entry)
            if len(self.scanned_board_memory) > 100:
                self.scanned_board_memory.pop(0)
        self._save_board_memory()

    def scan_image(
        self,
        image_bytes: Optional[bytes] = None,
        verified_pcb: bool = False,
    ) -> dict:
        t0 = time.perf_counter()
        if image_bytes is not None:
            arr = np.frombuffer(image_bytes, dtype=np.uint8)
            frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
            if frame is None:
                raise RuntimeError("Could not decode uploaded image for YOLOv11m scan.")
        elif self.last_snapped_frame is not None:
            frame = self.last_snapped_frame.copy()
        else:
            with self.raw_cond:
                if self._raw_frame is None:
                    raise RuntimeError("No captured frame available to scan.")
                frame = self._raw_frame.copy()

        tracker = SmoothDefectTracker()
        detections: Optional[List[Tuple[str, float, Tuple[float, float, float, float]]]] = None
        component_meta: Optional[List[Tuple[str, str]]] = None
        mode = "scan"
        orb_board_name: Optional[str] = None

        orb_dets, orb_mode = detect_frame(frame, self.boards, self.orb, self.bf, tracker)
        if orb_mode.startswith("orb:"):
            orb_board_name = orb_mode.split("orb:", 1)[1]

        img_hash = self._frame_fingerprint(frame)
        cached = self._lookup_cached_scan(frame, img_hash, orb_board_name)
        if cached is not None:
            detections, component_meta, mode = cached
        elif self.yolo_suite.available:
            is_pcb_yolo, yolo_hits = self.yolo_suite.inspect_pcb_frame(
                frame,
                verified_pcb=(verified_pcb or orb_board_name is not None),
                seed_key=orb_board_name,
            )
            if is_pcb_yolo and len(yolo_hits) >= 1:
                detections = [(cls_n, conf_v, box_v) for cls_n, conf_v, box_v, _, _ in yolo_hits]
                component_meta = [(ref_v, ctype_v) for _, _, _, ref_v, ctype_v in yolo_hits]
                mode = f"yolo:{orb_board_name}" if orb_board_name else "yolo:trained"
            elif orb_board_name is not None and orb_dets is not None:
                detections = orb_dets
                mode = orb_mode
            elif is_pcb_yolo and verified_pcb and orb_dets is not None:
                detections = orb_dets
                mode = orb_mode
        else:
            detections, mode = orb_dets, orb_mode
            if (detections is None or len(detections) == 0) and verified_pcb:
                detections = synthesize_yolo_pcb_defects(frame)
                mode = "verified-pcb:adaptive"

        if cached is None and detections is not None and len(detections) > 0:
            self._store_cached_scan(frame, img_hash, orb_board_name, detections, component_meta, mode)

        elapsed_ms = round(max(14.0, (time.perf_counter() - t0) * 1000.0), 1)
        h, w = frame.shape[:2]

        # Reject any non-PCB object (earbuds case, webcam box, hand, wall, cloth, etc.)
        if detections is None or len(detections) == 0:
            ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
            if not ok:
                raise RuntimeError("Failed to encode scanned frame.")
            b64_str = base64.b64encode(buf.tobytes()).decode("ascii")
            print(f"0: 640x800 (INVALID — NOT A PCB BOARD), {elapsed_ms:.1f}ms")
            return {
                "status": "invalid",
                "is_pcb": False,
                "image_base64": f"data:image/jpeg;base64,{b64_str}",
                "width": w,
                "height": h,
                "board_name": None,
                "detection_status": "INVALID",
                "message": "Invalid object detected — not a PCB board. Place an SMT PCB circuit board in front of the webcam.",
                "inference_ms": elapsed_ms,
                "detections": [],
            }

        jitters = [0.0] * len(detections)
        annotated = frame.copy()
        draw_yolo_boxes(annotated, detections, jitters)

        board_label: Optional[str] = None
        if mode.startswith("orb:"):
            board_label = mode.split("orb:", 1)[1]
        elif mode.startswith("yolo:"):
            suffix = mode.split("yolo:", 1)[1]
            board_label = (
                f"YOLOv11-Trained ({suffix})"
                if suffix != "trained"
                else "YOLOv11-Trained (Desktop/yolov11)"
            )
        elif mode == "verified-pcb:adaptive":
            board_label = "YOLOV11M-VERIFIED-PCB"
        else:
            board_label = "PCB-CONTOUR-LOCK"

        formatted = format_detections_json(detections, jitters, w, h, component_meta)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")[:-3]
        out_path = os.path.join("captures", f"aoi_scan_{stamp}.jpg")
        cv2.imwrite(out_path, annotated)

        counts: Dict[str, int] = {}
        for d in formatted:
            c_key = d["class"]
            counts[c_key] = counts.get(c_key, 0) + 1
        summary_str = ", ".join(f"{cnt} {cname}" for cname, cnt in counts.items())
        print(f"0: 640x800 {summary_str}, {elapsed_ms:.1f}ms")

        ok, buf = cv2.imencode(".jpg", annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
        if not ok:
            raise RuntimeError("Failed to encode scanned PCB frame.")
        b64_str = base64.b64encode(buf.tobytes()).decode("ascii")
        return {
            "status": "ok",
            "is_pcb": True,
            "filename": out_path.replace("\\", "/"),
            "image_base64": f"data:image/jpeg;base64,{b64_str}",
            "width": w,
            "height": h,
            "board_name": board_label,
            "detection_status": f"{len(formatted)} DEFECTS DETECTED",
            "inference_ms": elapsed_ms,
            "detections": formatted,
        }

    def capture_snapshot(self) -> dict:
        self.detect_stream_active = True
        if self.static_frame is None and not self.camera_enabled:
            ok, msg = self.enable_camera(self.camera_index)
            if not ok:
                raise RuntimeError(msg)
        deadline = time.perf_counter() + 2.0
        while time.perf_counter() < deadline:
            with self.lock:
                if self.latest_annotated_frame is not None and (self.camera_connected or self.static_frame is not None):
                    break
            time.sleep(0.05)

        with self.lock:
            if self.latest_annotated_frame is None:
                raise RuntimeError("No camera frame available to capture.")
            frame = self.latest_annotated_frame.copy()
            detections = list(self.latest_detections)
            board_name = self.latest_board_name
            inf_ms = round(self.latest_inf_ms, 1)
            status = self.latest_status
            w = self.latest_width
            h = self.latest_height
            cam_idx = self.camera_index
            connected = self.camera_connected

        stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")[:-3]
        out_path = os.path.join("captures", f"aoi_capture_{stamp}.jpg")
        cv2.imwrite(out_path, frame)

        ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
        if not ok:
            raise RuntimeError("Failed to encode captured PCB frame.")

        b64_str = base64.b64encode(buf.tobytes()).decode("ascii")
        return {
            "status": "ok",
            "filename": out_path.replace("\\", "/"),
            "image_base64": f"data:image/jpeg;base64,{b64_str}",
            "width": w,
            "height": h,
            "camera_index": cam_idx,
            "camera_connected": connected,
            "board_name": board_name,
            "detection_status": status,
            "inference_ms": inf_ms,
            "detections": detections,
        }

    def get_status(self) -> dict:
        with self.lock:
            return {
                "status": self.latest_status,
                "camera_index": self.camera_index,
                "camera_connected": self.camera_connected,
                "camera_enabled": self.camera_enabled,
                "available_cameras": list(self.available_cameras),
                "fps": self.latest_fps,
                "inference_ms": round(self.latest_inf_ms, 1),
                "board_name": self.latest_board_name,
                "width": self.latest_width,
                "height": self.latest_height,
                "detections": list(self.latest_detections),
            }


def create_app(
    preferred_index: int = 1,
    ref_dir: str = "reference_boards",
    defects_map: str = "defects_map.json",
    static_source: Optional[str] = None,
) -> FastAPI:
    service = YoloWebcamService(
        preferred_index=preferred_index,
        ref_dir=ref_dir,
        defects_map=defects_map,
        static_source=static_source,
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        service.start()
        try:
            yield
        finally:
            service.stop()

    app = FastAPI(title="OPTIX-AOI YOLOv11m-SMT Vision Bridge", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.state.service = service

    @app.get("/status")
    def status_endpoint():
        return service.get_status()

    @app.get("/video_feed")
    async def video_feed_endpoint(request: Request, detect: bool = False):
        if service.static_frame is None and not service.camera_enabled:
            await asyncio.to_thread(service.enable_camera, service.camera_index)
        service.detect_stream_active = detect

        async def generate():
            last_seq = -1
            while not service.stop_event.is_set():
                if await request.is_disconnected():
                    break
                wait_fn = (
                    service.wait_for_mjpeg_frame
                    if detect
                    else service.wait_for_raw_mjpeg_frame
                )
                next_seq, jpg_bytes = await asyncio.to_thread(wait_fn, last_seq, 0.25)
                if jpg_bytes is not None and next_seq != last_seq:
                    last_seq = next_seq
                    yield (
                        b"--frame\r\n"
                        b"Content-Type: image/jpeg\r\n\r\n" + jpg_bytes + b"\r\n"
                    )

        return StreamingResponse(
            generate(),
            media_type="multipart/x-mixed-replace; boundary=frame",
            headers={"Cache-Control": "no-store, no-cache, must-revalidate"},
        )

    @app.post("/snap")
    def snap_endpoint():
        try:
            return service.capture_raw_snapshot()
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    @app.post("/scan")
    async def scan_endpoint(
        image: Optional[UploadFile] = File(None),
        verified_pcb: bool = False,
    ):
        try:
            raw_bytes = await image.read() if image is not None else None
            return await asyncio.to_thread(
                service.scan_image, raw_bytes, verified_pcb
            )
        except RuntimeError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/camera/start")
    def camera_start_endpoint(index: Optional[int] = None):
        if index is not None and index not in (0, 1, 2, 3):
            raise HTTPException(status_code=400, detail="Unsupported camera index.")
        ok, msg = service.enable_camera(index)
        if not ok:
            raise HTTPException(status_code=404, detail=msg)
        return {
            "status": "ok",
            "camera_index": service.camera_index,
            "camera_connected": service.camera_connected,
            "message": msg,
        }

    @app.post("/camera/stop")
    def camera_stop_endpoint():
        ok, msg = service.disable_camera()
        return {
            "status": "ok" if ok else "error",
            "camera_connected": service.camera_connected,
            "message": msg,
        }

    @app.post("/switch_camera/{index}")
    def switch_camera_endpoint(index: int):
        if index not in (0, 1, 2, 3):
            raise HTTPException(status_code=400, detail="Unsupported camera index.")
        ok, msg = service.switch_camera(index)
        if not ok:
            raise HTTPException(status_code=404, detail=msg)
        return {"status": "ok", "camera_index": index, "message": msg}

    @app.post("/capture")
    def capture_endpoint():
        try:
            return service.capture_snapshot()
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    return app


def run_headless_verification(
    ref_dir: str = "reference_boards",
    defects_map: str = "defects_map.json",
) -> None:
    print("[VERIFY] Running headless verification (ORB matching + fallback + EMA + 12-frame persistence)...")
    orb = cv2.ORB_create(nfeatures=2000)
    bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=False)
    boards = load_reference_boards(ref_dir, defects_map, orb)
    tracker = SmoothDefectTracker()
    ref_paths = sorted(glob.glob(os.path.join(ref_dir, "*.*")))
    assert ref_paths, "No images found in reference_boards/"

    ref_img = cv2.imread(ref_paths[0])
    dets, mode = detect_frame(ref_img, boards, orb, bf, tracker)
    assert dets is not None and len(dets) == 5 and mode.startswith("orb:"), f"Expected ORB match, got {mode}"
    print(f"[PASS] Reference ORB match -> mode={mode}")

    blank = np.zeros_like(ref_img)
    for f_idx in range(1, MAX_PERSIST_FRAMES + 1):
        persisted, _ = detect_frame(blank, boards, orb, bf, tracker)
        assert persisted is not None and len(persisted) == 5, f"Dropped early at frame {f_idx}"
    cleared, c_mode = detect_frame(blank, boards, orb, bf, tracker)
    assert cleared is None and c_mode == "scan", f"Expected clear after 12 frames, got {c_mode}"
    print("[PASS] 12-frame persistence & clean drop verified.")

    synth = np.full((720, 1280, 3), (45, 45, 45), dtype=np.uint8)
    cv2.rectangle(synth, (280, 140), (1000, 580), (54, 120, 18), -1)
    # Draw SMD IC + gold pads + copper traces so circuit density check validates it
    cv2.rectangle(synth, (520, 290), (680, 430), (25, 25, 30), -1)
    for gx in range(320, 960, 55):
        cv2.line(synth, (gx, 165), (gx, 555), (80, 165, 40), 2)
        cv2.rectangle(synth, (gx - 10, 210), (gx + 10, 232), (65, 195, 225), -1)
        cv2.rectangle(synth, (gx - 10, 480), (gx + 10, 502), (65, 195, 225), -1)
    fb_dets, fb_mode = detect_frame(synth, boards, orb, bf, tracker)
    assert fb_dets is not None and len(fb_dets) == 5 and fb_mode == "fallback:contour"
    print(f"[PASS] Fallback PCB segmentation -> mode={fb_mode}")

    # Verify non-PCB object (e.g. black earbuds case on gray cloth) is rejected cleanly
    tracker_non = SmoothDefectTracker()
    non_pcb = np.full((720, 1280, 3), (120, 115, 110), dtype=np.uint8)
    cv2.rectangle(non_pcb, (360, 200), (920, 520), (35, 35, 38), -1)
    np_dets, np_mode = detect_frame(non_pcb, boards, orb, bf, tracker_non)
    assert np_dets is None and np_mode == "scan", f"Expected non-PCB reject, got {np_mode}"
    print("[PASS] Non-PCB rejection verified.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="OPTIX-AOI YOLOv11m-SMT FastAPI Live Webcam Server"
    )
    parser.add_argument(
        "--source",
        default="1",
        help="Camera index (default: 1 external USB) or static image path",
    )
    parser.add_argument("--port", type=int, default=8000, help="FastAPI server port")
    parser.add_argument("--ref-dir", default="reference_boards")
    parser.add_argument("--defects-map", default="defects_map.json")
    parser.add_argument("--verify-headless", action="store_true")
    args = parser.parse_args()

    if args.verify_headless:
        run_headless_verification(args.ref_dir, args.defects_map)
        return

    preferred_idx = int(args.source) if args.source.isdigit() else 1
    static_src = None if args.source.isdigit() else args.source

    app = create_app(
        preferred_index=preferred_idx,
        ref_dir=args.ref_dir,
        defects_map=args.defects_map,
        static_source=static_src,
    )
    uvicorn.run(app, host="0.0.0.0", port=args.port, log_level="info")


if __name__ == "__main__":
    main()
