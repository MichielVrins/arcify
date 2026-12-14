import { Favicon } from './Favicon';
import { groupSplitTabs } from './splitTabs';
import { CSS } from '@dnd-kit/utilities';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { FOLDER_CLOSED_DOTS_ICON, FOLDER_CLOSED_ICON, FOLDER_OPEN_ICON } from '../../icons.js';
import {
  ContextMenu as ShadcnContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from './context-menu';
import type {
  ArchivedTab,
  DragItem,
  DropTarget,
  PinnedFolder,
  PinnedItem,
  PinnedLink,
  TabRowViewModel,
} from './types';

export interface TabActions {
  renamingKey: string | null;
  closingKeys: ReadonlySet<string>;
  onActivate(row: TabRowViewModel): void;
  onClose(row: TabRowViewModel): void;
  onArchive(row: TabRowViewModel): void;
  onRequestRename(row: TabRowViewModel): void;
  onCopyUrl(row: TabRowViewModel): void;
  onDuplicate(row: TabRowViewModel): void;
  onReset(row: TabRowViewModel): void;
  onToggleMute(row: TabRowViewModel): void;
  onToggleFavorite(row: TabRowViewModel): void;
  onTogglePinned(row: TabRowViewModel): void;
  onReplaceUrl(row: TabRowViewModel): void;
  onCloseBelow(row: TabRowViewModel): void;
  onRenameCommit(key: string, title: string): void;
  onRenameCancel(): void;
}

interface InlineRenameProps {
  renameKey: string;
  initialTitle: string;
  actions: TabActions;
  className: string;
}

function InlineRename({
  renameKey,
  initialTitle,
  actions,
  className,
}: InlineRenameProps) {
  const [draft, setDraft] = useState(initialTitle);
  const inputRef = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    inputRef.current?.select();
  }, []);

  const commit = () => {
    if (done.current) return;
    done.current = true;
    const title = draft.trim();
    if (title && title !== initialTitle) {
      actions.onRenameCommit(renameKey, title);
    } else {
      actions.onRenameCancel();
    }
  };

  return (
    <input
      ref={inputRef}
      className={className}
      value={draft}
      aria-label="Rename"
      onChange={event => setDraft(event.target.value)}
      onBlur={commit}
      onClick={event => event.stopPropagation()}
      onPointerDown={event => event.stopPropagation()}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          done.current = true;
          actions.onRenameCancel();
        }
      }}
    />
  );
}

function NewFolderDraft({
  parentId,
  actions,
}: {
  parentId: string | null;
  actions: TabActions;
}) {
  const renameKey = `new-folder:${parentId || 'root'}`;
  if (actions.renamingKey !== renameKey) return null;
  return (
    <div className="folder folder-draft">
      <div className="folder-header">
        <div
          className="folder-icon"
          dangerouslySetInnerHTML={{ __html: FOLDER_CLOSED_ICON }}
        />
        <InlineRename
          renameKey={renameKey}
          initialTitle=""
          actions={actions}
          className="folder-title-input"
        />
      </div>
    </div>
  );
}

