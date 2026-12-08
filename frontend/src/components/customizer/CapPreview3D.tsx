import { ContactShadows, Environment, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import {
    metalSeleccionado,
    type CapFinish,
    type CapLogo,
    type CapMetal,
    type CapObjetivo,
    type CapStyle,
    type ZoneColors,
} from './capTypes';
import {
    PERFILES,
    crearCopa,
    crearCopaFrontal,
    crearCosturas,
    crearGeometriaVisera,
    crearMallaTrasera,
    posicionBoton,
    posicionesOjales,
    type OjalPosicion,
} from './capGeometry';
import { useCapTextures } from './useCapTextureGenerator';

const HDR_ESTUDIO = '/models/studio_small_03_1k.hdr';

export interface CapPreview3DProps {
    estilo: CapStyle;
    colores: ZoneColors;
    acabado: CapFinish;
    metal: CapMetal;
    sticker: boolean;
    objetivo: CapObjetivo;
    secuencia: number;
    autoRotar: boolean;
    logo?: CapLogo | null;
    imagenLogo?: HTMLImageElement | null;
}

interface VistaCamara {
    posicion: readonly [number, number, number];
    objetivo: readonly [number, number, number];
}

const VISTAS: Record<CapObjetivo, VistaCamara> = {
    frente: { posicion: [3.05, 0.72, 1.05], objetivo: [0.24, 0.32, 0] },
    perfil: { posicion: [0.3, 0.7, 3.15], objetivo: [0.14, 0.32, 0] },
    atras: { posicion: [-3.0, 0.72, 0.55], objetivo: [-0.1, 0.32, 0] },
    // Tres cuartos trasera: deja ver el panel frontal estructurado y la malla a la vez.
    trucker: { posicion: [-2.55, 0.92, 2.3], objetivo: [-0.22, 0.32, 0] },
    superior: { posicion: [0.45, 3.1, 1.0], objetivo: [0.1, 0.26, 0] },
    corona: { posicion: [1.9, 1.6, 2.05], objetivo: [0, 0.46, 0] },
    visera: { posicion: [2.3, 0.62, 1.9], objetivo: [1.0, 0.08, 0] },
    malla: { posicion: [-2.25, 0.92, 1.85], objetivo: [-0.15, 0.34, 0] },
    ojales: { posicion: [1.6, 1.85, 1.85], objetivo: [0.08, 0.62, 0] },
};

interface ControladorOrbita {
    target: THREE.Vector3;
    update: () => void;
}

function EnfoqueCamara({ vista, animando }: { vista: VistaCamara; animando: MutableRefObject<boolean> }) {
    const camara = useThree(estado => estado.camera);
    const controles = useThree(estado => estado.controls);
    const destino = useMemo(() => new THREE.Vector3(...vista.posicion), [vista]);
    const objetivo = useMemo(() => new THREE.Vector3(...vista.objetivo), [vista]);

    useFrame((_, delta) => {
        if (!animando.current) return;
        const control = controles as unknown as ControladorOrbita | null;
        if (!control) return;

        const factor = 1 - Math.exp(-delta * 7.5);
        camara.position.lerp(destino, factor);
        control.target.lerp(objetivo, factor);
        control.update();

        if (camara.position.distanceToSquared(destino) < 0.0005 && control.target.distanceToSquared(objetivo) < 0.0005) {
            camara.position.copy(destino);
            control.target.copy(objetivo);
            control.update();
            animando.current = false;
        }
    });

    return null;
}

/** Libera el contexto WebGL al desmontar para evitar fugas en mǭviles/PWA. */
function LiberarWebGL() {
    const gl = useThree(estado => estado.gl);
    useEffect(() => {
        return () => {
            gl.renderLists.dispose();
            gl.dispose();
            gl.forceContextLoss();
        };
    }, [gl]);
    return null;
}

interface OjalProps {
    ojal: OjalPosicion;
    color: string;
    roughness: number;
    metalness: number;
}

function Ojal({ ojal, color, roughness, metalness }: OjalProps) {
    const quaternion = useMemo(
        () => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), ojal.normal),
        [ojal]
    );

    return (
        <mesh position={ojal.posicion} quaternion={quaternion} castShadow>
            <torusGeometry args={[0.034, 0.011, 10, 24]} />
            <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
        </mesh>
    );
}

interface ModeloGorraProps {
    estilo: CapStyle;
    colores: ZoneColors;
    acabado: CapFinish;
    metal: CapMetal;
    sticker: boolean;
    logo?: CapLogo | null;
    imagenLogo?: HTMLImageElement | null;
}

