import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { applyLook, FIXED_DT, forwardFrom, stepFlyer } from "@/game/sim";
import { sampleActions } from "@/game/input";
import { getSession } from "@/game/session";
import { useGame } from "@/game/store";
import type { PropInstance } from "@/game/world";
import { WATER_LEVEL } from "@/game/world";

const dummy = new THREE.Object3D();
const lookTarget = new THREE.Vector3();

function Lighting() {
  const lighting = useGame((s) => s.lighting);
  const night = lighting === "night";
  return (
    <>
      {night ? (
        <>
          <hemisphereLight args={["#1c2a3d", "#0b100e", 0.38]} />
          <ambientLight intensity={0.16} color="#8ea4c3" />
          <directionalLight
            position={[-70, 110, -30]}
            intensity={0.48}
            color="#d7e4f2"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-far={420}
            shadow-camera-left={-140}
            shadow-camera-right={140}
            shadow-camera-top={140}
            shadow-camera-bottom={-140}
          />
        </>
      ) : (
        <>
          <hemisphereLight args={["#d7e6ea", "#6d7a58", 0.72]} />
          <ambientLight intensity={0.3} />
          <directionalLight
            position={[90, 150, 50]}
            intensity={1.32}
            color="#fff6ea"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-far={420}
            shadow-camera-left={-140}
            shadow-camera-right={140}
            shadow-camera-top={140}
            shadow-camera-bottom={-140}
          />
        </>
      )}
    </>
  );
}

function Sky() {
  const lighting = useGame((s) => s.lighting);
  const night = lighting === "night";
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(400, 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    const zenith = new THREE.Color(night ? "#0a1018" : "#6ea3bb");
    const horizon = new THREE.Color(night ? "#1a2836" : "#d2e0d8");
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 400;
      const t = Math.min(1, Math.max(0, y * 0.55 + 0.5));
      c.copy(horizon).lerp(zenith, t);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [night]);

  const stars = useMemo(() => {
    const n = 520;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 300 + Math.random() * 70;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.72 + 0.02);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.cos(phi);
      arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);

  return (
    <group>
      <mesh geometry={geo} frustumCulled={false}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      {night ? (
        <points geometry={stars} frustumCulled={false}>
          <pointsMaterial color="#dce6ef" size={1.35} sizeAttenuation={false} depthWrite={false} />
        </points>
      ) : null}
      <mesh position={night ? [-70, 110, -30] : [90, 150, 50]}>
        <sphereGeometry args={[night ? 6 : 8, 12, 12]} />
        <meshBasicMaterial color={night ? "#e4eaf0" : "#fff4d6"} fog={false} />
      </mesh>
    </group>
  );
}

function Terrain() {
  const { world } = getSession();
  const wireframe = useGame((s) => s.wireframe);
  return (
    <mesh geometry={world.terrainGeo} receiveShadow castShadow dispose={null}>
      <meshLambertMaterial vertexColors flatShading wireframe={wireframe} color="#ffffff" />
    </mesh>
  );
}

function Water() {
  const wireframe = useGame((s) => s.wireframe);
  const night = useGame((s) => s.lighting) === "night";
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER_LEVEL, 0]} receiveShadow>
      <circleGeometry args={[210, 48]} />
      <meshLambertMaterial
        color={night ? "#1a3d42" : "#2f6b6e"}
        transparent
        opacity={0.72}
        wireframe={wireframe}
        depthWrite={false}
      />
    </mesh>
  );
}

function Pines({ items }: { items: PropInstance[] }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const wireframe = useGame((s) => s.wireframe);

  useLayoutEffect(() => {
    const trunk = trunkRef.current;
    const crown = crownRef.current;
    if (!trunk || !crown) return;
    for (let i = 0; i < items.length; i++) {
      const p = items[i]!;
      dummy.position.set(p.x, p.y + 0.55 * p.scale, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(0.22 * p.scale, 1.15 * p.scale, 0.22 * p.scale);
      dummy.updateMatrix();
      trunk.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, p.y + 2.05 * p.scale, p.z);
      dummy.scale.set(1.15 * p.scale, 2.35 * p.scale, 1.15 * p.scale);
      dummy.updateMatrix();
      crown.setMatrixAt(i, dummy.matrix);
    }
    trunk.instanceMatrix.needsUpdate = true;
    crown.instanceMatrix.needsUpdate = true;
    trunk.computeBoundingSphere();
    crown.computeBoundingSphere();
  }, [items]);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, items.length]} castShadow>
        <cylinderGeometry args={[0.5, 0.65, 1, 5]} />
        <meshLambertMaterial color="#5a4638" flatShading wireframe={wireframe} />
      </instancedMesh>
      <instancedMesh ref={crownRef} args={[undefined, undefined, items.length]} castShadow>
        <coneGeometry args={[1, 1, 6]} />
        <meshLambertMaterial color="#2f5a3c" flatShading wireframe={wireframe} />
      </instancedMesh>
    </group>
  );
}

