import { Component, type ErrorInfo, type ReactNode } from 'react';

interface CapErrorBoundaryProps {
    children: ReactNode;
    fallback: ReactNode;
    /** Cambia este valor para reintentar el montaje 3D (por ejemplo, al cambiar de estilo). */
    retryKey: string;
}

interface CapErrorBoundaryState {
    fallo: boolean;
}

/**
 * Aísla el Canvas 3D: si WebGL no está disponible o se pierde el contexto,
 * muestra el visor SVG en 2D en lugar de dejar el área en blanco.
 */
export class CapErrorBoundary extends Component<CapErrorBoundaryProps, CapErrorBoundaryState> {
    state: CapErrorBoundaryState = { fallo: false };

    static getDerivedStateFromError(): CapErrorBoundaryState {
        return { fallo: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        console.warn('Visor 3D no disponible, usando vista 2D:', error.message, info.componentStack);
    }

    componentDidUpdate(prevProps: CapErrorBoundaryProps): void {
        if (prevProps.retryKey !== this.props.retryKey && this.state.fallo) {
            this.setState({ fallo: false });
        }
    }

    render(): ReactNode {
        return this.state.fallo ? this.props.fallback : this.props.children;
    }
}