export interface PinnedTreeActions extends TabActions {
  showAllOpenTabs: boolean;
  onToggleFolder(folderId: string): void;
  onRequestFolderRename(folderId: string): void;
  onRequestSubfolder(folderId: string): void;
  onRequestFolderDeletion(folderId: string): void;
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function containsOpenTab(
  items: PinnedItem[],
  rowByItemId: Record<string, TabRowViewModel>,
): boolean {
  return items.some(item =>
    item.type === 'link'
      ? Boolean(rowByItemId[item.id]?.open)
      : containsOpenTab(item.children, rowByItemId),
  );
}

function openLinks(
  items: PinnedItem[],
  rowByItemId: Record<string, TabRowViewModel>,
): PinnedLink[] {
  return items.flatMap(item => {
    if (item.type === 'folder') return openLinks(item.children, rowByItemId);
    return rowByItemId[item.id]?.open ? [item] : [];
  });
}

function useAnimatedItems<T>(
  items: T[],
  keyOf: (item: T) => string,
): Array<{ item: T; entering: boolean; exiting: boolean }> {
  const [rendered, setRendered] = useState(items);
  const [enteringKeys, setEnteringKeys] = useState<Set<string>>(new Set());
  const [exitingKeys, setExitingKeys] = useState<Set<string>>(new Set());
  const latestItems = useRef(items);
  const renderedItems = useRef(rendered);
  latestItems.current = items;
  renderedItems.current = rendered;
  const itemKeys = new Set(items.map(keyOf));
  const renderedKeys = new Set(rendered.map(keyOf));
  const isPureReorder =
    itemKeys.size === renderedKeys.size &&
    [...itemKeys].every(key => renderedKeys.has(key));

  useLayoutEffect(() => {
    const previous = renderedItems.current;
    const previousKeys = new Set(previous.map(keyOf));
    const nextKeys = new Set(items.map(keyOf));
    const removed = previous.filter(item => !nextKeys.has(keyOf(item)));
    const addedKeys = new Set(
      items.filter(item => !previousKeys.has(keyOf(item))).map(keyOf),
    );
    if (removed.length === 0) {
      if (addedKeys.size > 0) {
        setEnteringKeys(current => new Set([...current, ...addedKeys]));
        window.setTimeout(() => {
          setEnteringKeys(current => {
            const next = new Set(current);
            for (const key of addedKeys) next.delete(key);
            return next;
          });
        }, 150);
      }
      setRendered(items);
      return;
    }

    const removedKeys = new Set(removed.map(keyOf));
    setExitingKeys(current => new Set([...current, ...removedKeys]));
    const merged = [...items];
    for (const item of removed) {
      const previousIndex = previous.findIndex(
        candidate => keyOf(candidate) === keyOf(item),
      );
      merged.splice(Math.min(previousIndex, merged.length), 0, item);
    }
    setRendered(merged);
    window.setTimeout(() => {
      const liveKeys = new Set(latestItems.current.map(keyOf));
      setRendered(current =>
        current.filter(item => !removedKeys.has(keyOf(item)) || liveKeys.has(keyOf(item))),
      );
      setExitingKeys(current => {
        const next = new Set(current);
        for (const key of removedKeys) next.delete(key);
        return next;
      });
    }, 150);
  }, [items, keyOf]);

  const visibleItems = isPureReorder ? items : rendered;
  return visibleItems.map(item => ({
    item,
    entering: enteringKeys.has(keyOf(item)),
    exiting: exitingKeys.has(keyOf(item)),
  }));
}

const pinnedLinkKey = (item: PinnedLink) => item.id;
const tabRowKey = (row: TabRowViewModel) => row.key;

interface DropZoneProps {
  id: string;
  target: DropTarget;
  horizontal?: boolean;
}

export function DropZone({ id, target, horizontal = false }: DropZoneProps) {
  const { setNodeRef } = useDroppable({ id, data: target });
  return (
    <div
      ref={setNodeRef}
      className={horizontal ? 'react-drop-zone-horizontal' : 'react-drop-zone'}
      aria-hidden="true"
    />
  );
}

interface DraggableProps {
  id: string;
  dragItem: DragItem;
  children: ReactNode;
  className?: string;
}

function Draggable({
  id,
  dragItem,
  children,
  className = '',
}: DraggableProps) {
  const {
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id,
    data: dragItem,
  });
  const style: CSSProperties = {
    transform: isDragging ? undefined : CSS.Translate.toString(transform),
    opacity: isDragging ? 0.72 : undefined,
    position: 'relative',
    zIndex: isDragging ? 20 : undefined,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={className}
      data-reorder-key={id}
      {...listeners}
    >
      {children}
    </div>
  );
}

interface TabRowProps {
  row: TabRowViewModel;
  dragItem: DragItem;
  actions: TabActions;
  compact?: boolean;
  entering?: boolean;
  exiting?: boolean;
}