function Rocks({ items }: { items: PropInstance[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const wireframe = useGame((s) => s.wireframe);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < items.length; i++) {
      const p = items[i]!;
      dummy.position.set(p.x, p.y + 0.35 * p.scale, p.z);
      dummy.rotation.set(p.rot * 0.4, p.rot, p.rot * 0.2);
      dummy.scale.set(p.scale, p.scale * 0.72, p.scale * 0.9);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow receiveShadow>
      <dodecahedronGeometry args={[0.7, 0]} />
      <meshLambertMaterial color="#6d6860" flatShading wireframe={wireframe} />
    </instancedMesh>
  );
}

function Craft() {
  const group = useRef<THREE.Group>(null);
  const wireframe = useGame((s) => s.wireframe);
  const body = "#ddd6c5";
  const edge = "#b7ae9c";

  useFrame(() => {
    const { flyer } = getSession();
    const g = group.current;
    if (!g) return;
    const f = forwardFrom(flyer.yaw, flyer.pitch);
    g.position.set(flyer.x, flyer.y, flyer.z);
    g.up.set(0, 1, 0);
    g.lookAt(flyer.x + f.x, flyer.y + f.y, flyer.z + f.z);
    g.rotateZ(flyer.roll);
  });

  return (
    <group ref={group} scale={1.35}>
      <mesh castShadow position={[0, 0, 0.05]}>
        <boxGeometry args={[0.48, 0.32, 2.2]} />
        <meshLambertMaterial color={body} flatShading wireframe={wireframe} />
      </mesh>
      <mesh castShadow position={[0, 0, 1.32]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.26, 0.62, 5]} />
        <meshLambertMaterial color={body} flatShading wireframe={wireframe} />
      </mesh>
      <mesh castShadow position={[0, -0.04, 0.05]}>
        <boxGeometry args={[4.1, 0.08, 1.05]} />
        <meshLambertMaterial color={edge} flatShading wireframe={wireframe} />
      </mesh>
      <mesh castShadow position={[0, 0.42, -0.95]}>
        <boxGeometry args={[0.08, 0.68, 0.48]} />
        <meshLambertMaterial color={edge} flatShading wireframe={wireframe} />
      </mesh>
      <mesh castShadow position={[0, 0.26, 0.35]}>
        <boxGeometry args={[0.3, 0.16, 0.5]} />
        <meshLambertMaterial color="#3f5f68" flatShading wireframe={wireframe} />
      </mesh>
    </group>
  );
}

function Systems() {
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const s = getSession();
    const st = useGame.getState();
    const { flyer, world, input } = s;

    if (st.phase === "intro") {
      if (!st.reducedMotion) s.introT += dt;
      const t = s.introT;
      const r = 172;
      cam.position.set(Math.sin(t * 0.07) * r, 62 + Math.sin(t * 0.09) * 8, Math.cos(t * 0.07) * r);
      cam.lookAt(8, 14, 0);
      cam.fov = 58;
      cam.updateProjectionMatrix();
      return;
    }

    if (st.phase === "playing") {
      s.acc += dt;
      const actions = sampleActions(input);
      applyLook(flyer, actions.lookYaw, actions.lookPitch);
      let steps = 0;
      while (s.acc >= FIXED_DT && steps < 5) {
        stepFlyer(flyer, { thrust: actions.thrust, steer: actions.steer, boost: actions.boost }, FIXED_DT, world.heightAt);
        s.acc -= FIXED_DT;
        steps++;
      }
      if (flyer.scraped) s.shake = Math.min(1.4, s.shake + 0.35);
    }

    const f = forwardFrom(flyer.yaw, flyer.pitch);
    const follow = 15.5;
    const height = 4.15;
    let camX = flyer.x - f.x * follow;
    let camY = flyer.y - f.y * follow + height;
    let camZ = flyer.z - f.z * follow;
    const floor = world.heightAt(camX, camZ) + 2.4;
    if (camY < floor) camY = floor;

    if (s.shake > 0.01) {
      camX += (Math.random() - 0.5) * s.shake;
      camY += (Math.random() - 0.5) * s.shake * 0.45;
      camZ += (Math.random() - 0.5) * s.shake;
      s.shake *= Math.exp(-dt * 7);
    } else {
      s.shake = 0;
    }

    if (s.snapCamera) {
      cam.position.set(camX, camY, camZ);
      s.snapCamera = false;
    } else {
      const k = 1 - Math.exp(-5.8 * dt);
      cam.position.x += (camX - cam.position.x) * k;
      cam.position.y += (camY - cam.position.y) * k;
      cam.position.z += (camZ - cam.position.z) * k;
    }
    lookTarget.set(flyer.x + f.x * 8, flyer.y + f.y * 8 + 0.35, flyer.z + f.z * 8);
    cam.lookAt(lookTarget);
    const wantFov = 59 + Math.min(flyer.speed, 80) * 0.09;
    cam.fov += (wantFov - cam.fov) * (1 - Math.exp(-3 * dt));
    cam.updateProjectionMatrix();

    s.hudClock += dt;
    if (s.hudClock > 0.08) {
      s.hudClock = 0;
      st.setHud({
        altitude: flyer.altitude,
        agl: flyer.agl,
        speed: flyer.speed,
        heading: flyer.heading,
        throttle: flyer.throttle,
        grounded: flyer.grounded,
        warning: flyer.agl < 6 || flyer.grounded,
      });
    }
  });

  return null;
}


export function RidgeScene() {
  const { world } = getSession();
  const lighting = useGame((s) => s.lighting);
  const fogColor = lighting === "night" ? "#0a1018" : "#9dbcc8";

  return (
    <>
      <color attach="background" args={[fogColor]} />
      <fog attach="fog" args={[fogColor, lighting === "night" ? 70 : 110, lighting === "night" ? 340 : 430]} />
      <Lighting />
      <Sky />
      <Terrain />
      <Water />
      <Pines items={world.trees} />
      <Rocks items={world.rocks} />
      <Craft />
      <Systems />
    </>
  );
}
