import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import logo3dUrl from '../assets/logo-3d.jpg';

/**
 * Renders the Option 3 (Clay Satin & Biometric Neon) HealthJourney emblem
 * as a circular 3D coin spinning clockwise around its vertical axis.
 */
export default function Asclepius3DCanvas({ orbMode = 'idle', mouseRef }) {
  const mountRef = useRef(null);
  const orbModeRef = useRef(orbMode);

  useEffect(() => {
    orbModeRef.current = orbMode;
  }, [orbMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0, 5.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    // Studio lighting for metallic/glass coin rim & crisp face visibility
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.35);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(3, 4, 5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x2dd4bf, 3.5, 12);
    rimLight.position.set(-3, 1.5, 3);
    scene.add(rimLight);

    const coinGroup = new THREE.Group();
    scene.add(coinGroup);

    const radius = 1.38;
    const thickness = 0.11;

    // 1. Metallic Coin Body / Rim
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: 0x134e4a,
      metalness: 0.72,
      roughness: 0.25,
      clearcoat: 0.7,
      clearcoatRoughness: 0.2,
    });
    const cylinderGeo = new THREE.CylinderGeometry(radius, radius, thickness, 72);
    cylinderGeo.rotateX(Math.PI / 2);
    const coinBody = new THREE.Mesh(cylinderGeo, rimMat);
    coinGroup.add(coinBody);

    // 2. Glowing Neon Outer Bezel Ring (Front & Back edges)
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 1.5,
      metalness: 0.4,
      roughness: 0.2,
    });
    const bezelGeo = new THREE.TorusGeometry(radius, 0.028, 16, 80);
    const frontBezel = new THREE.Mesh(bezelGeo, bezelMat);
    frontBezel.position.z = thickness / 2;
    const backBezel = new THREE.Mesh(bezelGeo, bezelMat);
    backBezel.position.z = -thickness / 2;
    coinGroup.add(frontBezel, backBezel);

    // 3. Circular Logo Artwork on Front & Back Faces
    const textureLoader = new THREE.TextureLoader();
    const logoTex = textureLoader.load(logo3dUrl);
    logoTex.colorSpace = THREE.SRGBColorSpace;
    logoTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const faceMat = new THREE.MeshStandardMaterial({
      map: logoTex,
      roughness: 0.32,
      metalness: 0.08,
    });

    const faceGeo = new THREE.CircleGeometry(radius - 0.02, 72);
    const frontFace = new THREE.Mesh(faceGeo, faceMat);
    frontFace.position.z = thickness / 2 + 0.002;

    const backFace = new THREE.Mesh(faceGeo, faceMat);
    backFace.position.z = -(thickness / 2 + 0.002);
    backFace.rotation.y = Math.PI;

    coinGroup.add(frontFace, backFace);

    // 4. Subtle Ambient Floating Particles
    const particleCount = 34;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 4.5;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 3.6;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 2.0;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x5eead4,
      size: 0.04,
      transparent: true,
      opacity: 0.5,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    const tealGlow = new THREE.Color(0x2dd4bf);
    const emeraldGlow = new THREE.Color(0x34d399);
    const amberGlow = new THREE.Color(0xfbbf24);
    const currentGlow = tealGlow.clone();

    let animId;
    const clock = new THREE.Clock();

    const animate = () => {
      const elapsed = clock.getElapsedTime();
      const mode = orbModeRef.current;
      const isLocked = mode === 'password';

      const targetColor = isLocked
        ? amberGlow
        : mode === 'email'
        ? emeraldGlow
        : tealGlow;
      currentGlow.lerp(targetColor, 0.08);

      bezelMat.emissive.copy(currentGlow);
      bezelMat.color.copy(currentGlow);
      rimLight.color.copy(currentGlow);
      pMat.color.copy(currentGlow);

      // Clockwise coin spin around vertical Y axis
      const spinSpeed = isLocked ? 0.022 : 0.011;
      coinGroup.rotation.y -= spinSpeed;

      // Subtle mouse tilt + gentle float
      const mx = mouseRef?.current?.x || 0;
      const my = mouseRef?.current?.y || 0;
      coinGroup.rotation.x += (-my * 0.18 - coinGroup.rotation.x) * 0.07;
      coinGroup.rotation.z += (-mx * 0.06 - coinGroup.rotation.z) * 0.07;
      coinGroup.position.y = Math.sin(elapsed * 1.8) * 0.05;

      particles.rotation.y = -elapsed * 0.04;

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    animate();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: w, height: h } = entry.contentRect;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      cylinderGeo.dispose();
      bezelGeo.dispose();
      faceGeo.dispose();
      pGeo.dispose();
      logoTex.dispose();
      rimMat.dispose();
      bezelMat.dispose();
      faceMat.dispose();
      pMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [mouseRef]);

  return <div ref={mountRef} className="w-full h-full" />;
}