function ModeloGorra({ estilo, colores, acabado, metal, sticker, logo, imagenLogo }: ModeloGorraProps) {
    const texturas = useCapTextures(colores, logo, imagenLogo);
    const esMovil = useMemo(
        () => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches,
        [],
    );
    const perfil = PERFILES[estilo];
    const metalSel = metalSeleccionado(metal);

    const copa = useMemo(
        () => (estilo === 'trucker' ? crearCopaFrontal(perfil) : crearCopa(perfil)),
        [perfil, estilo]
    );
    const visera = useMemo(() => crearGeometriaVisera(perfil.visera), [perfil]);
    const costuras = useMemo(() => crearCosturas(perfil), [perfil]);
    const ojales = useMemo(() => posicionesOjales(perfil), [perfil]);
    const malla = useMemo(() => crearMallaTrasera(perfil), [perfil]);
    const boton = useMemo(() => posicionBoton(perfil), [perfil]);

    useEffect(
        () => () => {
            copa.dispose();
            visera.dispose();
            malla.dispose();
            costuras.forEach(tubo => tubo.dispose());
        },
        [copa, visera, malla, costuras]
    );

    const roughnessTela = acabado === 'algodon' ? 0.9 : acabado === 'tecnica' ? 0.65 : 0.5;
    const metalnessTela = acabado === 'algodon' ? 0 : acabado === 'tecnica' ? 0.05 : 0.2;
    const usaMetal = acabado === 'metalico';

    const colorBase = colores.corona.modo === 'solido' ? colores.corona.color : colores.corona.degradado.fin;
    const colorCostura = useMemo(() => new THREE.Color(colorBase).multiplyScalar(0.68), [colorBase]);

    const colorOjales = colores.ojales.modo === 'solido' ? colores.ojales.color : metalSel.valor;
    const usaDegradadoOjales = colores.ojales.modo === 'degradado';
    const roughnessMetal = metalSel.roughness;

    const caidaVisera = perfil.visera.baseY - perfil.visera.curva - perfil.visera.caidaLados * perfil.visera.angulo ** 2;
    const sombraY = Math.min(0, caidaVisera) - 0.05;

    const colorSticker = metalSel.valor;
    // Contraste oscuro + reflejo claro para que el pin se lea sobre cualquier color de visera.
    const colorStickerBase = useMemo(
        () => new THREE.Color('#1c1917').lerp(new THREE.Color(colorSticker), 0.12),
        [colorSticker]
    );
    const colorStickerBrillo = useMemo(
        () => new THREE.Color(colorSticker).lerp(new THREE.Color('#ffffff'), 0.55),
        [colorSticker]
    );

    return (
        <group position={[0, 0, 0]}>
            <mesh geometry={copa} castShadow receiveShadow>
                <meshStandardMaterial
                    map={texturas.corona}
                    roughness={roughnessTela}
                    metalness={metalnessTela}
                    side={THREE.DoubleSide}
                />
            </mesh>

            {estilo === 'trucker' ? (
                <mesh geometry={malla} castShadow receiveShadow>
                    <meshStandardMaterial
                        map={texturas.malla}
                        alphaMap={texturas.mallaAlpha}
                        transparent
                        alphaTest={0.32}
                        roughness={roughnessTela}
                        metalness={0}
                        side={THREE.DoubleSide}
                    />
                </mesh>
            ) : null}

            <mesh geometry={visera} castShadow receiveShadow>
                <meshStandardMaterial
                    map={texturas.visera}
                    roughness={roughnessTela}
                    metalness={metalnessTela}
                    side={THREE.DoubleSide}
                />
            </mesh>

            {costuras.map((tubo, indice) => (
                <mesh key={`costura-${indice}`} geometry={tubo} castShadow>
                    <meshStandardMaterial color={colorCostura} roughness={0.95} metalness={0} />
                </mesh>
            ))}

            <mesh position={[0, 0.002, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.982, 0.011, 8, 140]} />
                <meshStandardMaterial color={colorCostura} roughness={0.95} metalness={0} />
            </mesh>

            {ojales.map((ojal, indice) => (
                <Ojal
                    key={`ojal-${indice}`}
                    ojal={ojal}
                    color={colorOjales}
                    roughness={usaDegradadoOjales ? 0.35 : roughnessMetal}
                    metalness={0.92}
                />
            ))}

            <mesh position={boton} scale={[1, 0.62, 1]} castShadow>
                <sphereGeometry args={[0.078, 28, 20]} />
                {usaMetal ? (
                    <meshStandardMaterial color={colorOjales} metalness={0.92} roughness={roughnessMetal} />
                ) : (
                    <meshStandardMaterial map={texturas.corona} roughness={roughnessTela} metalness={0} />
                )}
            </mesh>

            {estilo === 'trucker' ? (
                <group position={[-0.985, 0.09, 0]}>
                    <mesh castShadow>
                        <boxGeometry args={[0.05, 0.055, 0.5]} />
                        <meshStandardMaterial map={texturas.corona} roughness={0.9} metalness={0} />
                    </mesh>
                    <mesh position={[-0.035, 0, 0]} castShadow>
                        <boxGeometry args={[0.02, 0.085, 0.13]} />
                        <meshStandardMaterial color={colorOjales} metalness={0.92} roughness={roughnessMetal} />
                    </mesh>
                </group>
            ) : null}

            {estilo === 'hiphop' && sticker ? (
                <group position={[1.3, perfil.visera.baseY + 0.014, 0]}>
                    {/* 1. Base oscura: separa el pin de la visera roja u otros colores. */}
                    <mesh castShadow>
                        <cylinderGeometry args={[0.142, 0.142, 0.006, 64]} />
                        <meshStandardMaterial
                            color={colorStickerBase}
                            metalness={0.25}
                            roughness={0.72}
                            polygonOffset
                            polygonOffsetFactor={-3}
                        />
                    </mesh>

                    {/* 2. Disco metálico con el acabado elegido. */}
                    <mesh position={[0, 0.006, 0]} castShadow>
                        <cylinderGeometry args={[0.122, 0.126, 0.012, 64]} />
                        <meshStandardMaterial
                            color={colorSticker}
                            metalness={0.96}
                            roughness={0.24}
                            polygonOffset
                            polygonOffsetFactor={-2}
                        />
                    </mesh>

                    {/* 3. Anillo exterior biselado (reflejo especular). */}
                    <mesh position={[0, 0.0135, 0]} rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[0.115, 0.009, 10, 64]} />
                        <meshStandardMaterial
                            color={colorStickerBrillo}
                            metalness={1}
                            roughness={0.16}
                        />
                    </mesh>

                    {/* 4. Relieve central estilo logotipo grabado. */}
                    <mesh position={[0, 0.0135, 0]} castShadow>
                        <cylinderGeometry args={[0.052, 0.052, 0.004, 48]} />
                        <meshStandardMaterial
                            color={colorStickerBrillo}
                            metalness={1}
                            roughness={0.22}
                            polygonOffset
                            polygonOffsetFactor={-1}
                        />
                    </mesh>
                    <mesh position={[0, 0.0165, 0]} rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[0.052, 0.004, 8, 48]} />
                        <meshStandardMaterial color={colorStickerBase} metalness={0.4} roughness={0.6} />
                    </mesh>
                </group>
            ) : null}

            {/* Piso de vitrina que recibe la sombra proyectada por la luz principal. */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, sombraY - 0.004, 0]} receiveShadow>
                <planeGeometry args={[8, 8]} />
                <shadowMaterial transparent opacity={0.18} color="#4a3a1a" />
            </mesh>
            <ContactShadows
                position={[0, sombraY, 0]}
                blur={2.4}
                far={2}
                opacity={0.5}
                scale={3.6}
                resolution={esMovil ? 256 : 512}
                color="#4a3a1a"
            />
        </group>
    );
}

