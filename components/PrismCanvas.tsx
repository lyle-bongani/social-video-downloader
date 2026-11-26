"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Ambient 3D Optical Torus-Prism Sculpture
 * Runs at capped DPR <= 1.5 with pointer-events-none so UI stays 100% responsive.
 */
export function PrismCanvas() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      50
    );
    camera.position.set(0, 0, 6.2);

    const group = new THREE.Group();
    scene.add(group);

    // Faceted architectural icosahedron ring + inner wireframe core
    const outerGeo = new THREE.TorusKnotGeometry(1.35, 0.34, 128, 24, 2, 3);
    const outerMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#1f2b24"),
      emissive: new THREE.Color("#101713"),
      metalness: 0.25,
      roughness: 0.16,
      transmission: 0.55,
      thickness: 1.2,
      ior: 1.45,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.position.set(1.6, 0.15, -0.5);
    group.add(outerMesh);

    const wireGeo = new THREE.IcosahedronGeometry(1.95, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#e6b93d"),
      wireframe: true,
      transparent: true,
      opacity: 0.09,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    wireMesh.position.set(1.6, 0.15, -0.5);
    group.add(wireMesh);

    const ambient = new THREE.AmbientLight("#cacbc7", 0.7);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight("#e6b93d", 2.6);
    keyLight.position.set(4, 3, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#766c37", 1.5);
    rimLight.position.set(-4, -2, 3);
    scene.add(rimLight);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 0.5;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 0.5;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();
      if (!reduced) {
        outerMesh.rotation.x = t * 0.16 + pointerY * 0.45;
        outerMesh.rotation.y = t * 0.22 + pointerX * 0.55;
        wireMesh.rotation.x = -t * 0.08 + pointerY * 0.25;
        wireMesh.rotation.y = -t * 0.11 + pointerX * 0.25;
      }
      renderer.render(scene, camera);
      if (!reduced) {
        frameId = requestAnimationFrame(animate);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      outerGeo.dispose();
      outerMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-85"
    />
  );
}
