import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from 'react';
import type { FilterCategory, FilterPriceMode, FilterSort } from '../components/AdvancedFilterBar';

export type { FilterCategory, FilterPriceMode, FilterSort } from '../components/AdvancedFilterBar';

export type StoreCurrency = 'COP' | 'USD';

export interface StoreFilters {
    search: string;
    category: FilterCategory;
    brand: string;
    color: string;
    priceMode: FilterPriceMode;
    sort: FilterSort;
}

export interface StoreState {
    filters: StoreFilters;
    favorites: number[];
    currency: StoreCurrency;
    view: 'tienda' | 'login' | 'checkout' | 'confirmation';
}

type StoreAction =
    | { type: 'set-filters'; filters: StoreFilters }
    | { type: 'patch-filters'; patch: Partial<StoreFilters> }
    | { type: 'reset-filters' }
    | { type: 'toggle-favorite'; productId: number }
    | { type: 'set-currency'; currency: StoreCurrency }
    | { type: 'set-view'; view: StoreState['view'] };

const initialState: StoreState = {
    filters: { search: '', category: 'Todas', brand: '', color: '', priceMode: 'todos', sort: 'relevancia' },
    favorites: [],
    currency: 'COP',
    view: 'tienda',
};

function readInitialState(): StoreState {
    try {
        const stored = JSON.parse(localStorage.getItem('orvex_store_state') ?? 'null') as Partial<StoreState> | null;
        if (!stored) return initialState;
        // Los filtros y la vista NO se restauran: al recargar debe verse siempre
        // el catálogo completo. Solo se conservan favoritos y divisa.
        return {
            ...initialState,
            favorites: Array.isArray(stored.favorites) ? stored.favorites.filter((id): id is number => typeof id === 'number') : [],
            currency: stored.currency === 'USD' ? 'USD' : 'COP',
        };
    } catch {
        return initialState;
    }
}

function storeReducer(state: StoreState, action: StoreAction): StoreState {
    switch (action.type) {
        case 'set-filters':
            return { ...state, filters: action.filters };
        case 'patch-filters':
            return { ...state, filters: { ...state.filters, ...action.patch } };
        case 'reset-filters':
            return { ...state, filters: initialState.filters };
        case 'toggle-favorite':
            return { ...state, favorites: state.favorites.includes(action.productId) ? state.favorites.filter(id => id !== action.productId) : [...state.favorites, action.productId] };
        case 'set-currency':
            return { ...state, currency: action.currency };
        case 'set-view':
            return { ...state, view: action.view };
        default:
            return state;
    }
}

interface StoreContextValue {
    state: StoreState;
    dispatch: Dispatch<StoreAction>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
    const [state, dispatch] = useReducer(storeReducer, initialState, readInitialState);

    useEffect(() => {
        // Persistir solo datos de usuario; los filtros se reinician en cada carga.
        localStorage.setItem('orvex_store_state', JSON.stringify({
            favorites: state.favorites,
            currency: state.currency,
        }));
    }, [state.favorites, state.currency]);

    return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
    const context = useContext(StoreContext);
    if (!context) throw new Error('useStore debe utilizarse dentro de StoreProvider.');
    return context;
}
