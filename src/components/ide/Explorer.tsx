"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  FileCode2,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  LayoutTemplate,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  fileColor,
  isValidName,
  type NodeType,
  type TreeNode,
} from "@/lib/workspace";

interface ExplorerProps {
  projectName: string;
  readOnly?: boolean;
  tree: TreeNode[];
  activePath: string | null;
  dirtyPaths: Set<string>;
  onOpenFile: (path: string) => void;
  /** Returns an error message, or null on success. */
  onCreate: (parentPath: string, name: string, type: NodeType) => string | null;
  onRename: (path: string, newName: string) => string | null;
  onDelete: (path: string) => void;
  onNewFromTemplate: () => void;
}

interface Creating {
  parentPath: string;
  type: NodeType;
}

export default function Explorer({
  projectName,
  readOnly,
  tree,
  activePath,
  dirtyPaths,
  onOpenFile,
  onCreate,
  onRename,
  onDelete,
  onNewFromTemplate,
}: ExplorerProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set(["src"]));
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [creating, setCreating] = useState<Creating | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    path: string;
    node: TreeNode;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggleFolder = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const startCreate = (parentPath: string, type: NodeType) => {
    setError(null);
    setRenamingPath(null);
    if (parentPath) setExpanded((prev) => new Set(prev).add(parentPath));
    setCreating({ parentPath, type });
  };

  const submitCreate = (name: string): boolean => {
    if (!creating) return true;
    const trimmed = name.trim();
    if (!trimmed) {
      setCreating(null);
      return true;
    }
    if (!isValidName(trimmed.replaceAll("/", ""))) {
      setError('নামে \\ : * ? " < > | দেওয়া যাবে না।');
      return false;
    }
    const err = onCreate(creating.parentPath, trimmed, creating.type);
    if (err) {
      setError(err);
      return false;
    }
    setError(null);
    setCreating(null);
    // Expand folders along the created path
    const full = creating.parentPath
      ? `${creating.parentPath}/${trimmed}`
      : trimmed;
    const parts = full.split("/");
    setExpanded((prev) => {
      const next = new Set(prev);
      for (let i = 1; i < parts.length; i++)
        next.add(parts.slice(0, i).join("/"));
      return next;
    });
    return true;
  };

  const submitRename = (path: string, name: string): boolean => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === path.split("/").pop()) {
      setRenamingPath(null);
      return true;
    }
    if (!isValidName(trimmed)) {
      setError('নামে \\ : * ? " < > | দেওয়া যাবে না।');
      return false;
    }
    const err = onRename(path, trimmed);
    if (err) {
      setError(err);
      return false;
    }
    setError(null);
    setRenamingPath(null);
    return true;
  };

  const headerButton =
    "grid size-6 place-items-center rounded text-slate-400 transition hover:bg-slate-200 hover:text-slate-800 dark:text-slate-500 dark:hover:bg-white/10 dark:hover:text-white";

  const renderNodes = (
    nodes: TreeNode[],
    parentPath: string,
    depth: number,
  ): React.ReactNode => (
    <>
      {nodes.map((node) => {
        const path = parentPath ? `${parentPath}/${node.name}` : node.name;
        const isFolder = node.type === "folder";
        const isOpen = expanded.has(path);
        const isActive = path === activePath;
        const isSelected = path === selectedPath;
        const isDirty = dirtyPaths.has(path);

        return (
          <li key={path}>
            <div
              className={`group flex items-center gap-1.5 py-0.75 pr-2 text-[13px] ${
                isActive
                  ? "bg-emerald-500/10 text-slate-900 dark:bg-white/10 dark:text-white"
                  : isSelected
                    ? "bg-slate-200/70 text-slate-800 dark:bg-white/5 dark:text-slate-100"
                    : "text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/5"
              }`}
              style={{ paddingLeft: 8 + depth * 14 }}
            >
              {renamingPath === path ? (
                <NameInput
                  initialValue={node.name}
                  onSubmit={(name) => submitRename(path, name)}
                  onCancel={() => setRenamingPath(null)}
                />
              ) : (
                <>
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    onClick={() => {
                      setSelectedPath(path);
                      if (isFolder) toggleFolder(path);
                      else onOpenFile(path);
                    }}
                  >
                    {isFolder ? (
                      <>
                        {isOpen ? (
                          <ChevronDown size={14} />
                        ) : (
                          <ChevronRight size={14} />
                        )}
                        {isOpen ? (
                          <FolderOpen
                            size={15}
                            className="shrink-0 text-amber-400"
                          />
                        ) : (
                          <Folder
                            size={15}
                            className="shrink-0 text-amber-400"
                          />
                        )}
                      </>
                    ) : (
                      <>
                        <span className="w-3.5 shrink-0" />
                        <FileCode2
                          size={15}
                          style={{ color: fileColor(node.name) }}
                          className="shrink-0"
                        />
                      </>
                    )}
                    <span className="truncate">{node.name}</span>
                    {isDirty && (
                      <span className="size-1.5 shrink-0 rounded-full bg-amber-400" />
                    )}
                  </button>
                  {!readOnly && (
                    <span className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                      {isFolder && (
                        <>
                          <RowAction
                            label="New file"
                            onClick={() => startCreate(path, "file")}
                            icon={<FilePlus2 size={13} />}
                          />
                          <RowAction
                            label="New folder"
                            onClick={() => startCreate(path, "folder")}
                            icon={<FolderPlus size={13} />}
                          />
                        </>
                      )}
                      <RowAction
                        label="Rename"
                        onClick={() => {
                          setError(null);
                          setCreating(null);
                          setRenamingPath(path);
                        }}
                        icon={<Pencil size={13} />}
                      />
                      <RowAction
                        label="Delete"
                        onClick={() => setDeleteTarget({ path, node })}
                        icon={<Trash2 size={13} />}
                      />
                    </span>
                  )}
                </>
              )}
            </div>
            {isFolder && isOpen && (
              <ul>
                {creating?.parentPath === path && (
                  <CreatingRow
                    depth={depth + 1}
                    type={creating.type}
                    onSubmit={submitCreate}
                    onCancel={() => setCreating(null)}
                  />
                )}
                {renderNodes(node.children ?? [], path, depth + 1)}
              </ul>
            )}
          </li>
        );
      })}
    </>
  );

  return (
    <aside className="relative flex w-60 shrink-0 flex-col border-r border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-[#1f1f1f]">
      <div className="flex items-center px-4 pb-1 pt-3">
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Explorer
        </p>
        {!readOnly && (
          <div className="ml-auto flex items-center gap-0.5">
            <button
              type="button"
              title="New file"
              aria-label="New file"
              className={headerButton}
              onClick={() =>
                startCreate(selectedFolder(selectedPath, tree), "file")
              }
            >
              <FilePlus2 size={15} />
            </button>
            <button
              type="button"
              title="New folder"
              aria-label="New folder"
              className={headerButton}
              onClick={() =>
                startCreate(selectedFolder(selectedPath, tree), "folder")
              }
            >
              <FolderPlus size={15} />
            </button>
            <button
              type="button"
              title="New project from template"
              aria-label="New project from template"
              className={headerButton}
              onClick={onNewFromTemplate}
            >
              <LayoutTemplate size={15} />
            </button>
            <button
              type="button"
              title="Collapse folders"
              aria-label="Collapse folders"
              className={headerButton}
              onClick={() => setExpanded(new Set())}
            >
              <ChevronsDownUp size={15} />
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        className="flex items-center gap-1 px-2 py-1 text-left text-[13px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200"
        onClick={() => setSelectedPath("")}
      >
        <ChevronDown size={14} />
        <span className="truncate">{projectName}</span>
      </button>

      {error && (
        <p className="mx-3 mb-1 rounded bg-red-500/10 px-2 py-1 text-[12px] text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <ul className="flex-1 overflow-y-auto pb-3">
        {creating?.parentPath === "" && (
          <CreatingRow
            depth={0}
            type={creating.type}
            onSubmit={submitCreate}
            onCancel={() => setCreating(null)}
          />
        )}
        {renderNodes(tree, "", 0)}
        {tree.length === 0 && !creating && (
          <li className="px-4 py-3 text-[13px] text-slate-400 dark:text-slate-500">
            কোনো file নেই। উপরের icon দিয়ে নতুন file বানাও।
          </li>
        )}
      </ul>

      {deleteTarget && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full rounded-lg bg-white p-4 shadow-xl dark:bg-[#2a2a2a]">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              &ldquo;{deleteTarget.node.name}&rdquo; delete করবে?
            </p>
            <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
              {deleteTarget.node.type === "folder"
                ? "Folder-এর ভেতরের সব file-ও মুছে যাবে।"
                : "এই file-টা মুছে যাবে।"}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-md px-3 py-1.5 text-sm text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-red-600"
                onClick={() => {
                  onDelete(deleteTarget.path);
                  setDeleteTarget(null);
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

function selectedFolder(selectedPath: string, tree: TreeNode[]): string {
  if (!selectedPath) return "";
  const parts = selectedPath.split("/");
  let nodes = tree;
  for (const part of parts) {
    const node = nodes.find((n) => n.name === part);
    if (!node) return "";
    if (node.type === "file") {
      return parts.slice(0, -1).join("/");
    }
    nodes = node.children ?? [];
  }
  return selectedPath;
}

function RowAction({
  label,
  onClick,
  icon,
}: {
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="grid size-5 place-items-center rounded text-slate-400 transition hover:bg-slate-300/60 hover:text-slate-800 dark:hover:bg-white/15 dark:hover:text-white"
    >
      {icon}
    </button>
  );
}

function CreatingRow({
  depth,
  type,
  onSubmit,
  onCancel,
}: {
  depth: number;
  type: NodeType;
  onSubmit: (name: string) => boolean;
  onCancel: () => void;
}) {
  return (
    <li
      className="flex items-center gap-1.5 py-0.75 pr-2"
      style={{ paddingLeft: 8 + depth * 14 }}
    >
      <span className="w-3.5 shrink-0" />
      {type === "folder" ? (
        <Folder size={15} className="shrink-0 text-amber-400" />
      ) : (
        <FileCode2 size={15} className="shrink-0 text-slate-400" />
      )}
      <NameInput
        initialValue=""
        placeholder={
          type === "file" ? "file name (src/app.js ও চলবে)" : "folder name"
        }
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    </li>
  );
}

function NameInput({
  initialValue,
  placeholder,
  onSubmit,
  onCancel,
}: {
  initialValue: string;
  placeholder?: string;
  onSubmit: (name: string) => boolean;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const ref = useRef<HTMLInputElement>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.focus();
    const dot = initialValue.lastIndexOf(".");
    if (dot > 0) input.setSelectionRange(0, dot);
    else input.select();
  }, [initialValue]);

  const finish = (submit: boolean) => {
    if (doneRef.current) return;
    if (submit) {
      // Keep the input open when validation fails so the name can be fixed.
      if (onSubmit(value)) doneRef.current = true;
      else ref.current?.focus();
    } else {
      doneRef.current = true;
      onCancel();
    }
  };

  return (
    <input
      ref={ref}
      value={value}
      placeholder={placeholder}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(true);
        else if (e.key === "Escape") finish(false);
      }}
      onBlur={() => finish(true)}
      className="min-w-0 flex-1 rounded border border-emerald-500 bg-white px-1.5 py-0.5 text-[13px] text-slate-800 outline-none dark:bg-[#2a2a2a] dark:text-slate-100"
    />
  );
}
