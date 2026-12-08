import * as THREE from 'three';
import type { CapStyle } from './capTypes';

export interface ViseraPerfil {
    /** Apertura angular total de la visera (radianes, mitad por lado). */
    angulo: number;
    /** Cuánto sobresale la visera desde la copa. */
    largo: number;
    /** Caída vertical en la punta: 0 = totalmente plana. */
    curva: number;
    /** Caída extra en los laterales. */
    caidaLados: number;
    /** Grosor del borde. */
    grosor: number;
    /** Radio interior (se esconde bajo la copa). */
    radio: number;
    /** Altura de anclaje. */
    baseY: number;
}

export interface PerfilGorra {
    estilo: CapStyle;
    altura: number;
    radioX: number;
    radioZ: number;
    paneles: number;
    thetaFin: number;
    grosorCostura: number;
    visera: ViseraPerfil;
}

export interface OjalPosicion {
    posicion: THREE.Vector3;
    normal: THREE.Vector3;
}

const THETA = Math.PI * 0.56;

export const PERFILES: Record<CapStyle, PerfilGorra> = {
    clasica: {
        estilo: 'clasica',
        altura: 1,
        radioX: 1,
        radioZ: 0.96,
        paneles: 6,
        thetaFin: THETA,
        grosorCostura: 0.007,
        visera: { angulo: 0.95, largo: 0.72, curva: 0.3, caidaLados: 0.05, grosor: 0.045, radio: 0.955, baseY: 0.05 },
    },
    trucker: {
        estilo: 'trucker',
        altura: 1.02,
        radioX: 1,
        radioZ: 0.96,
        paneles: 6,
        thetaFin: THETA,
        grosorCostura: 0.0075,
        visera: { angulo: 0.92, largo: 0.7, curva: 0.26, caidaLados: 0.04, grosor: 0.05, radio: 0.955, baseY: 0.05 },
    },
    hiphop: {
        estilo: 'hiphop',
        altura: 1.18,
        radioX: 1,
        radioZ: 0.96,
        paneles: 6,
        thetaFin: THETA,
        grosorCostura: 0.008,
        visera: { angulo: 1.12, largo: 0.95, curva: 0, caidaLados: 0, grosor: 0.075, radio: 0.955, baseY: 0.06 },
    },
    urbana: {
        estilo: 'urbana',
        altura: 0.86,
        radioX: 1,
        radioZ: 0.96,
        paneles: 5,
        thetaFin: THETA,
        grosorCostura: 0.011,
        visera: { angulo: 0.9, largo: 0.64, curva: 0.16, caidaLados: 0.03, grosor: 0.04, radio: 0.955, baseY: 0.05 },
    },
};

/** Desplazamiento vertical para que la base de la copa quede en y = 0. */
export function desplazamientoCopa(perfil: PerfilGorra): number {
    return -Math.cos(perfil.thetaFin) * perfil.altura;
}

export function alturaTotalCopa(perfil: PerfilGorra): number {
    return perfil.altura + desplazamientoCopa(perfil);
}

export function crearCopa(perfil: PerfilGorra): THREE.SphereGeometry {
    const geometria = new THREE.SphereGeometry(1, 144, 96, 0, Math.PI * 2, 0, perfil.thetaFin);
    geometria.scale(perfil.radioX, perfil.altura, perfil.radioZ);
    geometria.translate(0, desplazamientoCopa(perfil), 0);
    geometria.computeVertexNormals();
    return geometria;
}

/** Copa frontal del trucker: media cúpula de espuma/algodón (el resto es malla). */
export function crearCopaFrontal(perfil: PerfilGorra): THREE.SphereGeometry {
    const geometria = new THREE.SphereGeometry(1, 96, 72, Math.PI / 2, Math.PI, 0, perfil.thetaFin);
    geometria.scale(perfil.radioX, perfil.altura, perfil.radioZ);
    geometria.translate(0, desplazamientoCopa(perfil), 0);
    geometria.computeVertexNormals();
    return geometria;
}

/** Malla trasera del trucker: media cúpula ligeramente mayor que la copa. */
export function crearMallaTrasera(perfil: PerfilGorra): THREE.SphereGeometry {
    const geometria = new THREE.SphereGeometry(
        1,
        96,
        64,
        -Math.PI / 2,
        Math.PI,
        0,
        perfil.thetaFin * 0.97
    );
    geometria.scale(perfil.radioX * 1.006, perfil.altura * 1.006, perfil.radioZ * 1.006);
    geometria.translate(0, desplazamientoCopa(perfil) * 1.006, 0);
    geometria.computeVertexNormals();
    return geometria;
}

