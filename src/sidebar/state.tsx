import {
  createContext,
  useContext,
  useReducer,
  type Dispatch,
  type PropsWithChildren,
} from 'react';
import { defaultDurableState } from './storage';
import { findPinnedItem } from './tree';
import type {
  DurableSidebarState,
  SidebarSession,
  SidebarState,
  TabSnapshot,
} from './types';

export type SidebarAction =
  | {
      type: 'initialized';
      session?: SidebarSession;
      newTabPosition: 'top' | 'bottom';
      durable: DurableSidebarState;
      tabs: TabSnapshot[];
      tabIdByItemId: Record<string, number>;
      itemIdByTabId: Record<number, string>;
    }
  | {
      type: 'tabsSynchronized';
      tabs: TabSnapshot[];
      tabIdByItemId: Record<string, number>;
      itemIdByTabId: Record<number, string>;
      newTemporaryTabIds: number[];
      newTabPosition: 'top' | 'bottom';
    }
  | { type: 'initializationFailed'; error: string }
  | { type: 'toggleFolder'; folderId: string }
  | { type: 'replaceDurable'; durable: DurableSidebarState }
  | { type: 'renameTemporary'; tabId: number; title: string }
  | { type: 'moveTemporaryTab'; tabId: number; index: number }
  | { type: 'placeDuplicate'; tabId: number; sourceId: number };

export const initialState: SidebarState = {
  status: 'loading',
  error: null,
  durable: defaultDurableState(),
  runtime: {
    tabs: [],
    temporaryTabOrder: [],
    activeTabId: null,
    tabIdByItemId: {},
    itemIdByTabId: {},
    expandedFolderIds: [],
    temporaryTitles: {},
  },
};

export function reducer(state: SidebarState, action: SidebarAction): SidebarState {
  switch (action.type) {
    case 'initialized':
    case 'tabsSynchronized': {
      const initializing = action.type === 'initialized';
      const previous = initializing ? action.session : state.runtime;
      const temporaryIds = new Set(
        action.tabs.filter(tab => !action.itemIdByTabId[tab.id]).map(tab => tab.id),
      );
      const retained = (previous?.temporaryTabOrder || []).filter(id => temporaryIds.delete(id));
      const newIds = new Set(initializing ? (previous ? temporaryIds : []) : action.newTemporaryTabIds);
      const above: number[] = [];
      const below: number[] = [];
      for (const id of temporaryIds) {
        if (action.newTabPosition === 'top' && newIds.has(id)) above.push(id);
        else below.push(id);
      }
      const liveIds = new Set(action.tabs.map(tab => tab.id));
      return {
        status: 'ready',
        error: null,
        durable: initializing ? action.durable : state.durable,
        runtime: {
          tabs: action.tabs,
          temporaryTabOrder: [...above.reverse(), ...retained, ...below],
          temporaryTitles: Object.fromEntries(
            Object.entries(previous?.temporaryTitles || {}).filter(([id]) => liveIds.has(Number(id))),
          ),
          expandedFolderIds: previous?.expandedFolderIds || [],
          activeTabId: action.tabs.find(tab => tab.active)?.id ?? null,
          tabIdByItemId: action.tabIdByItemId,
          itemIdByTabId: action.itemIdByTabId,
        },
      };
    }
    case 'initializationFailed':
      return { ...state, status: 'error', error: action.error };
    case 'toggleFolder': {
      const expanded = new Set(state.runtime.expandedFolderIds);
      if (expanded.has(action.folderId)) expanded.delete(action.folderId);
      else expanded.add(action.folderId);
      return {
        ...state,
        runtime: { ...state.runtime, expandedFolderIds: [...expanded] },
      };
    }
    case 'replaceDurable':
      return { ...state, durable: action.durable };
    case 'renameTemporary':
      return {
        ...state,
        runtime: {
          ...state.runtime,
          temporaryTitles: {
            ...state.runtime.temporaryTitles,
            [action.tabId]: action.title,
          },
        },
      };
    case 'placeDuplicate':
    case 'moveTemporaryTab': {
      const currentIndex = state.runtime.temporaryTabOrder.indexOf(action.tabId);
      const order = state.runtime.temporaryTabOrder.filter(
        id => id !== action.tabId,
      );
      // onCreated can arrive before tabs.duplicate resolves. Reposition a
      // copy even if it is already visible, but never lose it if its source closed.
      const targetIndex = action.type === 'placeDuplicate'
        ? order.indexOf(action.sourceId) + 1
        : action.index - Number(currentIndex >= 0 && currentIndex < action.index);
      if (action.type === 'placeDuplicate' && !targetIndex) return state;
      order.splice(Math.max(0, Math.min(targetIndex, order.length)), 0, action.tabId);
      return {
        ...state,
        runtime: { ...state.runtime, temporaryTabOrder: order },
      };
    }
    default:
      return state;
  }
}

interface SidebarContextValue {
  state: SidebarState;
  dispatch: Dispatch<SidebarAction>;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function SidebarProvider({ children }: PropsWithChildren) {
  const [state, dispatch] = useReducer(reducer, initialState);
  return (
    <SidebarContext.Provider value={{ state, dispatch }}>
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebarContext(): SidebarContextValue {
  const value = useContext(SidebarContext);
  if (!value) throw new Error('useSidebarContext must be used inside SidebarProvider');
  return value;
}

export function itemExists(state: SidebarState, itemId: string): boolean {
  return Boolean(findPinnedItem(state.durable.pinnedItems, itemId));
}