function TabContextMenuContent({
  row,
  actions,
}: {
  row: TabRowViewModel;
  actions: TabActions;
}) {
  return (
    <ContextMenuContent>
      <ContextMenuItem onSelect={() => actions.onRequestRename(row)}>
        Rename
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.onCopyUrl(row)}>
        Copy URL
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.onDuplicate(row)}>
        Duplicate Tab
      </ContextMenuItem>
      {row.open ? (
        <ContextMenuItem onSelect={() => actions.onToggleMute(row)}>
          {row.muted ? 'Unmute Tab' : 'Mute Tab'}
        </ContextMenuItem>
      ) : null}
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => actions.onToggleFavorite(row)}>
        {row.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => actions.onTogglePinned(row)}>
        {row.pinned ? 'Unpin Tab' : 'Pin Tab'}
      </ContextMenuItem>
      {row.navigatedAway ? (
        <ContextMenuItem onSelect={() => actions.onReset(row)}>
          Back to Pinned URL
        </ContextMenuItem>
      ) : null}
      {row.pinned && row.open ? (
        <ContextMenuItem onSelect={() => actions.onReplaceUrl(row)}>
          Replace Pinned URL
        </ContextMenuItem>
      ) : null}
      <ContextMenuSeparator />
      {row.canArchive ? (
        <ContextMenuItem onSelect={() => actions.onArchive(row)}>
          Archive Tab
        </ContextMenuItem>
      ) : null}
      <ContextMenuItem onSelect={() => actions.onClose(row)}>
        {row.open ? 'Close Tab' : 'Remove Pinned Tab'}
      </ContextMenuItem>
      {!row.pinned ? (
        <ContextMenuItem onSelect={() => actions.onCloseBelow(row)}>
          Close Tabs Below
        </ContextMenuItem>
      ) : null}
    </ContextMenuContent>
  );
}

function middleClickClose(row: TabRowViewModel, actions: TabActions) {
  return (event: React.MouseEvent) => {
    if (event.button !== 1 || !row.open || event.target instanceof HTMLInputElement) return;
    event.preventDefault();
    actions.onClose(row);
  };
}

function AudioButton({ row, actions }: { row: TabRowViewModel; actions: TabActions }) {
  if (!row.audible && !row.muted) return null;
  return (
    <button
      className="tab-audio"
      title={row.muted ? 'Unmute Tab' : 'Mute Tab'}
      onPointerDown={event => event.stopPropagation()}
      onClick={event => {
        event.stopPropagation();
        actions.onToggleMute(row);
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 4 5 9H2v6h3l6 5z" />
        <path d={row.muted ? 'm16 9 6 6m0-6-6 6' : 'M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14'} />
      </svg>
    </button>
  );
}

export function TabRow({
  row,
  dragItem,
  actions,
  compact = false,
  entering = false,
  exiting = false,
}: TabRowProps) {
  const renameKey = row.itemId ? `item:${row.itemId}` : `tab:${row.tabId}`;
  const renaming = actions.renamingKey === renameKey;
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!row.active) return;
    rowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [row.active]);

  return (
    <Draggable
      id={`tab:${row.key}`}
      dragItem={dragItem}
      className={`react-tab-row ${compact ? 'split-tab' : ''} ${entering ? 'entering' : ''} ${actions.closingKeys.has(row.key) || exiting ? 'closing' : ''}`}
    >
      <ShadcnContextMenu>
        <ContextMenuTrigger asChild>
          <div
            ref={rowRef}
            className={`tab ${row.active ? 'active' : ''} ${row.open ? '' : 'inactive bookmark-only'}`}
            onClick={() => actions.onActivate(row)}
            onAuxClick={middleClickClose(row, actions)}
          >
            <div className="tab-surface">
              {row.navigatedAway ? (
                <>
                  <button
                    className="tab-favicon pinned-back"
                    title={`Back to ${row.pinnedUrl}`}
                    onPointerDown={event => event.stopPropagation()}
                    onClick={event => {
                      event.stopPropagation();
                      actions.onReset(row);
                    }}
                  >
                    <Favicon row={row} />
                    <span aria-hidden="true">↩</span>
                  </button>
                  <span className="tab-url-changed-slash visible">/</span>
                </>
              ) : (
                <Favicon className="tab-favicon" row={row} />
              )}
              <div className="tab-details">
                {renaming ? (
                  <InlineRename
                    renameKey={renameKey}
                    initialTitle={row.title}
                    actions={actions}
                    className="tab-title-input"
                  />
                ) : (
                  <button
                    className="tab-title-display"
                    title={row.title}
                    aria-current={row.active ? 'page' : undefined}
                    onKeyDown={event => {
                      if (event.key === 'F2') actions.onRequestRename(row);
                    }}
                  >
                    {row.title}
                  </button>
                )}
                {row.navigatedAway ? (
                  <span className="tab-domain-display">{hostname(row.url)}</span>
                ) : null}
              </div>
              <AudioButton row={row} actions={actions} />
              <button
                className={row.open ? 'tab-close' : 'tab-remove'}
                title={row.open ? 'Close Tab' : 'Remove Pinned Tab'}
                onPointerDown={event => event.stopPropagation()}
                onClick={event => {
                  event.stopPropagation();
                  actions.onClose(row);
                }}
              >
                {row.open ? (row.pinned ? '−' : '×') : '×'}
              </button>
            </div>
          </div>
        </ContextMenuTrigger>
        <TabContextMenuContent row={row} actions={actions} />
      </ShadcnContextMenu>
    </Draggable>
  );
}