export function crearGeometriaVisera(visera: ViseraPerfil): THREE.BufferGeometry {
    const segU = 60;
    const segV = 18;
    const posiciones: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const punto = (u: number, v: number, desplazamiento: number): [number, number, number] => {
        const angulo = (u * 2 - 1) * visera.angulo;
        const radio = visera.radio + v * visera.largo;
        const x = radio * Math.cos(angulo);
        const z = radio * Math.sin(angulo) * 0.98;
        const y = visera.baseY - visera.curva * Math.pow(v, 1.5) - visera.caidaLados * angulo * angulo + desplazamiento;
        return [x, y, z];
    };

    for (let i = 0; i <= segU; i++) {
        for (let j = 0; j <= segV; j++) {
            posiciones.push(...punto(i / segU, j / segV, 0));
            uvs.push(i / segU, j / segV);
        }
    }

    const baseInferior = (segU + 1) * (segV + 1);
    for (let i = 0; i <= segU; i++) {
        for (let j = 0; j <= segV; j++) {
            posiciones.push(...punto(i / segU, j / segV, -visera.grosor));
            uvs.push(i / segU, j / segV);
        }
    }

    const ancho = segV + 1;
    for (let i = 0; i < segU; i++) {
        for (let j = 0; j < segV; j++) {
            const a = i * ancho + j;
            const b = a + 1;
            const c = a + ancho;
            const d = c + 1;

            indices.push(a, c, b, b, c, d);
            indices.push(baseInferior + a, baseInferior + b, baseInferior + c);
            indices.push(baseInferior + b, baseInferior + d, baseInferior + c);
        }
    }

    const perimetro: number[] = [];
    for (let j = 0; j <= segV; j++) perimetro.push(j);
    for (let i = 1; i <= segU; i++) perimetro.push(i * ancho + segV);
    for (let j = segV - 1; j >= 0; j--) perimetro.push(segU * ancho + j);
    for (let i = segU - 1; i >= 1; i--) perimetro.push(i * ancho);

    for (let k = 0; k < perimetro.length; k++) {
        const a = perimetro[k];
        const b = perimetro[(k + 1) % perimetro.length];
        indices.push(a, b, baseInferior + b);
        indices.push(a, baseInferior + b, baseInferior + a);
    }

    const geometria = new THREE.BufferGeometry();
    geometria.setAttribute('position', new THREE.Float32BufferAttribute(posiciones, 3));
    geometria.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometria.setIndex(indices);
    geometria.computeVertexNormals();
    return geometria;
}

/** Cordones en relieve que separan los paneles de la copa. */
export function crearCosturas(perfil: PerfilGorra): THREE.TubeGeometry[] {
    const offsetY = desplazamientoCopa(perfil);
    const tubos: THREE.TubeGeometry[] = [];

    for (let panel = 0; panel < perfil.paneles; panel++) {
        const angulo = (panel / perfil.paneles) * Math.PI * 2;
        const puntos: THREE.Vector3[] = [];
        const pasos = 28;

        for (let i = 0; i <= pasos; i++) {
            const t = i / pasos;
            const theta = t * perfil.thetaFin * 0.992;
            puntos.push(
                new THREE.Vector3(
                    Math.sin(theta) * Math.cos(angulo) * perfil.radioX * 1.008,
                    Math.cos(theta) * perfil.altura + offsetY,
                    Math.sin(theta) * Math.sin(angulo) * perfil.radioZ * 1.008
                )
            );
        }

        tubos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos), 44, perfil.grosorCostura, 6, false));
    }

    return tubos;
}

/** Seis ojales repartidos entre las costuras. */
export function posicionesOjales(perfil: PerfilGorra): OjalPosicion[] {
    const offsetY = desplazamientoCopa(perfil);
    const theta = perfil.thetaFin * 0.55;
    const posiciones: OjalPosicion[] = [];

    for (let k = 0; k < 6; k++) {
        const angulo = ((k + 0.5) / perfil.paneles) * Math.PI * 2;
        const x = Math.sin(theta) * Math.cos(angulo) * perfil.radioX * 1.006;
        const z = Math.sin(theta) * Math.sin(angulo) * perfil.radioZ * 1.006;
        const yLocal = Math.cos(theta) * perfil.altura;
        const normal = new THREE.Vector3(
            x / (perfil.radioX * perfil.radioX),
            yLocal / (perfil.altura * perfil.altura),
            z / (perfil.radioZ * perfil.radioZ)
        ).normalize();

        posiciones.push({ posicion: new THREE.Vector3(x, yLocal + offsetY, z), normal });
    }

    return posiciones;
}

/** Punto superior de la copa, donde va el botón forrado. */
export function posicionBoton(perfil: PerfilGorra): THREE.Vector3 {
    return new THREE.Vector3(0, alturaTotalCopa(perfil) + 0.012, 0);
}
