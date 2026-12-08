import { useEffect, useState } from 'react';
import type { ItemCarrito } from '../types';

interface CartSnapshot {
  scope?: string;
  items?: ItemCarrito[];
}

const CART_KEY = 'orvex_cart';

function leerCarritoInicial(): { scope: string; items: ItemCarrito[] } {
  try {
    const guardado = localStorage.getItem(CART_KEY);
    if (!guardado) return { scope: 'orvex', items: [] };
    const datos = JSON.parse(guardado) as CartSnapshot;
    return {
      scope: datos.scope ?? 'orvex',
      items: Array.isArray(datos.items) ? datos.items : [],
    };
  } catch {
    return { scope: 'orvex', items: [] };
  }
}

/** Persistencia local del carrito (B2B/B2C) aislada del resto del estado de App. */
export function useCartStorage() {
  const [initial] = useState(leerCarritoInicial);
  const [carritoScope, setCarritoScope] = useState<string>(initial.scope);
  const [carrito, setCarrito] = useState<ItemCarrito[]>(initial.items);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify({ scope: carritoScope, items: carrito }));
    } catch {
      // Almacenamiento no disponible: el carrito sigue funcionando en memoria.
    }
  }, [carrito, carritoScope]);

  return { carrito, setCarrito, carritoScope, setCarritoScope };
}