interface FavoritesBarProps {
  favorites: Array<{ item: PinnedLink; row: TabRowViewModel }>;
  actions: TabActions;
}

export function FavoritesBar({ favorites, actions }: FavoritesBarProps) {
  return (
    <div className="pinned-favicons" id="pinnedFavicons">
        {favorites.map(({ item, row }, index) => (
          <div className="react-favorite-slot" key={item.id}>
            <DropZone
              id={`favorite-before:${item.id}`}
              target={{ area: 'favorite', index }}
              horizontal
            />
            <Draggable
              id={`favorite:${item.id}`}
              dragItem={{ kind: 'pinned', itemId: item.id }}
              className="react-favorite-drag"
            >
              {actions.renamingKey === `item:${item.id}` ? (
                <InlineRename
                  renameKey={`item:${item.id}`}
                  initialTitle={row.title}
                  actions={actions}
                  className="favorite-title-input"
                />
              ) : (
                <ShadcnContextMenu>
                  <ContextMenuTrigger asChild>
                    <button
                      className={`pinned-favicon ${row.active ? 'active' : ''}`}
                      title={row.title}
                      aria-current={row.active ? 'page' : undefined}
                      onKeyDown={event => {
                        if (event.key === 'F2') actions.onRequestRename(row);
                      }}
                      onMouseDown={event => event.preventDefault()}
                      onAuxClick={middleClickClose(row, actions)}
                      onClick={() => actions.onActivate(row)}
                    >
                      <Favicon row={row} alt={row.title} />
                    </button>
                  </ContextMenuTrigger>
                  <TabContextMenuContent row={row} actions={actions} />
                </ShadcnContextMenu>
              )}
            </Draggable>
          </div>
        ))}
        <DropZone
          id="favorite-end"
          target={{ area: 'favorite', index: favorites.length }}
          horizontal
        />
        {favorites.length === 0 ? (
          <div className="pinned-placeholder-container">
            <div className="pinned-tab-placeholder" aria-label="Drop to add favorite" />
          </div>
        ) : null}
    </div>
  );
}

interface PinnedNodeProps {
  item: PinnedItem;
  index: number;
  parentId: string | null;
  expandedFolderIds: Set<string>;
  rowByItemId: Record<string, TabRowViewModel>;
  actions: PinnedTreeActions;
}

