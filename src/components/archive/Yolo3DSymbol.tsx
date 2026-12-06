"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

function createYoloGradientTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 256, 256, 0);
  grad.addColorStop(0, "#06B6D4");
  grad.addColorStop(0.45, "#0284C7");
  grad.addColorStop(1, "#1D36B8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Interactive Three.js 3D YOLOv11 Symbol:
 * Beveled metallic Ultralytics YOLOv11 3D mark framed by orbiting ENIG gold
 * object-detection corner brackets.
 */
export function Yolo3DSymbol() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const disposables: Array<{ dispose: () => void }> = [];

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      34,
      host.clientWidth / Math.max(1, host.clientHeight),
      0.1,
      50,
    );
    camera.position.set(0, 0.25, 5.2);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    disposables.push(pmrem, envTarget);

    // Lighting
    const ambient = new THREE.AmbientLight("#ffffff", 0.6);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight("#fffaf0", 2.2);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight("#22d3ee", 1.1);
    cyanRim.position.set(-4, -2, 3);
    scene.add(cyanRim);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. 3D Extruded Ultralytics YOLOv11 Swoosh + Orb
    const gradTex = createYoloGradientTexture();
    const yoloMat = new THREE.MeshPhysicalMaterial({
      map: gradTex,
      roughness: 0.22,
      metalness: 0.25,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const orbMat = new THREE.MeshPhysicalMaterial({
      color: "#1428A0",
      roughness: 0.2,
      metalness: 0.28,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    disposables.push(gradTex, yoloMat, orbMat);

    // Left 3D sphere/orb
    const orbGeo = new THREE.SphereGeometry(0.42, 36, 36);
    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    orbMesh.scale.set(1, 1, 0.62);
    orbMesh.position.set(-0.52, 0.2, 0.04);
    rootGroup.add(orbMesh);
    disposables.push(orbGeo);

    // Curved J-swoosh shape
    const swooshShape = new THREE.Shape();
    swooshShape.moveTo(-0.82, -0.32);
    swooshShape.bezierCurveTo(-0.42, -0.96, 0.52, -0.96, 0.84, -0.26);
    swooshShape.bezierCurveTo(0.92, -0.04, 0.94, 0.34, 0.86, 0.56);
    swooshShape.bezierCurveTo(0.74, 0.86, 0.34, 0.88, 0.22, 0.56);
    swooshShape.bezierCurveTo(0.16, 0.38, 0.2, 0.1, 0.16, -0.14);
    swooshShape.bezierCurveTo(0.08, -0.46, -0.38, -0.54, -0.82, -0.32);

    const swooshGeo = new THREE.ExtrudeGeometry(swooshShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.06,
      bevelThickness: 0.06,
    });
    swooshGeo.translate(0, 0, -0.17);
    const swooshMesh = new THREE.Mesh(swooshGeo, yoloMat);
    rootGroup.add(swooshMesh);
    disposables.push(swooshGeo);

    // 2. 3D ENIG Gold Detection Bounding Brackets Orbiting the Logo
    const bracketGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: "#d4af37",
      metalness: 0.92,
      roughness: 0.18,
    });
    const barGeoH = new THREE.BoxGeometry(0.36, 0.065, 0.08);
    const barGeoV = new THREE.BoxGeometry(0.065, 0.36, 0.08);
    disposables.push(goldMat, barGeoH, barGeoV);

    const corners: Array<[number, number, number, number]> = [
      [-1.12, 1.02, 1, -1],
      [1.12, 1.02, -1, -1],
      [-1.12, -1.02, 1, 1],
      [1.12, -1.02, -1, 1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      const hBar = new THREE.Mesh(barGeoH, goldMat);
      hBar.position.set(cx + sx * 0.15, cy, 0.22);
      const vBar = new THREE.Mesh(barGeoV, goldMat);
      vBar.position.set(cx, cy + sy * 0.15, 0.22);
      bracketGroup.add(hBar, vBar);
    }

    // Subtle 3D Emerald Wireframe Frame Behind Logo
    const ringGeo = new THREE.TorusGeometry(1.36, 0.018, 12, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: "#00604a",
      metalness: 0.65,
      roughness: 0.3,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.z = -0.24;
    bracketGroup.add(ringMesh);
    disposables.push(ringGeo, ringMat);

    rootGroup.add(bracketGroup);

    // Interactive pointer tilt
    const pointer = { x: 0, y: 0 };
    const domEl = renderer.domElement;
    const onPointerMove = (e: PointerEvent) => {
      const rect = domEl.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onPointerLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };

    domEl.addEventListener("pointermove", onPointerMove);
    domEl.addEventListener("pointerleave", onPointerLeave);

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      const targetYaw = Math.sin(t * 0.9) * 0.35 + pointer.x * 0.45;
      const targetPitch = Math.cos(t * 0.7) * 0.12 + pointer.y * 0.32;

      rootGroup.rotation.y = THREE.MathUtils.lerp(
        rootGroup.rotation.y,
        targetYaw,
        0.08,
      );
      rootGroup.rotation.x = THREE.MathUtils.lerp(
        rootGroup.rotation.x,
        targetPitch,
        0.08,
      );
      rootGroup.position.y = Math.sin(t * 1.4) * 0.06;

      bracketGroup.rotation.z = Math.sin(t * 0.5) * 0.04;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      domEl.removeEventListener("pointermove", onPointerMove);
      domEl.removeEventListener("pointerleave", onPointerLeave);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (domEl.parentNode === host) {
        host.removeChild(domEl);
      }
    };
  }, []);

  return (
    <div
      ref={hostRef}
      title="Interactive 3D YOLOv11 Vision Emblem"
      className="h-[168px] w-[186px] shrink-0 cursor-pointer sm:h-[186px] sm:w-[210px]"
    />
  );
}

