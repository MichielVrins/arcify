import { writeUrl } from '../../clipboard.js';
import { pinnedPresentation } from '../../tabPresentation.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { readPins } from '../../tabSession.js';
import { Utils } from '../../utils.js';
import { SidebarApp } from './App';
import type { PinnedTreeActions, TabActions } from './components';
import {
  activateTab,
  bindPinnedTab,
  closeTabsSafely,
  createTab,
  queryCurrentWindowTabs,
  duplicateTab as duplicateOpenTab,
  resetPinnedTab,
  setTabMuted,
  sendRuntimeMessage,
  subscribeToChromeTabs,
  unbindPinnedTab,
} from './chromeGateway';
import { isNavigatedAway, reconcileTabs } from './reconcile';
import { tabsBelow } from './splitTabs';
import { useSidebarContext } from './state';
import {
  loadDurableState,
  loadSession,
  normalizeDurableState,
  saveSession,
  editPinnedItems,
} from './storage';
import {
  findPinnedItem,
  findPinnedLink,
  flattenPinnedLinks,
  insertPinnedItem,
  isInsideCollapsedFolder,
  movePinnedItem,
  removePinnedItem,
  updatePinnedItem,
} from './tree';
import type {
  ArchivedTab,
  DragItem,
  DropTarget,
  ItemPlacement,
  PinnedItem,
  PinnedFolder,
  PinnedLink,
  TabRowViewModel,
  TabSnapshot,
} from './types';

function createLink(tab: TabSnapshot, placement: 'sidebar' | 'favorite', title?: string): PinnedLink {
  return {
    id: crypto.randomUUID(),
    type: 'link',
    title: title || tab.title || tab.url,
    url: tab.url,
    customTitle: Boolean(title),
    placement,
  };
}

async function loadBindings(tabs: TabSnapshot[]): Promise<Record<number, string>> {
  const pins = await readPins(tabs);
  return Object.fromEntries(tabs.flatMap(({ id }) =>
    pins[id] ? [[id, pins[id].pinnedItemId]] : [],
  ));
}

