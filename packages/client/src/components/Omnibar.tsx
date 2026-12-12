import type { Cluster, Tile } from "@inlay/shared";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useInlaySearch } from "../hooks/useInlaySearch";
import {
  searchResults,
  type ClusterResult,
  type Match,
  type ServerSearch,
  type TileResult,
} from "../utils/search";

export type SearchChoice = { tile: Tile } | { cluster: Cluster };

type Row =
  | { key: string; kind: "tile"; result: TileResult }
  | { key: string; kind: "cluster"; result: ClusterResult };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The omnibar (spec 06): searches the inlay's tiles and clusters as you type, grouped
 * as Inlays and Clusters with the match marked. Arrow keys move, Enter chooses (the
 * first result if none is picked), Esc or a click outside closes. Hovering or moving
 * to a tile result previews it in place on the canvas.
 *
 * The api searches the inlay as stored (`useInlaySearch`); tiles laid in this browser
 * are searched here and merged in. The last results stay while the next ones load, and
 * Enter pressed before they arrive chooses the first one when they do.
 */
export function Omnibar({
  inlayId,
  storedTileIds,
  storedClusterIds,
  tiles,
  clusters,
  onChoose,
  onPreview,
  onClose,
}: {
  inlayId: string;
  /** Tiles and clusters the api has, so it searches them. */
  storedTileIds: ReadonlySet<string>;
  storedClusterIds: ReadonlySet<string>;
  tiles: Tile[];
  clusters: Cluster[];
  onChoose: (choice: SearchChoice) => void;
  onPreview: (tileId: string | null) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const search = useInlaySearch(inlayId, query);
  const typed = query.trim();
  // Results for the query the api last answered (or, if it failed, local ones for what's typed).
  const shown: { query: string; server: ServerSearch } | null = !typed
    ? null
    : search.isError
      ? {
          query: typed,
          server: { response: null, tileIds: storedTileIds, clusterIds: storedClusterIds },
        }
      : search.data
        ? {
            query: search.data.query,
            server: { response: search.data, tileIds: storedTileIds, clusterIds: storedClusterIds },
          }
        : null;
  const results = shown
    ? searchResults(shown.query, tiles, clusters, shown.server)
    : { tiles: [], clusters: [] };
  const waiting = search.busy && !search.isError;
  const enterPending = useRef(false);
  const rows: Row[] = [
    ...results.tiles.map((result) => ({ key: result.tile.id, kind: "tile" as const, result })),
    ...results.clusters.map((result) => ({
      key: result.cluster.id,
      kind: "cluster" as const,
      result,
    })),
  ];
  const optionId = (row: Row) => `${id}-${row.kind}-${row.key}`;

  // Focus the input on open; give focus back to where it was if nothing took it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => {
      if (!document.activeElement || document.activeElement === document.body)
        opener?.focus({ preventScroll: true });
    };
  }, []);

  const highlight = (index: number) => {
    setActive(index);
    const row = rows[index];
    onPreview(row?.kind === "tile" ? row.result.tile.id : null);
  };

  const choose = (row: Row | undefined) => {
    if (!row) return;
    onPreview(null);
    onChoose(row.kind === "tile" ? { tile: row.result.tile } : { cluster: row.result.cluster });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (rows.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      highlight((active + step + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      if (waiting && active < 0) enterPending.current = true;
      else choose(rows[Math.max(active, 0)]);
    } else if (e.key === "Escape") {
      onPreview(null);
      onClose();
    } else if (e.key === "Tab") {
      // Focus stays in the omnibar while it's open.
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  // Enter pressed while the results were loading chooses the first one when they land.
  useEffect(() => {
    if (waiting || !enterPending.current) return;
    enterPending.current = false;
    choose(rows[0]);
  });

  const tileRows = rows.filter((r) => r.kind === "tile");
  const clusterRows = rows.filter((r) => r.kind === "cluster");

  const option = (row: Row) => {
    const index = rows.indexOf(row);
    return (
      <div
        key={optionId(row)}
        id={optionId(row)}
        role="option"
        aria-selected={index === active}
        className="omnibar-row"
        style={{ animationDelay: `${index * 40}ms` }}
        onPointerEnter={() => highlight(index)}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => choose(row)}
      >
        {row.kind === "tile" ? <TileRow result={row.result} /> : <ClusterRow result={row.result} />}
        <span className="omnibar-action mono-label">
          {row.kind === "cluster"
            ? "Frame cluster"
            : index === active
              ? "Teleport ↵"
              : `X ${Math.round(row.result.tile.x)} · Y ${Math.round(row.result.tile.y)}`}
        </span>
      </div>
    );
  };

  return (
    <div
      className="omnibar-backdrop"
      onPointerDown={(e) => {
        if (e.target !== e.currentTarget) return;
        onPreview(null);
        onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Search" className="omnibar">
        <input
          ref={inputRef}
          className="omnibar-input"
          role="combobox"
          aria-expanded={rows.length > 0}
          aria-controls={`${id}-results`}
          aria-autocomplete="list"
          aria-activedescendant={rows[active] ? optionId(rows[active]) : undefined}
          aria-label="Search tiles and clusters"
          placeholder="Search or command…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(-1);
            enterPending.current = false;
            onPreview(null);
          }}
          onKeyDown={onKeyDown}
        />
        {search.isError && typed !== "" && (
          <p role="alert" className="omnibar-note omnibar-error caption">
            Couldn't search the inlay. {search.error.message.replace(/\.$/, "")}. Showing tiles laid
            here only.
          </p>
        )}
        <div
          id={`${id}-results`}
          role="listbox"
          aria-label="Results"
          aria-busy={waiting}
          className="omnibar-results"
        >
          {typed === "" ? (
            <p className="omnibar-note caption muted">
              Type to search titles, beats, prompts and clusters.
            </p>
          ) : rows.length === 0 ? (
            <p className="omnibar-note caption muted">
              {waiting ? "Searching…" : `No matches for “${typed}”`}
            </p>
          ) : (
            <>
              <p className="omnibar-count mono-label muted">
                {plural(tileRows.length, "result")} · {plural(clusterRows.length, "cluster")}
              </p>
              {tileRows.length > 0 && (
                <div role="group" aria-label="Inlays" className="omnibar-group">
                  <span className="omnibar-group-label mono-label muted" aria-hidden>
                    Inlays
                  </span>
                  {tileRows.map(option)}
                </div>
              )}
              {clusterRows.length > 0 && (
                <div role="group" aria-label="Clusters" className="omnibar-group">
                  <span className="omnibar-group-label mono-label muted" aria-hidden>
                    Clusters
                  </span>
                  {clusterRows.map(option)}
                </div>
              )}
            </>
          )}
        </div>
        <footer className="omnibar-foot mono-label muted">
          <span>Camera lands here · 420ms ease-out</span>
          <span>
            <kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> <kbd className="kbd">↵</kbd>{" "}
            <kbd className="kbd">Esc</kbd>
          </span>
        </footer>
      </div>
    </div>
  );
}

function Marked({ text }: { text: Match }) {
  return (
    <>
      {text.before}
      <mark>{text.match}</mark>
      {text.after}
    </>
  );
}

function TileRow({ result }: { result: TileResult }) {
  const { onTitle } = result;
  return (
    <span className="omnibar-main">
      <span className="omnibar-title">
        {onTitle ? <Marked text={result.text} /> : result.tile.title}
      </span>
      <span className="omnibar-meta caption muted">
        {result.context} · {result.where}
        {!onTitle && (
          <>
            {" · "}
            <span className="omnibar-snippet">
              <Marked text={result.text} />
            </span>
          </>
        )}
      </span>
    </span>
  );
}

function ClusterRow({ result }: { result: ClusterResult }) {
  return (
    <span className="omnibar-main">
      <span className="omnibar-title">
        {result.name ? <Marked text={result.name} /> : result.cluster.name}
      </span>
      <span className="omnibar-meta caption muted">{plural(result.tileCount, "inlay")}</span>
    </span>
  );
}