function PinnedNode({
  item,
  index,
  parentId,
  expandedFolderIds,
  rowByItemId,
  actions,
}: PinnedNodeProps) {
  if (item.type === 'link') {
    const row = rowByItemId[item.id];
    return (
      <div className="react-tree-node">
        <DropZone
          id={`pinned-before:${parentId || 'root'}:${item.id}`}
          target={{ area: 'pinned', parentId, index }}
        />
        <TabRow
          row={row}
          dragItem={{ kind: 'pinned', itemId: item.id }}
          actions={actions}
        />
      </div>
    );
  }

  return (
    <FolderNode
      folder={item}
      index={index}
      parentId={parentId}
      expandedFolderIds={expandedFolderIds}
      rowByItemId={rowByItemId}
      actions={actions}
    />
  );
}

interface FolderNodeProps {
  folder: PinnedFolder;
  index: number;
  parentId: string | null;
  expandedFolderIds: Set<string>;
  rowByItemId: Record<string, TabRowViewModel>;
  actions: PinnedTreeActions;
}

function FolderHeader({
  folder,
  expanded,
  hasOpenTabs,
  actions,
}: {
  folder: PinnedFolder;
  expanded: boolean;
  hasOpenTabs: boolean;
  actions: PinnedTreeActions;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: `folder-inside:${folder.id}`,
    data: {
      area: 'pinned',
      parentId: folder.id,
      index: folder.children.length,
    } satisfies DropTarget,
  });

  return (
    <ShadcnContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={setNodeRef}
          className={`folder-header ${isOver ? 'folder-drop-active' : ''}`}
          onClick={() => actions.onToggleFolder(folder.id)}
        >
          <div
            className="folder-icon"
            dangerouslySetInnerHTML={{
              __html: expanded
                ? FOLDER_OPEN_ICON
                : hasOpenTabs
                  ? FOLDER_CLOSED_DOTS_ICON
                  : FOLDER_CLOSED_ICON,
            }}
          />
          {actions.renamingKey === `item:${folder.id}` ? (
            <InlineRename
              renameKey={`item:${folder.id}`}
              initialTitle={folder.title}
              actions={actions}
              className="folder-title-input"
            />
          ) : (
            <button
              className="folder-title"
              title={folder.title}
              aria-expanded={expanded}
              onKeyDown={event => {
                if (event.key === 'F2') actions.onRequestFolderRename(folder.id);
                if (event.key === (expanded ? 'ArrowLeft' : 'ArrowRight')) {
                  event.preventDefault();
                  actions.onToggleFolder(folder.id);
                }
              }}
            >
              {folder.title}
            </button>
          )}
          <span aria-hidden="true" className={`folder-toggle ${expanded ? '' : 'collapsed'}`} />
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => actions.onRequestFolderRename(folder.id)}>
          Rename
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => actions.onRequestSubfolder(folder.id)}>
          New Folder
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          className="danger"
          onSelect={() => actions.onRequestFolderDeletion(folder.id)}
        >
          Delete Folder
        </ContextMenuItem>
      </ContextMenuContent>
    </ShadcnContextMenu>
  );
}

