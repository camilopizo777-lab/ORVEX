import { ProductDetailModal } from '../product/ProductDetailModal';
import { CartDrawer } from '../cart/CartDrawer';
import { WompiCheckout, type WompiCheckoutData, type WompiResultado } from '../WompiCheckout';
import type {
    Carrier99, CountryCode, DatosEntrega, ItemCarrito, MetodoPagoConfigurado, MunicipioDane, Producto, TiendaB2B, Usuario,
} from '../../types';

interface WorkspacePanelsProps {
    // ProductDetailModal
    productoSeleccionado: Producto | null;
    reduceMotion: boolean;
    paisSeleccionado: CountryCode;
    tiendaB2B: TiendaB2B | null;
    onCloseProducto: () => void;
    onAddToCart: (producto: Producto) => void;
    soloConsulta?: boolean;
    ocultarTiendasAliadas?: boolean;
    // CartDrawer
    carritoAbierto: boolean;
    carrito: ItemCarrito[];
    ciudadEntrega: string;
    onCiudadEntregaChange: (valor: string) => void;
    datosEntrega: DatosEntrega;
    onDatosEntregaChange: (datos: DatosEntrega) => void;
    onGuardarDireccion: () => void;
    municipios: MunicipioDane[];
    carriers: Carrier99[];
    cotizandoEnvio: boolean;
    errorEnvio: string;
    carrierSeleccionado: string | null;
    onCarrierSelect: (carrierCode: string, quoteId: string) => void;
    shippingCostCents: number;
    usuarioAutenticado: Usuario | null;
    comisionistasOrvex: { id: number; name: string; ref_code: string }[];
    refCodeSeleccionado: string | null;
    onRefCodeSelect: (refCode: string | null) => void;
    codigoComisionista: string;
    onCodigoComisionistaChange: (value: string) => void;
    wompiColombiaActivo: boolean;
    carritoDeOtraTienda: boolean;
    onVaciarCarritoParaTienda: () => void;
    metodosPagoDisponibles: MetodoPagoConfigurado[];
    metodoPagoSeleccionadoId: number | null;
    mensajePedido: string;
    requiereLoginPedido: boolean;
    pedidoEnviando: boolean;
    cotizacionEnviando: boolean;
    onCloseCarrito: () => void;
    onRemoveItem: (id: number) => void;
    onQuantityChange: (id: number, delta: number) => void;
    onRequireLogin: () => void;
    onMetodoPagoSelect: (id: number | null) => void;
    onGoToStoreCheckout: () => void;
    onSendB2BOrder: (aCredito: boolean) => void;
    onRequestQuote: () => void;
    onSaveList: () => void;
    // WompiCheckout
    wompiCheckout: WompiCheckoutData | null;
    wompiOrderId?: number | null;
    onCloseWompi: () => void;
    onWompiSuccess?: (resultado: WompiResultado) => void;
}

/** Modales globales (ficha, carrito y pasarela), extraídos de App.tsx sin lógica propia. */
export function WorkspacePanels({
    productoSeleccionado,
    reduceMotion,
    paisSeleccionado,
    tiendaB2B,
    onCloseProducto,
    onAddToCart,
    soloConsulta = false,
    ocultarTiendasAliadas = false,
    carritoAbierto,
    carrito,
    ciudadEntrega,
    onCiudadEntregaChange,
    datosEntrega,
    onDatosEntregaChange,
    onGuardarDireccion,
    municipios,
    carriers,
    cotizandoEnvio,
    errorEnvio,
    carrierSeleccionado,
    onCarrierSelect,
    shippingCostCents,
    usuarioAutenticado,
    comisionistasOrvex,
    refCodeSeleccionado,
    onRefCodeSelect,
    codigoComisionista,
    onCodigoComisionistaChange,
    wompiColombiaActivo,
    carritoDeOtraTienda,
    onVaciarCarritoParaTienda,
    metodosPagoDisponibles,
    metodoPagoSeleccionadoId,
    mensajePedido,
    requiereLoginPedido,
    pedidoEnviando,
    cotizacionEnviando,
    onCloseCarrito,
    onRemoveItem,
    onQuantityChange,
    onRequireLogin,
    onMetodoPagoSelect,
    onGoToStoreCheckout,
    onSendB2BOrder,
    onRequestQuote,
    onSaveList,
    wompiCheckout,
    wompiOrderId,
    onCloseWompi,
    onWompiSuccess,
}: WorkspacePanelsProps) {
    return (
        <>
            <ProductDetailModal
                producto={productoSeleccionado}
                reduceMotion={reduceMotion}
                paisSeleccionado={paisSeleccionado}
                tiendaB2B={tiendaB2B}
                onClose={onCloseProducto}
                onAddToCart={onAddToCart}
                soloConsulta={soloConsulta}
                ocultarTiendasAliadas={ocultarTiendasAliadas}
            />
            <CartDrawer
                open={!soloConsulta && carritoAbierto}
                reduceMotion={reduceMotion}
                tiendaB2B={tiendaB2B}
                carrito={carrito}
                paisSeleccionado={paisSeleccionado}
                ciudadEntrega={ciudadEntrega}
                onCiudadEntregaChange={onCiudadEntregaChange}
                datosEntrega={datosEntrega}
                onDatosEntregaChange={onDatosEntregaChange}
                onGuardarDireccion={onGuardarDireccion}
                municipios={municipios}
                carriers={carriers}
                cotizandoEnvio={cotizandoEnvio}
                errorEnvio={errorEnvio}
                carrierSeleccionado={carrierSeleccionado}
                onCarrierSelect={onCarrierSelect}
                shippingCostCents={shippingCostCents}
                usuarioAutenticado={usuarioAutenticado}
                comisionistasOrvex={comisionistasOrvex}
                refCodeSeleccionado={refCodeSeleccionado}
                onRefCodeSelect={onRefCodeSelect}
                codigoComisionista={codigoComisionista}
                onCodigoComisionistaChange={onCodigoComisionistaChange}
                wompiColombiaActivo={wompiColombiaActivo}
                carritoDeOtraTienda={carritoDeOtraTienda}
                onVaciarCarritoParaTienda={onVaciarCarritoParaTienda}
                metodosPagoDisponibles={metodosPagoDisponibles}
                metodoPagoSeleccionadoId={metodoPagoSeleccionadoId}
                mensajePedido={mensajePedido}
                requiereLoginPedido={requiereLoginPedido}
                pedidoEnviando={pedidoEnviando}
                cotizacionEnviando={cotizacionEnviando}
                onClose={onCloseCarrito}
                onRemoveItem={onRemoveItem}
                onQuantityChange={onQuantityChange}
                onRequireLogin={onRequireLogin}
                onMetodoPagoSelect={onMetodoPagoSelect}
                onGoToStoreCheckout={onGoToStoreCheckout}
                onSendB2BOrder={onSendB2BOrder}
                onRequestQuote={onRequestQuote}
                onSaveList={onSaveList}
            />
            {wompiCheckout && (
                <WompiCheckout
                    checkout={wompiCheckout}
                    orderId={wompiOrderId}
                    onCancel={onCloseWompi}
                    onSuccess={resultado => onWompiSuccess?.(resultado)}
                />
            )}
        </>
    );
}