export function SidebarController() {
  const { state, dispatch } = useSidebarContext();
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((message: string) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(''), 1800);
  }, []);
  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);
  const copyUrl = useCallback(async (url: string) => {
    notify(await writeUrl(url) ? 'URL copied' : 'Couldn’t copy URL');
  }, [notify]);
  const [archivedTabs, setArchivedTabs] = useState<ArchivedTab[]>([]);
  const [closingKeys, setClosingKeys] = useState<string[]>([]);
  const [surfaceColor, setSurfaceColor] = useState<string | null>(null);
  const [folderPendingDeletion, setFolderPendingDeletion] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const refreshSequence = useRef(0);
  const currentDurable = useRef(state.durable);
  const savedSession = useRef('');
  const openingPins = useRef(new Set<string>());
  const [showAllOpenTabs, setShowAllOpenTabs] = useState(false);
  const spotlightRelayTabId = useRef<number | null>(null);
  const windowId = state.runtime.tabs[0]?.windowId;
  const pendingNewTabIds = useRef(new Set<number>());
  const newTabPosition = useRef<'top' | 'bottom'>('bottom');

  useEffect(() => {
    void chrome.storage.sync.get(['sidebarSurfaceColor', 'newTabPosition', 'showAllOpenTabsInCollapsedFolders']).then(result => {
      setShowAllOpenTabs(Boolean(result.showAllOpenTabsInCollapsedFolders));
      setSurfaceColor(
        typeof result.sidebarSurfaceColor === 'string'
          ? result.sidebarSurfaceColor
          : null,
      );
      newTabPosition.current = result.newTabPosition === 'top' ? 'top' : 'bottom';
    });
    const onChanged = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === 'local' && changes.archivedTabs) {
        const archive = changes.archivedTabs.newValue;
        setArchivedTabs(Array.isArray(archive) ? archive : []);
      }
      if (areaName !== 'sync') return;
      if (changes.showAllOpenTabsInCollapsedFolders) {
        setShowAllOpenTabs(Boolean(changes.showAllOpenTabsInCollapsedFolders.newValue));
      }
      if (changes.sidebarSurfaceColor) {
        const value = changes.sidebarSurfaceColor.newValue;
        setSurfaceColor(typeof value === 'string' ? value : null);
      }
      if (changes.newTabPosition) {
        newTabPosition.current =
          changes.newTabPosition.newValue === 'top' ? 'top' : 'bottom';
      }
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);

  const synchronizeTabs = useCallback(
    async () => {
      const sequence = ++refreshSequence.current;
      const tabs = await queryCurrentWindowTabs();
      const bindings = await loadBindings(tabs);
      // onCreated may precede the resolution of tabs.create. Wait until the
      // new tab is bound so it never renders as a second, temporary row.
      if (sequence !== refreshSequence.current || openingPins.current.size) return;
      const ownership = reconcileTabs(currentDurable.current, tabs, bindings, false);
      const newTemporaryTabIds = [...pendingNewTabIds.current];
      pendingNewTabIds.current.clear();
      dispatch({
        type: 'tabsSynchronized',
        tabs,
        ...ownership,
        newTemporaryTabIds,
        newTabPosition: newTabPosition.current,
      });
    },
    [dispatch],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [durable, tabs, archive] = await Promise.all([
          loadDurableState(),
          queryCurrentWindowTabs(),
          Utils.getArchivedTabs(),
        ]);
        const [session, bindings] = await Promise.all([
          tabs.length ? loadSession(tabs[0].windowId) : undefined,
          loadBindings(tabs),
        ]);
        if (cancelled) return;
        // Only recover by URL on first load. Reopening the panel must never
        // promote an ordinary duplicate of a closed pin to the original.
        const ownership = reconcileTabs(durable, tabs, bindings, !session);
        currentDurable.current = durable;
        dispatch({
          type: 'initialized', durable, tabs, ...ownership, session,
          newTabPosition: newTabPosition.current,
        });
        setArchivedTabs(archive);
        for (const item of flattenPinnedLinks(durable.pinnedItems)) {
          const id = ownership.tabIdByItemId[item.id];
          if (id != null && !bindings[id]) await bindPinnedTab(id, item);
        }
      } catch (error) {
        dispatch({
          type: 'initializationFailed',
          error: error instanceof Error ? error.message : String(error),
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  useEffect(() => {
    const { tabs, temporaryTabOrder, temporaryTitles, expandedFolderIds } = state.runtime;
    if (!tabs.length) return;
    const session = { temporaryTabOrder, temporaryTitles, expandedFolderIds };
    const serialized = JSON.stringify(session);
    if (savedSession.current === serialized) return;
    savedSession.current = serialized;
    void saveSession(tabs[0].windowId, session);
  }, [state.runtime]);

  useEffect(() => {
    if (state.status !== 'ready') return;
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (!changes.sidebarState) return;
      const durable = normalizeDurableState(changes.sidebarState.newValue);
      currentDurable.current = durable;
      dispatch({ type: 'replaceDurable', durable });
      void synchronizeTabs();
    };
    chrome.storage.local.onChanged.addListener(onChanged);
    return () => chrome.storage.local.onChanged.removeListener(onChanged);
  }, [state.status, dispatch, synchronizeTabs]);

  useEffect(() => {
    if (state.status !== 'ready') return;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToChromeTabs({
      windowId,
      onCreated: tab => {
        if (tab.id != null) pendingNewTabIds.current.add(tab.id);
      },
      onChanged: () => {
        // Coalesce bursts without starving updates from busy pages.
        if (timeout) return;
        timeout = setTimeout(() => {
          timeout = null;
          void synchronizeTabs();
        }, 32);
      },
    });
    return () => {
      if (timeout) clearTimeout(timeout);
      unsubscribe();
    };
  }, [windowId, state.status, synchronizeTabs]);

  useEffect(() => {
    const updateRelay = (message: {
      action?: string;
      tabId?: number;
      windowId?: number;
      fallbackUrl?: string;
    }) => {
      if (message.action === 'urlCopy' && message.windowId === windowId) {
        if (message.fallbackUrl) void copyUrl(message.fallbackUrl);
        else notify('URL copied');
      }
      if (message.action === 'spotlightRelayStarted' && message.windowId === windowId && message.tabId != null) {
        spotlightRelayTabId.current = message.tabId;
      } else if (
        message.action === 'spotlightRelayStopped' &&
        message.tabId === spotlightRelayTabId.current
      ) {
        spotlightRelayTabId.current = null;
      }
    };
    const relayKey = (event: KeyboardEvent) => {
      const tabId = spotlightRelayTabId.current;
      if (tabId == null || tabId !== state.runtime.activeTabId || event.isComposing) return;
      if (event.altKey || ((event.metaKey || event.ctrlKey) &&
          event.key !== 'Enter' && event.key.toLowerCase() !== 'a')) return;
      if (event.key.length !== 1 && ![
        'Enter', 'Escape', 'Backspace', 'Delete', 'Tab', 'Home', 'End',
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      ].includes(event.key)) return;
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      chrome.tabs.sendMessage(tabId, {
        action: 'spotlightRelayKey',
        keyEvent: {
          key: event.key,
          code: event.code,
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          repeat: event.repeat,
        },
      }).catch(() => {
        if (spotlightRelayTabId.current === tabId) spotlightRelayTabId.current = null;
      });
    };
    chrome.runtime.onMessage.addListener(updateRelay);
    window.addEventListener('keydown', relayKey, true);
    return () => {
      chrome.runtime.onMessage.removeListener(updateRelay);
      window.removeEventListener('keydown', relayKey, true);
    };
  }, [windowId, state.runtime.activeTabId, copyUrl, notify]);

  useEffect(() => {
    const onTabSwitcherModifierRelease = (event: KeyboardEvent) => {
      const isAltRelease =
        (event.key === 'Alt' || event.code === 'AltLeft' || event.code === 'AltRight') &&
        !event.altKey;
      if (!isAltRelease) return;

      chrome.runtime.sendMessage({ action: 'tabSwitcherKeyUp', windowId }).catch(() => {});
    };

    window.addEventListener('keyup', onTabSwitcherModifierRelease, true);
    return () => window.removeEventListener('keyup', onTabSwitcherModifierRelease, true);
  }, [windowId]);

  const commitEdit = useCallback(async (edit: (items: PinnedItem[]) => PinnedItem[]) => {
    try {
      // storage.onChanged renders the same committed tree in every window.
      await editPinnedItems(edit);
      return true;
    } catch {
      notify('Couldn’t save pin changes');
      return false;
    }
  }, [notify]);

  const removeItem = useCallback((id: string) => (
    commitEdit(items => removePinnedItem(items, id).items)
  ), [commitEdit]);

  const tabById = Object.fromEntries(state.runtime.tabs.map(tab => [tab.id, tab]));
  const rowByItemId: Record<string, TabRowViewModel> = {};
  const pinnedLinks = flattenPinnedLinks(state.durable.pinnedItems);
  const pinnedLinkIds = new Set(pinnedLinks.map(item => item.id));
  for (const item of pinnedLinks) {
    const tabId = state.runtime.tabIdByItemId[item.id] ?? null;
    const tab = tabId ? tabById[tabId] : null;
    const { title, url } = pinnedPresentation(item, tab);
    rowByItemId[item.id] = {
      key: item.id,
      tabId,
      itemId: item.id,
      title,
      url,
      pinnedUrl: item.url,
      favIconUrl: tab?.favIconUrl,
      status: tab?.status,
      active: Boolean(tab?.active),
      audible: Boolean(tab?.audible),
      muted: Boolean(tab?.muted),
      pinned: true,
      favorite: item.placement === 'favorite',
      open: Boolean(tab),
      canArchive: false,
      navigatedAway: Boolean(tab && isNavigatedAway(url, item.url)),
      splitViewId: tab?.splitViewId ?? null,
    };
  }
  const temporaryOrder = new Map(
    state.runtime.temporaryTabOrder.map((tabId, index) => [tabId, index]),
  );
  const temporaryRows: TabRowViewModel[] = state.runtime.tabs
    .filter(tab => {
      const ownerId = state.runtime.itemIdByTabId[tab.id];
      return !ownerId || !pinnedLinkIds.has(ownerId);
    })
    .sort(
      (left, right) =>
        (temporaryOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
        (temporaryOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER),
    )
    .map(tab => ({
      key: `temporary:${tab.id}`,
      tabId: tab.id,
      itemId: null,
      title: state.runtime.temporaryTitles[tab.id] || tab.title || 'New Tab',
      url: tab.url,
      pinnedUrl: null,
      favIconUrl: tab.favIconUrl,
      status: tab.status,
      active: tab.active,
      audible: tab.audible,
      muted: tab.muted,
      pinned: false,
      favorite: false,
      open: true,
      canArchive: !tab.incognito && /^https?:/.test(tab.url),
      navigatedAway: false,
      splitViewId: tab.splitViewId,
    }));

  const activateRow = useCallback(
    async (row: TabRowViewModel) => {
      if (row.tabId) {
        await activateTab(row.tabId);
        return;
      }
      if (!row.itemId) return;
      const item = findPinnedLink(state.durable.pinnedItems, row.itemId);
      if (!item || openingPins.current.has(item.id)) return;
      openingPins.current.add(item.id);
      try {
        const tab = await createTab(item.url);
        await bindPinnedTab(tab.id, item);
      } finally {
        openingPins.current.delete(item.id);
        await synchronizeTabs();
      }
    },
    [state.durable, synchronizeTabs],
  );

  const closeRow = useCallback(
    async (row: TabRowViewModel) => {
      const shouldCollapse =
        !row.pinned ||
        Boolean(
          row.itemId &&
          isInsideCollapsedFolder(
            state.durable.pinnedItems,
            row.itemId,
            new Set(state.runtime.expandedFolderIds),
          ),
        );
      if (shouldCollapse) {
        setClosingKeys(keys => [...new Set([...keys, row.key])]);
        await new Promise(resolve => setTimeout(resolve, 140));
      }
      if (row.tabId) {
        try {
          await closeTabsSafely([row.tabId]);
          await synchronizeTabs();
          return;
        } finally {
          setClosingKeys(keys => keys.filter(key => key !== row.key));
        }
      }
      if (!row.itemId) return;
      try {
        await removeItem(row.itemId);
      } finally {
        setClosingKeys(keys => keys.filter(key => key !== row.key));
      }
    },
    [removeItem, state.durable, state.runtime.expandedFolderIds, synchronizeTabs],
  );

  const archiveRow = async (row: TabRowViewModel) => {
    if (!row.canArchive || row.tabId == null) return;
    try {
      const current = await chrome.tabs.get(row.tabId);
      if (current.incognito || current.windowId !== windowId || current.pendingUrl ||
          current.url !== row.url) {
        notify('Tab changed. Try again.');
        return;
      }
      await Utils.addArchivedTab({ url: row.url, name: row.title || row.url });
      await closeTabsSafely([row.tabId], row.url);
      notify('Tab archived');
    } catch {
      notify('Couldn’t archive tab');
    }
  };

  const tabActions: TabActions = {
    renamingKey,
    closingKeys: new Set(closingKeys),
    onActivate: row => void activateRow(row),
    onClose: row => void closeRow(row),
    onArchive: row => void archiveRow(row),
    onRequestRename: row => renameRow(row),
    onCopyUrl: row => void copyUrl(row.url),
    onDuplicate: row => void duplicateTab(row),
    onReset: row => {
      if (row.tabId != null && row.pinnedUrl) void resetPinnedTab(row.tabId, row.pinnedUrl);
    },
    onToggleMute: row => {
      if (row.tabId != null) void setTabMuted(row.tabId, !row.muted);
    },
    onToggleFavorite: row => toggleFavorite(row),
    onTogglePinned: row => void togglePinned(row),
    onReplaceUrl: row => void replacePinnedUrl(row),
    onCloseBelow: row => void closeTemporaryTabsBelow(row),
    onRenameCommit: (key, title) => {
      if (key.startsWith('new-folder:')) {
        const encodedParent = key.slice('new-folder:'.length);
        createFolder(encodedParent === 'root' ? null : encodedParent, title);
      } else if (key.startsWith('item:')) {
        void commitEdit(items => updatePinnedItem(items, key.slice(5), item =>
          item.type === 'link' ? { ...item, title, customTitle: true } : { ...item, title },
        ));
      } else if (key.startsWith('tab:')) {
        dispatch({ type: 'renameTemporary', tabId: Number(key.slice(4)), title });
      }
      setRenamingKey(null);
    },
    onRenameCancel: () => setRenamingKey(null),
  };

  const treeActions: PinnedTreeActions = {
    ...tabActions,
    showAllOpenTabs,
    onToggleFolder: folderId => dispatch({ type: 'toggleFolder', folderId }),
    onRequestFolderRename: folderId => setRenamingKey(`item:${folderId}`),
    onRequestSubfolder: folderId => beginCreateFolder(folderId),
    onRequestFolderDeletion: folderId => requestFolderDeletion(folderId),
  };

  const pinTab = async (
    tabId: number, placement: ItemPlacement, parentId: string | null = null, index = Infinity,
  ) => {
    const tab = tabById[tabId];
    if (!tab) return;
    const link = createLink(tab, placement, state.runtime.temporaryTitles[tab.id]);
    await bindPinnedTab(tab.id, link);
    const saved = await commitEdit(items => insertPinnedItem(items, link, parentId, index, placement));
    if (!saved) await unbindPinnedTab(tabId);
  };

  const handleDragEnd = async (active: DragItem, target: DropTarget) => {
    if (target.area === 'temporary') {
      let tabId;
      if (active.kind === 'pinned') {
        const item = findPinnedLink(state.durable.pinnedItems, active.itemId);
        if (!item) return;
        tabId = state.runtime.tabIdByItemId[item.id];
        if (!tabId) {
          try {
            tabId = (await createTab(item.url)).id;
          } catch {
            notify('Couldn’t open pinned tab');
            return;
          }
        }
        if (!await removeItem(item.id)) return;
        if (item.customTitle) dispatch({ type: 'renameTemporary', tabId, title: item.title });
      } else {
        tabId = active.tabId;
      }
      dispatch({ type: 'moveTemporaryTab', tabId, index: target.index });
      return;
    }
    const placement = target.area === 'favorite' ? 'favorite' : 'sidebar';
    const parentId = target.area === 'pinned' ? target.parentId : null;
    if (active.kind === 'temporary') {
      await pinTab(active.tabId, placement, parentId, target.index);
    } else {
      await commitEdit(items => movePinnedItem(items, active.itemId, parentId, target.index, placement));
    }
  };

  const renameRow = (row: TabRowViewModel) => {
    if (row.itemId) setRenamingKey(`item:${row.itemId}`);
    else if (row.tabId) setRenamingKey(`tab:${row.tabId}`);
  };

  const toggleFavorite = (row: TabRowViewModel) => {
    const { itemId, tabId } = row;
    if (!itemId) {
      if (tabId != null) void pinTab(tabId, 'favorite');
      return;
    }
    void commitEdit(items => movePinnedItem(items, itemId, null, Infinity, row.favorite ? 'sidebar' : 'favorite'));
  };

  const togglePinned = async (row: TabRowViewModel) => {
    if (!row.pinned) {
      if (row.tabId != null) await pinTab(row.tabId, 'sidebar');
      return;
    }
    if (!row.itemId) return;
    const item = findPinnedLink(state.durable.pinnedItems, row.itemId);
    setClosingKeys(keys => [...new Set([...keys, row.key])]);
    await new Promise(resolve => setTimeout(resolve, 150));
    try {
      if (await removeItem(row.itemId) && row.tabId && item?.customTitle) {
        dispatch({ type: 'renameTemporary', tabId: row.tabId, title: item.title });
      }
    } finally {
      setClosingKeys(keys => keys.filter(key => key !== row.key));
    }
  };

  const closeTemporaryTabsBelow = async (row: TabRowViewModel) => {
    if (row.pinned || row.tabId == null) return;
    await closeTemporaryRows(tabsBelow(temporaryRows, row.tabId));
  };

  const duplicateTab = async (row: TabRowViewModel) => {
    if (row.tabId == null) {
      await createTab(row.url);
      return;
    }
    const tabId = await duplicateOpenTab(row.tabId);
    if (tabId == null) return;
    if (!row.pinned) {
      dispatch({ type: 'placeDuplicate', tabId, sourceId: row.tabId });
    }
    await synchronizeTabs();
  };

  const closeTemporaryRows = async (rows: TabRowViewModel[]) => {
    const tabIds = rows.flatMap(row => row.tabId == null ? [] : [row.tabId]);
    if (tabIds.length === 0) return;
    const keys = new Set(rows.map(row => row.key));
    setClosingKeys(current => [...new Set([...current, ...keys])]);
    await new Promise(resolve => setTimeout(resolve, 140));
    try {
      await closeTabsSafely(tabIds);
    } finally {
      setClosingKeys(current => current.filter(key => !keys.has(key)));
    }
  };

  const replacePinnedUrl = async (row: TabRowViewModel) => {
    if (!row.itemId || !row.tabId) return;
    const tab = tabById[row.tabId];
    if (!tab) return;
    const item = findPinnedLink(state.durable.pinnedItems, row.itemId);
    if (!item) return;
    await commitEdit(items => updatePinnedItem(items, item.id, current =>
      current.type !== 'link' ? current : {
        ...current,
        url: tab.url,
        title: pinnedPresentation(current, tab).title,
      },
    ));
  };

  function createFolder(parentId: string | null, title: string) {
    const folder: PinnedFolder = {
      id: crypto.randomUUID(),
      type: 'folder',
      title,
      children: [],
    };
    void commitEdit(items => insertPinnedItem(items, folder, parentId, Infinity));
  };

  const beginCreateFolder = (parentId: string | null) => {
    if (parentId) {
      if (!state.runtime.expandedFolderIds.includes(parentId)) {
        dispatch({ type: 'toggleFolder', folderId: parentId });
      }
    }
    setRenamingKey(`new-folder:${parentId || 'root'}`);
  };

  const requestFolderDeletion = (folderId: string) => {
    const folder = findPinnedItem(state.durable.pinnedItems, folderId);
    if (folder?.type !== 'folder') return;
    setFolderPendingDeletion({ id: folder.id, title: folder.title });
  };

  const confirmFolderDeletion = async () => {
    if (!folderPendingDeletion) return;
    const folderId = folderPendingDeletion.id;
    setFolderPendingDeletion(null);
    await removeItem(folderId);
  };

  return (
    <SidebarApp
      status={state.status}
      error={state.error}
      surfaceColor={surfaceColor}
      pinnedItems={state.durable.pinnedItems}
      rowByItemId={rowByItemId}
      temporaryRows={temporaryRows}
      expandedFolderIds={new Set(state.runtime.expandedFolderIds)}
      archivedTabs={archivedTabs}
      notice={notice}
      folderPendingDeletion={folderPendingDeletion}
      tabActions={tabActions}
      treeActions={treeActions}
      onDragEnd={handleDragEnd}
      onCleanAll={() => void closeTemporaryRows(temporaryRows)}
      onNewTab={() => void sendRuntimeMessage({ command: 'toggleSpotlightNewTab' })}
      onCancelFolderDeletion={() => setFolderPendingDeletion(null)}
      onConfirmFolderDeletion={() => void confirmFolderDeletion()}
      onRestoreArchive={async tab => {
        try {
          await Utils.restoreArchivedTab(tab);
          return true;
        } catch {
          notify('Couldn’t restore tab');
          return false;
        }
      }}
      onNewFolder={() => beginCreateFolder(null)}
      onOpenSettings={() => void chrome.runtime.openOptionsPage()}
    />
  );
}