export function FolderNode({
  folder,
  index,
  parentId,
  expandedFolderIds,
  rowByItemId,
  actions,
}: FolderNodeProps) {
  const expanded = expandedFolderIds.has(folder.id);
  const hasOpenTabs = containsOpenTab(folder.children, rowByItemId);
  const visibleOpenLinks = useMemo(
    () => expanded ? [] : openLinks(folder.children, rowByItemId).filter(
      link => actions.showAllOpenTabs || rowByItemId[link.id].active,
    ),
    [expanded, folder.children, rowByItemId, actions.showAllOpenTabs],
  );
  const animatedOpenLinks = useAnimatedItems(visibleOpenLinks, pinnedLinkKey);
  return (
    <div className={`folder ${expanded ? '' : 'collapsed'}`}>
      <DropZone
        id={`folder-before:${folder.id}`}
        target={{ area: 'pinned', parentId, index }}
      />
      <Draggable
        id={`folder:${folder.id}`}
        dragItem={{ kind: 'pinned', itemId: folder.id }}
      >
        <FolderHeader
          folder={folder}
          expanded={expanded}
          hasOpenTabs={hasOpenTabs}
          actions={actions}
        />
      </Draggable>
      {expanded ? (
        <div className="folder-content">
          {folder.children.map((child, childIndex) => (
            <PinnedNode
              key={child.id}
              item={child}
              index={childIndex}
              parentId={folder.id}
              expandedFolderIds={expandedFolderIds}
              rowByItemId={rowByItemId}
              actions={actions}
            />
          ))}
          {folder.children.length === 0 ? (
            <div className="tab-placeholder">Drag a tab here to add</div>
          ) : null}
          <DropZone
            id={`folder-end:${folder.id}`}
            target={{
              area: 'pinned',
              parentId: folder.id,
              index: folder.children.length,
            }}
          />
          <NewFolderDraft parentId={folder.id} actions={actions} />
        </div>
      ) : null}
      {!expanded && animatedOpenLinks.length > 0 ? (
        <div className="folder-collapsed-tabs">
          {animatedOpenLinks.map(({ item, entering, exiting }) => rowByItemId[item.id] && (
            <TabRow
              key={item.id}
              row={rowByItemId[item.id]}
              dragItem={{ kind: 'pinned', itemId: item.id }}
              actions={actions}
              entering={entering}
              exiting={exiting}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

interface PinnedTreeProps {
  items: PinnedItem[];
  expandedFolderIds: Set<string>;
  rowByItemId: Record<string, TabRowViewModel>;
  actions: PinnedTreeActions;
}

export function PinnedTree({
  items,
  expandedFolderIds,
  rowByItemId,
  actions,
}: PinnedTreeProps) {
  return (
    <div className="tabs-container" data-tab-type="pinned">
      {items.map((item, index) => (
        <PinnedNode
          key={item.id}
          item={item}
          index={index}
          parentId={null}
          expandedFolderIds={expandedFolderIds}
          rowByItemId={rowByItemId}
          actions={actions}
        />
      ))}
      <DropZone
        id="pinned-root-end"
        target={{ area: 'pinned', parentId: null, index: items.length }}
      />
      <NewFolderDraft parentId={null} actions={actions} />
      {items.length === 0 ? (
        <div className="tab-placeholder">Drag a tab here to pin</div>
      ) : null}
    </div>
  );
}

interface TemporaryTabsProps {
  tabs: TabRowViewModel[];
  actions: TabActions;
  onCleanAll(): void;
}

function SplitPairDropZone({ target }: { target: DropTarget }) {
  const { setNodeRef } = useDroppable({
    id: `temporary-split-between:${target.index}`,
    data: target,
  });
  return <div ref={setNodeRef} className="split-tab-pair-drop-zone" aria-hidden="true" />;
}

export function TemporaryTabs({ tabs, actions, onCleanAll }: TemporaryTabsProps) {
  const animatedTabs = useAnimatedItems(tabs, tabRowKey);
  const tabGroups = groupSplitTabs(animatedTabs, row => row.exiting ? null : row.item.splitViewId);
  return (
    <div className="temporary-tabs">
      <div className="temp-header">
        <div className="divider-line" />
        <button className="clean-tabs-btn" disabled={!tabs.length} onClick={onCleanAll}>Clean All</button>
      </div>
      <div className="tabs-container" data-tab-type="temporary">
        {tabGroups.map(group => {
          const [{ item: firstRow }] = group;
          const index = tabs.findIndex(candidate => candidate.key === firstRow.key);
          const splitPair = group.length === 2;
          return (
            <div className="react-tree-node" key={firstRow.tabId}>
              {!group[0].exiting ? (
                <DropZone
                  id={`temporary-before:${firstRow.tabId}`}
                  target={{ area: 'temporary', index }}
                />
              ) : null}
              {splitPair ? (
                <div className="split-tab-pair">
                  {group.map(({ item: row, entering, exiting }) => (
                    <TabRow
                      key={row.key}
                      row={row}
                      dragItem={{ kind: 'temporary', tabId: row.tabId as number }}
                      actions={actions}
                      compact
                      entering={entering}
                      exiting={exiting}
                    />
                  ))}
                  <SplitPairDropZone
                    target={{ area: 'temporary', index: index + 1 }}
                  />
                </div>
              ) : (
                <TabRow
                  row={firstRow}
                  dragItem={{ kind: 'temporary', tabId: firstRow.tabId as number }}
                  actions={actions}
                  entering={group[0].entering}
                  exiting={group[0].exiting}
                />
              )}
            </div>
          );
        })}
        <DropZone
          id="temporary-end"
          target={{ area: 'temporary', index: tabs.length }}
        />
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  onCancel(): void;
  onConfirm(): void;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
      onCancel={onCancel}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) onCancel();
      }}
    >
      <h2 id="confirm-dialog-title">{title}</h2>
      <p id="confirm-dialog-message">{message}</p>
      <div className="confirm-dialog-actions">
        <button type="button" onClick={onCancel}>Cancel</button>
        <button type="button" className="danger" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

interface SidebarFooterProps {
  archivedTabs: ArchivedTab[];
  onRestore(tab: ArchivedTab): Promise<boolean>;
  onNewFolder(): void;
  onOpenSettings(): void;
}

export function SidebarFooter({
  archivedTabs,
  onRestore,
  onNewFolder,
  onOpenSettings,
}: SidebarFooterProps) {
  const panel = useRef<HTMLDivElement>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [restoring, setRestoring] = useState(false);
  const search = query.trim().toLowerCase();
  const matches = archiveOpen
    ? archivedTabs.filter(tab => !search || tab.name.toLowerCase().includes(search) ||
        tab.url.toLowerCase().includes(search))
    : [];
  const restore = async (tab: ArchivedTab) => {
    if (restoring) return;
    setRestoring(true);
    try {
      if (await onRestore(tab)) panel.current?.hidePopover();
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="sidebar-footer">
      <button
        type="button"
        className="collection-options footer-options-toggle"
        title="Options"
        aria-label="Options"
        popoverTarget="sidebar-options"
      >•••</button>
      <div
        ref={panel}
        id="sidebar-options"
        popover="auto"
        onToggle={event => {
          if (event.newState === 'closed') {
            setArchiveOpen(false);
            setQuery('');
          }
        }}
        className={archiveOpen ? 'archived-tabs-popup' : 'collection-options-dropdown'}
      >
        {archiveOpen ? (
          <>
            <div className="archive-heading">
              <h3>Archived Tabs</h3>
              <button aria-label="Close archive" onClick={() => panel.current?.hidePopover()}>×</button>
            </div>
            <input
              autoFocus
              type="search"
              placeholder="Search archived tabs"
              aria-label="Search archived tabs"
              value={query}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing && matches[0]) {
                  event.preventDefault();
                  void restore(matches[0]);
                }
              }}
            />
            <div className="archived-tabs-list">
              {matches.map(tab => (
                <button
                  key={tab.url}
                  className="archived-tab-item"
                  title={tab.url}
                  disabled={restoring}
                  onClick={() => void restore(tab)}
                >
                  <Favicon row={{ url: tab.url, tabId: null }} />
                  <span>{tab.name}</span>
                </button>
              ))}
            </div>
            {!matches.length ? (
              <div className="no-archived-tabs-message">
                {archivedTabs.length ? 'No matching tabs.' : 'No archived tabs.'}
              </div>
            ) : null}
          </>
        ) : (
          <>
            <button onClick={() => setArchiveOpen(true)}>Archived Tabs</button>
            <button onClick={() => { panel.current?.hidePopover(); onNewFolder(); }}>New Folder</button>
            <div className="options-separator" />
            <button onClick={() => { panel.current?.hidePopover(); onOpenSettings(); }}>Settings</button>
          </>
        )}
      </div>
    </div>
  );
}