type EscenaProps = CapPreview3DProps & { animando: MutableRefObject<boolean> };

function Escena({ estilo, colores, acabado, metal, sticker, objetivo, secuencia, autoRotar, logo, imagenLogo, animando }: EscenaProps) {
    const vista = VISTAS[objetivo];

    useEffect(() => {
        animando.current = true;
    }, [secuencia, animando]);

    return (
        <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [3.05, 0.72, 1.05], fov: 38, near: 0.1, far: 40 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
            <ambientLight intensity={0.55} />
            <hemisphereLight args={['#fff8ea', '#cbb68f', 0.5]} />
            <directionalLight
                castShadow
                position={[5, 10, 5]}
                intensity={1.55}
                shadow-mapSize={[2048, 2048]}
                shadow-bias={-0.0004}
            />
            <directionalLight position={[-4, 3, -2]} intensity={0.55} />
            <directionalLight position={[0, 4, -6]} intensity={0.35} />

            <Suspense fallback={null}>
                <Environment files={HDR_ESTUDIO} environmentIntensity={1.05} />
            </Suspense>

            <ModeloGorra estilo={estilo} colores={colores} acabado={acabado} metal={metal} sticker={sticker} logo={logo} imagenLogo={imagenLogo} />

            <EnfoqueCamara vista={vista} animando={animando} />

            <OrbitControls
                makeDefault
                enablePan={false}
                enableDamping
                dampingFactor={0.08}
                rotateSpeed={0.75}
                minDistance={1.9}
                maxDistance={5.4}
                minPolarAngle={0.18}
                maxPolarAngle={Math.PI / 2 - 0.04}
                autoRotate={autoRotar}
                autoRotateSpeed={1.6}
                target={[0, 0.36, 0]}
                onStart={() => {
                    animando.current = false;
                }}
            />
            <LiberarWebGL />
        </Canvas>
    );
}

/** Visor 3D del configurador: geometría procedural por estilo y cámara dirigida. */
export function CapPreview3D(props: CapPreview3DProps) {
    const animando = useRef(false);

    return (
        <div className="cap3d-stage" role="group" aria-label="Vista previa 3D de la gorra configurable">
            <Escena {...props} animando={animando} />
        </div>
    );
}
