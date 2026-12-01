import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildings } from '../data/city';
import { disposeModels } from './assets/GameAssets';
import { createClinicModel } from './buildings/clinicModel';

const clinic = buildings.find(building => building.id === 'clinic')!;
function createSignage() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Unable to draw clinic signage.');
  ctx.fillStyle = '#bd852a'; ctx.fillRect(0, 0, 1024, 256);
  for (let x = 0; x < 1024; x += 12) { ctx.fillStyle = x % 24 ? '#b37d27' : '#c28b30'; ctx.fillRect(x, 0, 2, 256); }
  ctx.fillStyle = '#fff9e9';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '700 105px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  ctx.lineWidth = 6; ctx.strokeStyle = '#383b37'; ctx.strokeText('樂活', 212, 126); ctx.fillText('樂活', 212, 126);
  ctx.font = '700 60px "Microsoft JhengHei", "Noto Sans TC", sans-serif'; ctx.lineWidth = 4;
  ctx.strokeText('全齡綜合診所', 445, 132, 545); ctx.fillText('全齡綜合診所', 445, 132, 545);
  for (const [i, text] of ['皮膚專業診療', '高血壓・糖尿病', '頸椎・復健'].entries()) {
    const y = (i + 1) * 256; ctx.fillStyle = '#ed333b'; ctx.fillRect(0, y, 1024, 256);
    ctx.strokeStyle = '#ffb2a3'; ctx.lineWidth = 4; ctx.strokeRect(13, y + 12, 998, 232);
    ctx.textAlign = 'center'; ctx.font = '900 96px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
    ctx.fillStyle = i === 0 ? '#fffdf0' : '#fff05f'; ctx.fillText(text, 512, y + 128, 945);
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  // Keep the existing atlas and material. Async branding only repaints its first
  // row, so missing assets never block the building or the rest of the city.
  texture.userData.branding = 'fallback';
  let disposed = false, signReady = false;
  const logo = new Image(), sign = new Image();
  logo.onload = () => {
    if (disposed || signReady) return;
    // Compensate for atlas-row stretching so the circular logo remains round.
    ctx.drawImage(logo, 28, 20, 150, 216); texture.needsUpdate = true;
    texture.userData.branding = 'provided-logo';
  };
  sign.onload = () => {
    if (disposed) return;
    ctx.drawImage(sign, 0, 0, canvas.width, 256); texture.needsUpdate = true;
    signReady = true; texture.userData.branding = 'provided-sign';
  };
  const releaseImages = () => {
    disposed = true; logo.onload = sign.onload = null;
    texture.removeEventListener('dispose', releaseImages);
  };
  texture.addEventListener('dispose', releaseImages);
  logo.src = `${import.meta.env.BASE_URL}assets/branding/clinic-logo.webp`;
  sign.src = `${import.meta.env.BASE_URL}assets/branding/clinic-sign.webp`;
  return texture;
}

export function ClinicBuilding() {
  const host = useRef<THREE.Group>(null);
  useEffect(() => {
    const container = host.current!, model = createClinicModel(createSignage()); container.add(model);
    return () => { container.remove(model); disposeModels([model]); };
  }, []);
  return <group ref={host} name="clinic-building" position={[clinic.x, 0, clinic.z]} rotation={[0, clinic.rotation ?? 0, 0]} />;
}
